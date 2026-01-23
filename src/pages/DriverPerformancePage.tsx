
import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { DateRange } from 'react-day-picker';
import { ChevronRight, Search, Eye, ChevronDown } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

// Types
type Driver = {
    driver_id: string;
    full_name: string;
};

type Trip = {
    trip_id: string;
    vehicle_number: string;
    service_id: string | null;
    departure_datetime: string;
    calculated_mileage: number | null;
    service?: {
        service_name: string;
        scheduled_distance_gps: number;
        scheduled_distance_odometer: number;
    } | null;
    mg_cost?: number;
    fuel_entry?: {
        litres: number;
        price_per_litre: number;
    };
    non_full_entries?: {
        litres: number;
        price_per_litre: number;
    }[];
    cost?: number; // Calculated actual cost
};

// Data Structure for Grouping
type DriverStats = {
    driver: Driver;
    trips: Trip[];
    avgMileage: number;
    totalSavings: number;
    totalMgCost: number;
    totalActualCost: number;
    vehicles: Map<string, VehicleStats>; // Vehicle Number -> Stats
};

type VehicleStats = {
    vehicle_number: string;
    routes: Map<string, RouteStats>; // Route Name -> Stats
};

type RouteStats = {
    route_name: string;
    trips: Trip[];
};

const DriverPerformancePage = () => {
    // Selected Month State (Default: Current month)
    const [selectedMonth, setSelectedMonth] = useState<string>(
        format(new Date(), 'yyyy-MM')
    );
    
    // Convert selectedMonth to dateRange
    const dateRange: DateRange | undefined = (() => {
        const [year, month] = selectedMonth.split('-').map(Number);
        return {
            from: startOfMonth(new Date(year, month - 1)),
            to: endOfMonth(new Date(year, month - 1))
        };
    })();

    const [searchTerm, setSearchTerm] = useState('');
    const [expandedDriver, setExpandedDriver] = useState<string | null>(null);
    
    // Month options for dropdown
    const monthOptions = Array.from({ length: 12 }, (_, i) => {
        const date = subMonths(new Date(), i);
        return {
            value: format(date, 'yyyy-MM'),
            label: format(date, 'MMMM yyyy')
        };
    });

    // 1. Fetch Drivers
    const { data: drivers } = useQuery({
        queryKey: ['drivers_list_perf'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('drivers')
                .select('driver_id, full_name')
                .order('full_name');
            if (error) throw error;
            return data as Driver[];
        }
    });

    // 2. Fetch Trips & Assignments
    const { data: performanceData, isLoading, refetch } = useQuery({
        queryKey: ['driver_performance_data', dateRange],
        queryFn: async () => {
            if (!dateRange?.from || !dateRange?.to) return new Map<string, DriverStats>();

            const fromStr = format(dateRange.from, 'yyyy-MM-dd');
            const toStr = format(dateRange.to, 'yyyy-MM-dd');

            // A. Fetch Trips
            const { data: tripsData, error: tripsError } = await supabase
                .from('trips')
                .select('trip_id, vehicle_number, service_id, departure_datetime, calculated_mileage, processing_fuel_entry_id')
                .gte('departure_datetime', `${fromStr} 00:00:00`)
                .lte('departure_datetime', `${toStr} 23:59:59`)
                .not('calculated_mileage', 'is', null)
                .order('departure_datetime', { ascending: false });

            if (tripsError) throw tripsError;
            if (!tripsData || tripsData.length === 0) return new Map<string, DriverStats>();

            // B. Fetch Assignments for these Trips
            const tripIds = tripsData.map(t => t.trip_id);
            // Chunking might be needed for huge datasets, but assuming manageable for filtered range
            const { data: assignments, error: assignError } = await supabase
                .from('trip_staff_assignments')
                .select('trip_id, staff_id, staff_type')
                .in('trip_id', tripIds)
                .eq('staff_type', 'Driver');

            if (assignError) throw assignError;

            // C. Fetch Services for Route Names
            const serviceIds = Array.from(new Set(tripsData.map(t => t.service_id).filter(Boolean))) as string[];
            const { data: servicesRes } = await supabase
                .from('services')
                .select('service_id, service_name, scheduled_distance_gps, scheduled_distance_odometer')
                .in('service_id', serviceIds);

            const serviceMap = new Map();
            (servicesRes || []).forEach((s: any) => serviceMap.set(s.service_id, s));

            // D. Process & Group Data
            const driverMap = new Map<string, DriverStats>();

            // Initialize Drivers
            // We rely on the trips to populate, or pre-populate? 
            // Better to only show drivers active in this period OR all drivers? 
            // User requirement: "Display data... Each row represents one driver."
            // Usually implies list of drivers. Let's pre-populate from fetched drivers list if available, or just build from trips.
            // Let's build from trips + join with driver names map.

            // Ensure we have a map of driver names
            const driverNameMap = new Map<string, string>();
            // We might need to fetch names for IDs found in assignments if not in master list, but master list covers active drivers.
            // (Assuming 'drivers' fetch covers it)

            // Fetch Fuel Data & MG Versions (Simplified: Assuming matched already or fetch parallel)
            // Ideally we need to fetch 'fuel_entries' and 'service_mg_versions' similar to Vehicle Page
            // For now, let's just make sure we fetch the IDs in the initial trip query or separate queries

            // ... (Fetching logic needs to be robust. Replicating Vehicle Page logic here)
            // Fetch Fuel Data
            const fuelIds = Array.from(new Set(tripsData.map(t => t.processing_fuel_entry_id).filter(Boolean))) as string[];

            const [fuelRes, nonFullRes] = await Promise.all([
                fuelIds.length > 0 ? supabase.from('fuel_entries').select('entry_id, liters_filled, price_per_litre').in('entry_id', fuelIds) : { data: [] },
                fuelIds.length > 0 ? supabase.from('fuel_entries').select('entry_id, liters_filled, price_per_litre, processing_trip_cycle_end').in('processing_trip_cycle_end', fuelIds).eq('is_full_tank', false) : { data: [] }
            ]);

            const fuelMap = new Map();
            (fuelRes.data || []).forEach((f: any) => fuelMap.set(f.entry_id, {
                entry_id: f.entry_id,
                litres: Number(f.liters_filled) || 0,
                price_per_litre: Number(f.price_per_litre) || 0
            }));

            const nonFullMap = new Map<string, any[]>();
            (nonFullRes.data || []).forEach((f: any) => {
                const parentId = f.processing_trip_cycle_end;
                if (!nonFullMap.has(parentId)) nonFullMap.set(parentId, []);
                nonFullMap.get(parentId)!.push({
                    entry_id: f.entry_id,
                    litres: Number(f.liters_filled) || 0,
                    price_per_litre: Number(f.price_per_litre) || 0
                });
            });

            // MG Costs
            const { data: mgData } = await (supabase as any).from('service_mg_versions')
                .select('service_id, fuel_cost, effective_start_date')
                .lte('effective_start_date', toStr)
                .order('effective_start_date', { ascending: false });

            const mgMap = new Map();
            // Logic to pick correct MG version for date? Vehicle page simplifies this by assuming latest relevant?
            // Vehicle page does filter. Here we do simple latest for service for now or need better map.
            // Actually Vehicle page uses a robust map logic. Let's try to map efficiently.
            (mgData || []).forEach((mg: any) => {
                if (!mgMap.has(mg.service_id)) mgMap.set(mg.service_id, mg.fuel_cost);
            });

            const tripMap = new Map();
            tripsData.forEach(t => tripMap.set(t.trip_id, {
                ...t,
                service: t.service_id ? serviceMap.get(t.service_id) : null,
                fuel_entry: t.processing_fuel_entry_id ? fuelMap.get(t.processing_fuel_entry_id) : null,
                non_full_entries: t.processing_fuel_entry_id ? nonFullMap.get(t.processing_fuel_entry_id) || [] : [],
                mg_cost: t.service_id ? mgMap.get(t.service_id) : 0
            }));

            // Group by Driver
            (assignments || []).forEach((assign: any) => {
                const driverId = assign.staff_id;
                const trip = tripMap.get(assign.trip_id);
                if (!trip) return;

                if (!driverMap.has(driverId)) {
                    driverMap.set(driverId, {
                        driver: { driver_id: driverId, full_name: 'Unknown Driver' }, // Placeholder
                        trips: [],
                        avgMileage: 0,
                        totalSavings: 0,
                        totalMgCost: 0,
                        totalActualCost: 0,
                        vehicles: new Map()
                    });
                }

                const driverStat = driverMap.get(driverId)!;

                // --- COST CALCULATION ---
                let actualCost = 0;
                const distance = Math.max(
                    trip.service?.scheduled_distance_gps || 0,
                    trip.service?.scheduled_distance_odometer || 0
                );
                const mileage = Number(trip.calculated_mileage) || 0;

                if (trip.fuel_entry && distance > 0 && mileage > 0) {
                    const fullLitres = trip.fuel_entry.litres;
                    const fullCost = fullLitres * trip.fuel_entry.price_per_litre;

                    let nonFullLitres = 0;
                    let nonFullCost = 0;
                    (trip.non_full_entries || []).forEach((nf: any) => {
                        nonFullLitres += nf.litres;
                        nonFullCost += (nf.litres * nf.price_per_litre);
                    });

                    const totalLitres = fullLitres + nonFullLitres;
                    const totalCycleCost = fullCost + nonFullCost;

                    if (totalLitres > 0) {
                        const weightedPrice = totalCycleCost / totalLitres;
                        actualCost = (distance / mileage) * weightedPrice;
                    }
                }

                trip.cost = actualCost;
                // Accumulate Driver Totals
                driverStat.totalActualCost += actualCost;
                driverStat.totalMgCost += (trip.mg_cost || 0);
                driverStat.totalSavings += ((trip.mg_cost || 0) - actualCost);
                // ------------------------

                driverStat.trips.push(trip);

                // Group by Vehicle
                if (!driverStat.vehicles.has(trip.vehicle_number)) {
                    driverStat.vehicles.set(trip.vehicle_number, {
                        vehicle_number: trip.vehicle_number,
                        routes: new Map()
                    });
                }
                const vehicleStat = driverStat.vehicles.get(trip.vehicle_number)!;

                // Group by Route
                const routeName = trip.service?.service_name || 'Unknown Route';
                if (!vehicleStat.routes.has(routeName)) {
                    vehicleStat.routes.set(routeName, {
                        route_name: routeName,
                        trips: []
                    });
                }
                vehicleStat.routes.get(routeName)!.trips.push(trip);
            });

            // Calculate Stats
            driverMap.forEach(stat => {
                if (stat.trips.length > 0) {
                    const total = stat.trips.reduce((sum, t) => sum + (t.calculated_mileage || 0), 0);
                    stat.avgMileage = total / stat.trips.length;
                }
            });

            return driverMap;
        },
        enabled: !!dateRange?.from && !!dateRange?.to
    });

    useEffect(() => {
        refetch();
    }, [dateRange]);

    // Derived Display List
    const displayList = useMemo(() => {
        if (!drivers) return [];

        // Merge master list with performance data
        // Filter by search
        return drivers.filter(d =>
            d.full_name.toLowerCase().includes(searchTerm.toLowerCase())
        ).map(d => {
            const stats = performanceData?.get(d.driver_id);
            return {
                driver: d,
                stats
            };
        }).sort((a, b) => {
            const tripsA = a.stats?.trips.length || 0;
            const tripsB = b.stats?.trips.length || 0;
            return tripsB - tripsA;
        });
    }, [drivers, performanceData, searchTerm]);


    const toggleExpand = (driverId: string) => {
        setExpandedDriver(prev => prev === driverId ? null : driverId);
    };

    if (isLoading) {
        return (
            <div className="p-6 space-y-4">
                <div className="flex justify-between">
                    <Skeleton className="h-10 w-48" />
                    <Skeleton className="h-10 w-64" />
                </div>
                <Skeleton className="h-96 w-full" />
            </div>
        );
    }

    return (
        <div className="h-[calc(100vh-4rem)] flex flex-col gap-4 p-4 md:p-6 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between flex-shrink-0">
                <h1 className="text-2xl font-bold">
                    Driver Performance - {format(new Date(selectedMonth + '-01'), 'MMM yyyy')}
                </h1>
                <div className="flex items-center gap-4">
                    <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                        <SelectTrigger className="w-48">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {monthOptions.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                    {option.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 flex-shrink-0">
                {/* Search */}
                <div className="relative w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Search Driver..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9"
                    />
                </div>
            </div>

            {/* Table */}
            <Card className="flex-1 flex flex-col overflow-hidden min-h-0 shadow-sm border-0 bg-white">
                <div className="flex-1 overflow-auto relative">
                    <table className="w-full text-sm text-left">
                        <TableHeader className="sticky top-0 z-10 bg-white shadow-sm">
                            <TableRow className="hover:bg-transparent border-b">
                                <TableHead className="w-[50px] bg-white hidden"></TableHead>
                                <TableHead className="bg-white font-medium text-muted-foreground h-12 px-4 align-middle text-center">Driver Details (Round Trips)</TableHead>
                                <TableHead className="text-right bg-white font-medium text-muted-foreground h-12 px-4 align-middle">Avg Mileage</TableHead>
                                <TableHead className="text-right bg-white font-medium text-muted-foreground h-12 px-4 align-middle">Total Savings</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {displayList.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={2} className="h-24 text-center text-muted-foreground">
                                        No drivers found.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                displayList.map(({ driver, stats }) => {
                                    const hasData = !!stats && stats.trips.length > 0;
                                    const avgMileage = stats?.avgMileage || 0;

                                    return (
                                        <React.Fragment key={driver.driver_id}>
                                            <TableRow
                                                className="cursor-pointer hover:bg-muted/50"
                                                onClick={() => toggleExpand(driver.driver_id)}
                                            >
                                                <TableCell className="hidden"></TableCell>
                                                <TableCell>
                                                    <div className="flex items-center justify-center gap-2">
                                                        <div className="flex items-center gap-2">
                                                            <div className="font-medium text-base">{driver.full_name}</div>
                                                            {hasData ? (
                                                                <Badge variant="secondary" className="rounded-full px-2 py-0 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200">
                                                                    {stats!.trips.length / 2}
                                                                </Badge>
                                                            ) : null}
                                                        </div>
                                                        {expandedDriver === driver.driver_id ? (
                                                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                                        ) : (
                                                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {avgMileage > 0 ? (
                                                        <span className={`font-bold ${avgMileage < 3.8 ? 'text-red-600' : 'text-green-600'}`}>
                                                            {avgMileage.toFixed(2)} km/l
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted-foreground">-</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <div className="flex flex-col items-end">
                                                            <span className={`font-bold ${stats?.totalSavings! >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                                {stats?.totalSavings! >= 0 ? '+' : '-'}₹{Math.abs(stats?.totalSavings!).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                                            </span>
                                                            <span className="text-xs text-muted-foreground">
                                                                (₹{stats?.totalMgCost!.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} - ₹{stats?.totalActualCost!.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })})
                                                            </span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                            </TableRow>

                                            {/* Expanded Row */}
                                            {expandedDriver === driver.driver_id && hasData && (
                                                <TableRow className="bg-gray-50/50">
                                                    <TableCell colSpan={4} className="p-4">
                                                        <div className="space-y-6">
                                                            {(() => {
                                                                // 1. Use ALL trips for this driver
                                                                const allTrips = stats!.trips;

                                                                // 2. Group by Service Range
                                                                const groups = new Map<string, typeof allTrips>();

                                                                allTrips.forEach(trip => {
                                                                    const name = trip.service?.service_name || 'Other';
                                                                    const match = name.match(/^(\d+)(\s+.*)$/);
                                                                    let key = 'Other';

                                                                    if (match) {
                                                                        const id = parseInt(match[1]);
                                                                        const baseId = id % 2 === 0 ? id : id - 1;
                                                                        key = `${baseId} – ${baseId + 1}`;
                                                                    }

                                                                    if (!groups.has(key)) groups.set(key, []);
                                                                    groups.get(key)!.push(trip);
                                                                });

                                                                // Sort Groups
                                                                const sortedKeys = Array.from(groups.keys()).sort((a, b) => {
                                                                    if (a === 'Other') return 1;
                                                                    if (b === 'Other') return -1;
                                                                    return parseInt(a) - parseInt(b);
                                                                });

                                                                return sortedKeys.map(key => (
                                                                    <div key={key} className="space-y-2">
                                                                        <div className="flex w-full justify-center">
                                                                            <h4 className="font-semibold text-sm text-blue-900 bg-blue-50/50 px-3 py-1.5 rounded-md border border-blue-100">
                                                                                {key === 'Other' ? 'Other Services' : `Service IDs: ${key}`}
                                                                            </h4>
                                                                        </div>
                                                                        <div className="rounded-md border bg-white overflow-hidden">
                                                                            <Table>
                                                                                <TableHeader>
                                                                                    <TableRow className="bg-gray-50/50">
                                                                                        <TableHead className="text-xs h-9">Date</TableHead>
                                                                                        <TableHead className="text-xs h-9">Service ID</TableHead>
                                                                                        <TableHead className="text-xs h-9">Route</TableHead>
                                                                                        <TableHead className="text-xs h-9">Vehicle</TableHead>
                                                                                        <TableHead className="text-xs h-9 text-right">Mileage</TableHead>
                                                                                        <TableHead className="text-xs h-9 text-right">Savings</TableHead>
                                                                                    </TableRow>
                                                                                </TableHeader>
                                                                                <TableBody>
                                                                                    {groups.get(key)!.sort((a, b) => new Date(b.departure_datetime).getTime() - new Date(a.departure_datetime).getTime()).map((trip, index) => {
                                                                                        const tripMg = trip.mg_cost || 0;
                                                                                        const tripCost = trip.cost || 0;
                                                                                        const tripSavings = tripMg - tripCost;

                                                                                        const serviceName = trip.service?.service_name || '-';
                                                                                        const match = serviceName.match(/^(\d+)(\s+.*)$/);
                                                                                        const serviceIdDisplay = match ? match[1] : '-';
                                                                                        const routeName = match ? match[2].trim() : serviceName;

                                                                                        return (
                                                                                            <TableRow key={`${trip.trip_id}-${index}`} className="hover:bg-transparent">
                                                                                                <TableCell className="text-xs py-2">
                                                                                                    {format(new Date(trip.departure_datetime), 'dd MMM yyyy')}
                                                                                                </TableCell>
                                                                                                <TableCell className="text-xs py-2 font-medium text-gray-700">
                                                                                                    {serviceIdDisplay}
                                                                                                </TableCell>
                                                                                                <TableCell className="text-xs py-2 text-muted-foreground truncate max-w-[150px]" title={routeName}>
                                                                                                    {routeName}
                                                                                                </TableCell>
                                                                                                <TableCell className="text-xs py-2">
                                                                                                    <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
                                                                                                        {trip.vehicle_number}
                                                                                                    </Badge>
                                                                                                </TableCell>
                                                                                                <TableCell className="text-xs py-2 text-right">
                                                                                                    {trip.calculated_mileage?.toFixed(2)} km/l
                                                                                                </TableCell>
                                                                                                <TableCell className="text-xs py-2 text-right">
                                                                                                    <div className="flex items-center justify-end gap-2">
                                                                                                        <span className={`font-bold ${tripSavings >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                                                                            {tripSavings >= 0 ? '+' : '-'}₹{Math.abs(tripSavings).toFixed(0)}
                                                                                                        </span>
                                                                                                        <Popover>
                                                                                                            <PopoverTrigger asChild>
                                                                                                                <Button variant="ghost" size="icon" className="h-5 w-5">
                                                                                                                    <Eye className="h-3 w-3 text-muted-foreground" />
                                                                                                                </Button>
                                                                                                            </PopoverTrigger>
                                                                                                            <PopoverContent className="w-64 p-3">
                                                                                                                <div className="space-y-2">
                                                                                                                    <h4 className="font-medium text-sm border-b pb-1">Trip Breakdown</h4>
                                                                                                                    <div className="flex justify-between text-sm">
                                                                                                                        <span className="text-muted-foreground">MG Fuel Cost:</span>
                                                                                                                        <span className="font-medium">₹{tripMg.toFixed(0)}</span>
                                                                                                                    </div>
                                                                                                                    <div className="flex justify-between text-sm">
                                                                                                                        <span className="text-muted-foreground">Actual Cost:</span>
                                                                                                                        <span className="font-medium">₹{tripCost.toFixed(0)}</span>
                                                                                                                    </div>
                                                                                                                    <div className="flex justify-between text-sm border-t pt-1 mt-1">
                                                                                                                        <span className="font-semibold">Net Savings:</span>
                                                                                                                        <span className={`font-bold ${tripSavings >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                                                                                            {tripSavings >= 0 ? '+' : '-'}₹{Math.abs(tripSavings).toFixed(0)}
                                                                                                                        </span>
                                                                                                                    </div>
                                                                                                                </div>
                                                                                                            </PopoverContent>
                                                                                                        </Popover>
                                                                                                    </div>
                                                                                                </TableCell>
                                                                                            </TableRow>
                                                                                        );
                                                                                    })}
                                                                                </TableBody>
                                                                            </Table>
                                                                        </div>
                                                                    </div>
                                                                ));
                                                            })()}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                            {expandedDriver === driver.driver_id && !hasData && (
                                                <TableRow className="bg-gray-50/50">
                                                    <TableCell colSpan={2} className="p-8 text-center text-muted-foreground italic">
                                                        No trips found for this driver in the selected period.
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </React.Fragment>
                                    );
                                })
                            )}
                        </TableBody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

export default DriverPerformancePage;
