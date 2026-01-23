import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Skeleton } from '@/components/ui/skeleton';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { RefreshCw, Search, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

type Service = {
  service_id: string;
  service_name: string;
  pair_service_id?: string | null;
};

type FuelAvgData = {
  service_id: string;
  vehicle_number: string;
  avg_consumption: number;
  fuel_qty: number;
};

export default function ServiceIdFuelAvgPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [fuelAvgData, setFuelAvgData] = useState<FuelAvgData[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: new Date(new Date().setDate(new Date().getDate() - 7)),
    to: new Date()
  });
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [referenceMileages, setReferenceMileages] = useState<Map<string, number>>(new Map());
  const [servicePairMap, setServicePairMap] = useState<Map<string, string | null>>(new Map());
  const [serviceNameMap, setServiceNameMap] = useState<Map<string, string>>(new Map());
  const [fuelQtyMap, setFuelQtyMap] = useState<Map<string, number>>(new Map());

  // Route category ordering (by route names)
  const routeCategoryPriority = ['tirupathi', 'blr', 'pune', 'guntur', 'eluru', 'bhim', 'vija'] as const;

  const normalize = (s: string) => s.toLowerCase();
  const detectRouteFromName = (serviceName?: string): string => {
    if (!serviceName) return 'zzz';
    const n = normalize(serviceName);
    if (n.includes('tir')) return 'tirupathi';
    if (n.includes('blr') || n.includes('ban')) return 'blr';
    if (n.includes('pun') || n.includes('pune')) return 'pune';
    if (n.includes('gun')) return 'guntur';
    if (n.includes('elu')) return 'eluru';
    if (n.includes('bhi')) return 'bhim';
    if (n.includes('vij')) return 'vija';
    return 'zzz';
  };

  const getCategoryForPairKey = (pairKey: string): string => {
    const ids = pairKey.split('-');
    for (const id of ids) {
      const name = serviceNameMap.get(id);
      const cat = detectRouteFromName(name);
      if (cat !== 'zzz') return cat;
    }
    return 'zzz';
  };
  const [referenceDistances, setReferenceDistances] = useState<Map<string, number>>(new Map());
  const { toast } = useToast();
  const { user } = useAuth();

  // Log page view to Supabase on mount (only for Parking Incharge role)
  useEffect(() => {
    const logPageView = async () => {
      if (!user) {
        console.log('[PageView] No user found, skipping logging.');
        return;
      }

      // Get user's role from ops_team
      const { data: opsProfile, error: opsProfileError } = await (supabase.from('ops_team') as any)
        .select('id, role')
        .eq('user_id', user.id)
        .single();

      // Only log if user is Parking Incharge
      if (opsProfileError || !opsProfile || opsProfile.role !== 'Parking Incharge') {
        console.log('[PageView] Skipping log - user is not Parking Incharge');
        return;
      }

      console.log('[PageView] Logging visit for Parking Incharge:', opsProfile.id, 'on page: ServiceIdFuelAvgPage');

      const pageView: any = {
        user_name: opsProfile.id,  // e.g. surya_g
        page_name: 'ServiceIdFuelAvgPage',
        viewed_at: new Date().toISOString(),
      };

      const { error: logError } = await ((supabase as any).from('page_views').insert(pageView));
      if (logError) {
        console.error('[PageView] Failed to log:', logError.message);
      } else {
        console.log('[PageView] Successfully logged ServiceIdFuelAvgPage view.');
      }
    };
    logPageView();
  }, [user]);

  // Load services on component mount
  useEffect(() => {
    loadServices();
    loadReferenceMileages();
  }, []);

  // Load fuel average data when filters change
  useEffect(() => {
    if (selectedServices.length > 0 && dateRange?.from && dateRange?.to) {
      loadFuelAvgData();
    }
  }, [selectedServices, dateRange]);

  const loadServices = async () => {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('service_id, service_name, pair_service_id')
        .order('service_name');

      if (error) throw error;
      setServices(data || []);
      // Build service -> pair map
      const pairMap = new Map<string, string | null>();
      ; (data || []).forEach(s => pairMap.set(s.service_id, s.pair_service_id ?? null));
      setServicePairMap(pairMap);
      // Build serviceId -> service_name map
      const nameMap = new Map<string, string>();
      ; (data || []).forEach(s => nameMap.set(s.service_id, s.service_name));
      setServiceNameMap(nameMap);
      // Default to all services selected
      setSelectedServices((data || []).map(s => s.service_id));
    } catch (error) {
      console.error('Error loading services:', error);
      toast({
        title: "Error",
        description: "Failed to load services. Please try again.",
        variant: "destructive"
      });
    }
  };

  const loadReferenceMileages = async () => {
    try {
      const { data, error } = await ((supabase as any).from('service_mg_versions')
        .select('service_id, fuel_mileage, total_kms, mg_data')
        .eq('status', 'Active'));

      if (error) throw error;

      const mileageMap = new Map<string, number>();
      const distanceMap = new Map<string, number>();
      const fuelQtyMapData = new Map<string, number>();

      data?.forEach((item: any) => {
        mileageMap.set(item.service_id, item.fuel_mileage);
        // total_kms is the MG distance to be used in the consumption formula
        distanceMap.set(item.service_id, item.total_kms);

        // Extract fuel_qty from mg_data
        if (item.mg_data && typeof item.mg_data === 'object' && 'fuel_qty' in item.mg_data) {
          const fuelQty = item.mg_data.fuel_qty;
          if (typeof fuelQty === 'number') {
            fuelQtyMapData.set(item.service_id, fuelQty);
          }
        }
      });

      setReferenceMileages(mileageMap);
      setReferenceDistances(distanceMap);
      setFuelQtyMap(fuelQtyMapData);
    } catch (error) {
      console.error('Error loading reference mileages:', error);
    }
  };

  const loadFuelAvgData = async () => {
    try {
      setLoading(true);

      const startDate = dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined;
      const endDate = dateRange?.to ? format(dateRange.to, 'yyyy-MM-dd') : undefined;

      const { data, error } = await supabase
        .from('trips')
        .select('service_id, vehicle_number, calculated_mileage, departure_datetime')
        .in('service_id', selectedServices)
        .gte('departure_datetime', `${startDate} 00:00:00`)
        .lte('departure_datetime', `${endDate} 23:59:59`)
        .not('calculated_mileage', 'is', null);

      if (error) throw error;

      // Group by service pair and vehicle_number to ensure each vehicle appears only once per pair
      const groupedData = new Map<string, {
        pairKey: string;
        service_id: string; // Keep first service_id for display
        vehicle_number: string;
        mileages: number[];
        trips: Array<{ date: string; mileage: number }>; // Store date and mileage for detailed logging
        mgTotalKms: number;
      }>();

      data?.forEach(trip => {
        // Determine the pair key for this trip
        const pair = servicePairMap.get(trip.service_id) || null;
        const pairIds = pair ? [trip.service_id, pair].sort() : [trip.service_id];
        const pairKey = pairIds.join('-');

        // Use the first service_id in the sorted pair for consistency
        const primaryServiceId = pairIds[0];

        // Group by pairKey-vehicleNumber instead of serviceId-vehicleNumber
        const key = `${pairKey}-${trip.vehicle_number}`;

        // Extract date from departure_datetime
        const tripDate = trip.departure_datetime ? format(new Date(trip.departure_datetime), 'yyyy-MM-dd') : '';

        if (!groupedData.has(key)) {
          // Get mgTotalKms from the primary service_id in the pair (they should be the same)
          const mgTotalKms = referenceDistances.get(primaryServiceId) || 0;
          groupedData.set(key, {
            pairKey: pairKey,
            service_id: primaryServiceId, // Use first service_id in pair for consistency
            vehicle_number: trip.vehicle_number,
            mileages: [],
            trips: [],
            mgTotalKms: mgTotalKms
          });
        }
        const group = groupedData.get(key)!;
        group.mileages.push(trip.calculated_mileage);
        group.trips.push({ date: tripDate, mileage: trip.calculated_mileage });
      });

      // Service pair and vehicle for logging (1458-1459, first vehicle)
      const detailedLogPair = '1458-1459';
      let loggedVehicle = false;

      // Calculate average consumption using formula: (mg_dist / avg_calc_mileage) / 2
      const avgData: FuelAvgData[] = Array.from(groupedData.values()).map(group => {
        // Calculate average mileage: sum of all mileages / number of trips
        const avgMileage = group.mileages.reduce((sum, mileage) => sum + mileage, 0) / group.mileages.length;

        // Calculate average consumption: (mgTotalKms / avgMileage) / 2
        const avgConsumption = avgMileage > 0
          ? (group.mgTotalKms / avgMileage) * 2
          : 0;

        // Calculate fuel_qty for the pair
        let fuelQty = 0;
        const pairIds = group.pairKey.split('-');

        // Special handling for 980-981: fetch both and divide by 2
        if (group.pairKey === '980-981') {
          const fuelQty1 = fuelQtyMap.get('980') || 0;
          const fuelQty2 = fuelQtyMap.get('981') || 0;
          fuelQty = (fuelQty1 + fuelQty2) / 2;
        } else {
          // For other pairs, use the primary service_id's fuel_qty
          fuelQty = fuelQtyMap.get(group.service_id) || 0;
        }

        // Log only once for the first vehicle in 1458-1459 pair
        if (group.pairKey === detailedLogPair && !loggedVehicle) {
          console.log(`\n[FuelAvg] Service ID: ${group.pairKey} | Vehicle: ${group.vehicle_number}`);
          console.log(`  Trip mileages: [${group.mileages.map(m => m.toFixed(2)).join(', ')}]`);
          console.log(`  Number of trips: ${group.mileages.length}`);
          console.log(`  Sum of mileages: ${group.mileages.reduce((sum, m) => sum + m, 0).toFixed(2)}`);
          console.log(`  Average Mileage = Sum / Trips = ${group.mileages.reduce((sum, m) => sum + m, 0).toFixed(2)} / ${group.mileages.length} = ${avgMileage.toFixed(2)}`);
          console.log(`  mgTotalKms: ${group.mgTotalKms}`);
          console.log(`  Avg Consumption = mgTotalKms / avgMileage = ${group.mgTotalKms} / ${avgMileage.toFixed(2)} = ${avgConsumption.toFixed(2)} litres\n`);
          loggedVehicle = true;
        }

        return {
          service_id: group.service_id,
          vehicle_number: group.vehicle_number,
          avg_consumption: avgConsumption,
          fuel_qty: fuelQty
        };
      });
      setFuelAvgData(avgData);
    } catch (error) {
      console.error('Error loading fuel average data:', error);
      toast({
        title: "Error",
        description: "Failed to load fuel average data. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleServiceSelection = (value: string) => {
    if (value === 'all') {
      setSelectedServices(services.map(s => s.service_id));
    } else {
      setSelectedServices(value ? value.split(',') : []);
    }
  };

  const handleSelectAll = () => {
    setSelectedServices(services.map(s => s.service_id));
  };

  const handleDeselectAll = () => {
    setSelectedServices([]);
  };

  const handleServiceToggle = (serviceId: string) => {
    if (selectedServices.includes(serviceId)) {
      setSelectedServices(selectedServices.filter(id => id !== serviceId));
    } else {
      setSelectedServices([...selectedServices, serviceId]);
    }
  };

  // Filter services based on search query
  const filteredServices = services.filter(service =>
    service.service_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    service.service_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading && services.length === 0) {
    return (
      <div className="max-w-7xl mx-auto p-4 md:p-8">
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  const routeCategoryFullName = (cat: string) => {
    switch (cat) {
      case 'tirupathi': return 'Tirupathi';
      case 'blr': return 'Bangalore';
      case 'pune': return 'Pune';
      case 'guntur': return 'Guntur';
      case 'eluru': return 'Eluru';
      case 'bhim': return 'Bhimavaram';
      case 'vija': return 'Vijayawada';
      default: return '';
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-1 md:p-2">
      <div className="space-y-2">
        {/* Header */}
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-2xl font-bold">Service ID Fuel Average</h1>
          <div className="flex items-center gap-4">
            <Button
              onClick={loadFuelAvgData}
              disabled={loading}
              variant="outline"
              size="icon"
              className="flex items-center justify-center"
              title={loading ? 'Loading...' : 'Refresh Data'}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-3">
            <div className="flex flex-col lg:flex-row gap-4 items-end justify-between">
              <div className="flex flex-col lg:flex-row gap-4 items-end">
                {/* Service ID Multi-Select */}
                <div className="w-64">
                  <Select open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Service IDs">
                        {selectedServices.length === services.length
                          ? 'All Services Selected'
                          : selectedServices.length === 0
                            ? 'Select Services'
                            : `${selectedServices.length} Services Selected`}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {/* Search Input */}
                      <div className="p-2 border-b">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                          <Input
                            placeholder="Search services..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 h-8"
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                      </div>

                      {/* Bulk Action Buttons */}
                      <div className="p-2 border-b">
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSelectAll}
                            className="flex items-center gap-1 h-7 text-xs"
                          >
                            Select All
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleDeselectAll}
                            className="flex items-center gap-1 h-7 text-xs"
                          >
                            Deselect All
                          </Button>
                        </div>
                      </div>

                      {/* Services List */}
                      <div className="max-h-48 overflow-y-auto">
                        {filteredServices.length === 0 ? (
                          <div className="p-3 text-sm text-gray-500 text-center">
                            No services found
                          </div>
                        ) : (
                          filteredServices.map((service) => (
                            <div
                              key={service.service_id}
                              className={`flex items-center space-x-2 p-2 hover:bg-gray-100 cursor-pointer ${selectedServices.includes(service.service_id)
                                ? 'bg-blue-50 text-blue-600'
                                : ''
                                }`}
                              onClick={() => handleServiceToggle(service.service_id)}
                            >
                              <div className="flex items-center space-x-2 flex-1">
                                {selectedServices.includes(service.service_id) && (
                                  <span className="text-blue-600 font-bold">✓</span>
                                )}
                                <span className="text-sm">
                                  {service.service_id} - {service.service_name}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </SelectContent>
                  </Select>
                </div>

                {/* Date Range Selector */}
                <div className="w-64">
                  <DatePickerWithRange
                    date={dateRange}
                    setDate={setDateRange}
                    className="w-full"
                  />
                </div>
              </div>

              {/* Apply Filters Button */}
              <div className="flex-shrink-0">
                <Button onClick={loadFuelAvgData} disabled={loading || selectedServices.length === 0}>
                  {loading ? 'Loading...' : 'Apply Filters'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Fuel Average Data - Grouped by Service Pairs */}
        {selectedServices.length === 0 ? (
          <div className="text-center py-8 text-gray-500">Please select at least one service ID to view fuel average data.</div>
        ) : loading ? (
          <div className="space-y-4">
            <Skeleton className="h-12 w-full" />
            {[...Array(5)].map((_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        ) : fuelAvgData.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No fuel data found for the selected service and date range.</div>
        ) : (
          <div className="flex justify-center">
            <table className="border-collapse border border-gray-300 rounded-lg">
              <thead>
                <tr>
                  <th className="text-center px-2 py-1 font-semibold text-sm border-r border-gray-300 w-40">Service ID</th>
                  <th className="text-center px-2 py-1 font-semibold text-sm border-r border-gray-300 w-32">Vehicle Number</th>
                  <th className="text-center px-2 py-1 font-semibold text-sm border-r border-gray-300">Avg Consumption(in litres)</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const grouped = fuelAvgData.reduce((acc, item) => {
                    const pair = servicePairMap.get(item.service_id) || null;
                    const a = pair ? [item.service_id, pair].sort() : [item.service_id];
                    const pairKey = a.join('-');
                    if (!acc.has(pairKey)) acc.set(pairKey, [] as typeof fuelAvgData);
                    acc.get(pairKey)!.push(item);
                    return acc;
                  }, new Map<string, typeof fuelAvgData>());

                  const groupedEntries = Array.from(grouped.entries()).sort(([keyA], [keyB]) => {
                    const catA = getCategoryForPairKey(keyA);
                    const catB = getCategoryForPairKey(keyB);
                    const idxA = routeCategoryPriority.indexOf(catA as any);
                    const idxB = routeCategoryPriority.indexOf(catB as any);
                    return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
                  });

                  const routeLabel = (cat: string) => {
                    if (cat === 'zzz') return '';
                    return cat.charAt(0).toUpperCase() + cat.slice(1);
                  };

                  return groupedEntries.flatMap(([pairKey, rows]) => {
                    const cat = getCategoryForPairKey(pairKey);
                    const label = routeLabel(cat);
                    return rows.map((item, idx) => (
                      <React.Fragment key={`${pairKey}-${item.service_id}-${item.vehicle_number}`}>
                        <tr className="bg-white">
                          {idx === 0 && (
                            <td rowSpan={rows.length} className="px-2 py-1 font-medium text-sm border-r border-gray-300 w-40 text-center align-middle">
                              <div className="flex flex-col gap-1 items-center justify-center h-full">
                                {label && (
                                  <span className="text-xs text-gray-600">{routeCategoryFullName(cat)}</span>
                                )}
                                <span>{pairKey}</span>
                                {item.fuel_qty > 0 && (
                                  <span className="text-sm text-gray-700">{item.fuel_qty.toFixed(2)}</span>
                                )}
                              </div>
                            </td>
                          )}
                          <td className="px-2 py-1 text-sm border-r border-gray-300 w-32 text-center">{item.vehicle_number}</td>
                          <td className="px-2 py-1 text-center text-sm border-r border-gray-300">{item.avg_consumption.toFixed(2)}</td>
                        </tr>
                        {idx === rows.length - 1 && (
                          <tr>
                            <td colSpan={3} className="px-0 py-0">
                              <div className="border-b border-gray-300"></div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ));
                  });
                })()}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
