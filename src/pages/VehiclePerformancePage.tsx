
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
type Vehicle = {
    vehicle_number: string;
    body_type: string;
    make_model: string;
};

type Trip = {
    trip_id: string;
    vehicle_number: string;
    departure_datetime: string;
    calculated_mileage: number | null;
    processing_fuel_entry_id: string | null;
    service_id: string | null;
    // Enriched fields
    service?: {
        service_name: string;
        scheduled_distance_gps: number | null;
        scheduled_distance_odometer: number | null;
    } | null;
    fuel_entry?: {
        entry_id: string;
        litres: number;
        price_per_litre: number;
    } | null;
    mg_cost?: number; // New field for MG Cost
    driver_name?: string;
    // Non-full tank entries associated with this trip cycle
    non_full_entries?: {
        entry_id: string;
        litres: number;
        price_per_litre: number;
    }[];
};

const VehiclePerformancePage = () => {
    // 1. Selected Month State (Default: Current month)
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
    const [expandedVehicle, setExpandedVehicle] = useState<string | null>(null);
    
    // Month options for dropdown
    const monthOptions = Array.from({ length: 12 }, (_, i) => {
        const date = subMonths(new Date(), i);
        return {
            value: format(date, 'yyyy-MM'),
            label: format(date, 'MMMM yyyy')
        };
    });

    // 2. Fetch Vehicles (Updated to include make_model)
    const { data: vehicles, isLoading: loadingVehicles } = useQuery({
        queryKey: ['vehicles_list_perf'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('vehicles')
                .select('vehicle_number, body_type, make_model')
                .order('vehicle_number');
            if (error) throw error;
            return data as Vehicle[];
        }
    });

    // 3. Fetch Trips based on Date Range
    const { data: trips, isLoading: loadingTrips, refetch: refetchTrips } = useQuery({
        queryKey: ['performance_trips_v2', dateRange],
        queryFn: async () => {
            if (!dateRange?.from || !dateRange?.to) return [];

            const fromStr = format(dateRange.from, 'yyyy-MM-dd');
            const toStr = format(dateRange.to, 'yyyy-MM-dd');

            // 1. Fetch Trips (from trips table)
            const { data: tripsData, error: tripsError } = await supabase
                .from('trips')
                .select('trip_id, vehicle_number, departure_datetime, calculated_mileage, processing_fuel_entry_id, service_id, trip_staff_assignments(staff_id, staff_type)')
                .gte('departure_datetime', `${fromStr} 00:00:00`)
                .lte('departure_datetime', `${toStr} 23:59:59`)
                .not('calculated_mileage', 'is', null)
                .order('departure_datetime', { ascending: false });

            if (tripsError) throw tripsError;
            if (!tripsData || tripsData.length === 0) return [];

            // 2. Extract IDs for bulk fetch
            const serviceIds = Array.from(new Set(tripsData.map(t => t.service_id).filter(Boolean))) as string[];
            const fuelIds = Array.from(new Set(tripsData.map(t => t.processing_fuel_entry_id).filter(Boolean))) as string[];

            // 3. Fetch Related Data in Parallel
            // - Services (for distance)
            // - Fuel Entries (Full Tank)
            // - Non-Full Tank Entries (linked to Full Tank IDs)
            // - MG Versions (for benchmark cost)
            // - Trip Staff Assignments (Drivers)
            const tripIds = tripsData.map(t => t.trip_id);

            const [servicesRes, fuelRes, nonFullFuelRes, mgRes] = await Promise.all([
                serviceIds.length > 0 ? supabase.from('services').select('service_id, service_name, scheduled_distance_gps, scheduled_distance_odometer').in('service_id', serviceIds) : { data: [] },
                fuelIds.length > 0 ? supabase.from('fuel_entries').select('entry_id, liters_filled, price_per_litre').in('entry_id', fuelIds) : { data: [] },
                fuelIds.length > 0 ? supabase.from('fuel_entries').select('entry_id, liters_filled, price_per_litre, processing_trip_cycle_end').in('processing_trip_cycle_end', fuelIds).eq('is_full_tank', false) : { data: [] },
                serviceIds.length > 0 ? supabase.from('service_mg_versions').select('service_id, fuel_cost').in('service_id', serviceIds) : { data: [] }
            ]);

            // Fetch Driver Names
            const allAssignments = (tripsData || []).flatMap((t: any) => t.trip_staff_assignments || []);
            const driverAssignments = allAssignments.filter((a: any) => a.staff_type === 'Driver');
            const driverIds = Array.from(new Set(driverAssignments.map((a: any) => a.staff_id)));

            const { data: driversRes } = driverIds.length > 0 ? await supabase.from('drivers').select('driver_id, full_name').in('driver_id', driverIds) : { data: [] };

            const driverNameMap = new Map();
            (driversRes || []).forEach((d: any) => driverNameMap.set(d.driver_id, d.full_name));

            const tripDriverMap = new Map();
            (tripsData || []).forEach((t: any) => {
                const drivers = (t.trip_staff_assignments || [])
                    .filter((a: any) => a.staff_type === 'Driver')
                    .map((a: any) => driverNameMap.get(a.staff_id))
                    .filter(Boolean);

                if (drivers.length > 0) {
                    tripDriverMap.set(t.trip_id, drivers.join(', '));
                }
            });

            // 4. Create Lookup Maps
            const serviceMap = new Map();
            (servicesRes.data || []).forEach((s: any) => serviceMap.set(s.service_id, s));

            const fuelMap = new Map();
            (fuelRes.data || []).forEach((f: any) => fuelMap.set(f.entry_id, {
                entry_id: f.entry_id,
                litres: Number(f.liters_filled) || 0,
                price_per_litre: Number(f.price_per_litre) || 0
            }));

            const nonFullMap = new Map<string, any[]>();
            (nonFullFuelRes.data || []).forEach((f: any) => {
                const parentId = f.processing_trip_cycle_end;
                if (!nonFullMap.has(parentId)) nonFullMap.set(parentId, []);
                nonFullMap.get(parentId)!.push({
                    entry_id: f.entry_id,
                    litres: Number(f.liters_filled) || 0,
                    price_per_litre: Number(f.price_per_litre) || 0
                });
            });


            const mgMap = new Map();
            (mgRes.data || []).forEach((m: any) => {
                // Assuming we want the latest or only MG cost. Using a simple set here.
                // If duplicates exist, this takes the last one found.
                mgMap.set(m.service_id, m.fuel_cost);
            });

            // 5. Build Trip Objects
            return tripsData.map(t => ({
                ...t,
                service: t.service_id ? serviceMap.get(t.service_id) : null,
                fuel_entry: t.processing_fuel_entry_id ? fuelMap.get(t.processing_fuel_entry_id) : null,
                non_full_entries: t.processing_fuel_entry_id ? nonFullMap.get(t.processing_fuel_entry_id) || [] : [],
                mg_cost: t.service_id ? mgMap.get(t.service_id) : undefined,
                driver_name: tripDriverMap.get(t.trip_id) || 'Unknown'
            })) as Trip[];
        },
        enabled: !!dateRange?.from && !!dateRange?.to
    });

    // Re-fetch when date changes
    useEffect(() => {
        refetchTrips();
    }, [dateRange]);


    // 4. Process Data per Vehicle
    const vehiclePerformanceData = useMemo(() => {
        if (!vehicles || !trips) return new Map();

        const map = new Map<string, {
            vehicle: Vehicle,
            trips: { trip: Trip, cost: number }[],
            totalCost: number,
            totalMgCost: number,
            avgMileage: number
        }>();

        // Initialize Map
        vehicles.forEach(v => {
            map.set(v.vehicle_number, {
                vehicle: v,
                trips: [], // Store trip + cost together
                totalCost: 0,
                totalMgCost: 0,
                avgMileage: 0
            });
        });

        // Loop Trips to Calculate Cost and Collect Mileage
        trips.forEach(trip => {
            const entry = map.get(trip.vehicle_number);
            if (entry) {
                // --- Actual Fuel Cost Logic (Matches MG Fuel Savings) ---
                let actualCost = 0;

                // 1. Get Distance (Scheduled GPS > Odometer > 0)
                const distance = Math.max(
                    trip.service?.scheduled_distance_gps || 0,
                    trip.service?.scheduled_distance_odometer || 0
                );

                // 2. Get Mileage (Calculated DB value)
                const mileage = Number(trip.calculated_mileage) || 0;

                // 3. Get Weighted Price
                if (trip.fuel_entry && distance > 0 && mileage > 0) {
                    const fullLitres = trip.fuel_entry.litres;
                    const fullCost = fullLitres * trip.fuel_entry.price_per_litre;

                    // Summarize Non-Full Entries
                    let nonFullLitres = 0;
                    let nonFullCost = 0;
                    (trip.non_full_entries || []).forEach(nf => {
                        const l = nf.litres;
                        const c = l * nf.price_per_litre;
                        nonFullLitres += l;
                        nonFullCost += c;
                    });

                    const totalLitres = fullLitres + nonFullLitres;
                    const totalCycleCost = fullCost + nonFullCost;

                    if (totalLitres > 0) {
                        const weightedPrice = totalCycleCost / totalLitres;

                        // Cost = (Distance / Mileage) * Weighted Price
                        actualCost = (distance / mileage) * weightedPrice;
                    }
                }

                entry.totalCost += actualCost;
                entry.totalMgCost += (trip.mg_cost || 0);
                entry.trips.push({ trip, cost: actualCost });
            }
        });

        // Calculate Average Mileage (Simple Average of Trip Mileages)
        map.forEach(entry => {
            const validTrips = entry.trips.filter(t => (t.trip.calculated_mileage || 0) > 0);
            if (validTrips.length > 0) {
                const totalMileageSum = validTrips.reduce((sum, t) => sum + (t.trip.calculated_mileage || 0), 0);
                entry.avgMileage = totalMileageSum / validTrips.length;
            } else {
                entry.avgMileage = 0;
            }
        });

        return map;
    }, [vehicles, trips]);

    // 5. Filter for Table
    const filteredVehicles = useMemo(() => {
        if (!vehicles) return [];
        return vehicles.filter(v =>
            v.vehicle_number.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [vehicles, searchTerm]);


    const toggleExpand = (vehicleId: string) => {
        if (expandedVehicle === vehicleId) {
            setExpandedVehicle(null);
        } else {
            setExpandedVehicle(vehicleId);
        }
    };

    if (loadingVehicles || loadingTrips) {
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
                    Vehicle Performance - {format(new Date(selectedMonth + '-01'), 'MMM yyyy')}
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
                        placeholder="Search Vehicle..."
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
                                <TableHead className="bg-white font-medium text-muted-foreground h-12 px-4 align-middle text-center">Vehicle Details (Round Trips)</TableHead>
                                <TableHead className="text-right bg-white font-medium text-muted-foreground h-12 px-4 align-middle">Avg Mileage</TableHead>
                                <TableHead className="text-right bg-white font-medium text-muted-foreground h-12 px-4 align-middle">Total Savings</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredVehicles.length === 0 ? (
                                <TableRow>
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                            No vehicles found.
                                        </TableCell>
                                    </TableRow>
                                </TableRow>
                            ) : (
                                filteredVehicles.map(vehicle => {
                                    const data = vehiclePerformanceData.get(vehicle.vehicle_number);
                                    const tripCount = data?.trips.length || 0;
                                    const avgMileage = data?.avgMileage || 0;
                                    const totalCost = data?.totalCost || 0;
                                    const totalMgCost = data?.totalMgCost || 0;
                                    const totalSavings = totalMgCost - totalCost;

                                    return (
                                        <React.Fragment key={vehicle.vehicle_number}>
                                            <TableRow
                                                className="cursor-pointer hover:bg-muted/50 transition-colors"
                                                onClick={() => toggleExpand(vehicle.vehicle_number)}
                                            >
                                                <TableCell className="hidden"></TableCell>
                                                <TableCell>
                                                    <div className="flex items-center justify-center gap-2">
                                                        <div className="flex flex-col items-center text-center">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium text-base">{vehicle.vehicle_number}</span>
                                                                <span className="text-sm text-muted-foreground">
                                                                    {expandedVehicle === vehicle.vehicle_number || tripCount > 0 ? (
                                                                        <Badge variant="secondary" className="rounded-full px-2 py-0 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200">
                                                                            {tripCount / 2}
                                                                        </Badge>
                                                                    ) : null}
                                                                </span>
                                                            </div>
                                                            <span className="text-xs text-muted-foreground">
                                                                {vehicle.make_model || '-'} / {vehicle.body_type || '-'}
                                                            </span>
                                                        </div>
                                                        {expandedVehicle === vehicle.vehicle_number ? (
                                                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                                        ) : (
                                                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <span className={`font-bold ${avgMileage < 3.7 && avgMileage > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                                        {avgMileage > 0 ? `${avgMileage.toFixed(2)} km/l` : '-'}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <div className="flex flex-col items-end">
                                                            <span className={`font-bold ${totalSavings >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                                {totalSavings >= 0 ? '+' : '-'}₹{Math.abs(totalSavings).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                                            </span>
                                                            <span className="text-xs text-muted-foreground">
                                                                (₹{totalMgCost.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} - ₹{totalCost.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })})
                                                            </span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                            </TableRow>

                                            {/* Expanded Row for Trips */}
                                            {expandedVehicle === vehicle.vehicle_number && (
                                                <TableRow className="bg-muted/30">
                                                    <TableCell colSpan={4} className="p-0">
                                                        <div className="p-4 border-l-4 border-primary/20 ml-2">

                                                            {tripCount === 0 ? (
                                                                <div className="text-sm text-muted-foreground italic">No trips in selected range.</div>
                                                            ) : (
                                                                <div className="space-y-6">
                                                                    {(() => {
                                                                        // Group Trips
                                                                        const groups = new Map<string, typeof data.trips>();

                                                                        data!.trips.forEach(item => {
                                                                            const name = item.trip.service?.service_name || 'Other';
                                                                            const match = name.match(/^(\d+)(\s+.*)$/);
                                                                            let key = 'Other';

                                                                            if (match) {
                                                                                const id = parseInt(match[1]);
                                                                                const baseId = id % 2 === 0 ? id : id - 1;
                                                                                key = `${baseId} – ${baseId + 1}`;
                                                                            }

                                                                            if (!groups.has(key)) groups.set(key, []);
                                                                            groups.get(key)!.push(item);
                                                                        });

                                                                        // Sort Groups (heuristic: numerical if possible)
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
                                                                                                <TableHead className="text-xs h-9">Driver</TableHead>
                                                                                                <TableHead className="text-xs h-9 text-right">Mileage</TableHead>
                                                                                                <TableHead className="text-xs h-9 text-right">Savings</TableHead>
                                                                                            </TableRow>
                                                                                        </TableHeader>
                                                                                        <TableBody>
                                                                                            {groups.get(key)!.map((item, index) => {
                                                                                                const trip = item.trip;
                                                                                                const cost = item.cost;
                                                                                                const tripMg = trip.mg_cost || 0;
                                                                                                const tripCost = cost || 0;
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
                                                                                                            {trip.driver_name || '-'}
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
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            )
                                            }
                                        </React.Fragment>
                                    );
                                })
                            )}
                        </TableBody>
                    </table>
                </div>
            </Card >
        </div >
    );
};

export default VehiclePerformancePage;
