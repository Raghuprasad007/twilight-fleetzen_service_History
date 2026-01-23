import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { DateRange } from 'react-day-picker';
import { format, eachDayOfInterval } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { RefreshCw, Search, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { TablesInsert } from '@/integrations/supabase/types';

type Service = {
  service_id: string;
  service_name: string;
};

type Vehicle = {
  vehicle_number: string;
};

type TripData = {
  service_id?: string;
  vehicle_number?: string;
  date: string;
  drivers: string[];
  service_ids: string[]; // For vehicle mode
  vehicle_numbers: string[]; // For service mode
  calculated_mileages: (number | null)[];
  statuses: string[];
};

export default function FuelConsumptionPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [tripData, setTripData] = useState<TripData[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    const params = new URLSearchParams(window.location.search);
    const fromParam = params.get('from');
    const toParam = params.get('to');

    if (fromParam && toParam) {
      return {
        from: new Date(fromParam),
        to: new Date(toParam)
      };
    }

    return {
      from: new Date(new Date().setDate(new Date().getDate() - 7)),
      to: new Date()
    };
  });
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [selectedVehicles, setSelectedVehicles] = useState<string[]>([]);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [filterType, setFilterType] = useState<'services' | 'vehicles'>('services');
  const [referenceMileages, setReferenceMileages] = useState<Map<string, number>>(new Map());
  const { toast } = useToast();
  const { user } = useAuth();


  // Component renders (JSX appears on screen)
  // React runs useEffect after the render
  // useEffect executes the function inside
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

      console.log('[PageView] Logging visit for Parking Incharge:', opsProfile.id, 'on page: FuelConsumptionPage');

      const pageView: any = {
        user_name: opsProfile.id,  // e.g. surya_g
        page_name: 'FuelConsumptionPage',
        viewed_at: new Date().toISOString(),
      };

      const { error: logError } = await ((supabase as any).from('page_views').insert(pageView));
      if (logError) {
        console.error('[PageView] Failed to log:', logError.message);
      } else {
        console.log('[PageView] Successfully logged FuelConsumptionPage view.');
      }
    };
    logPageView();
  }, [user]);

  // Route categorization helpers (by route names in service_name)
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
  const routeCategoryFullName = (cat: string) => {
    switch (cat) {
      case 'tirupathi': return 'Tirupathi route';
      case 'blr': return 'Bangalore route';
      case 'pune': return 'Pune route';
      case 'guntur': return 'Guntur route';
      case 'eluru': return 'Eluru route';
      case 'bhim': return 'Bhimavaram route';
      case 'vija': return 'Vijayawada route';
      default: return '';
    }
  };

  // Load services and vehicles on component mount
  useEffect(() => {
    loadServices();
    loadVehicles();
    loadVehicles();
    loadReferenceMileages();
  }, []);

  // Check for deep linking
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const vehicleParam = params.get('vehicle_number');

    if (vehicleParam && vehicles.length > 0) {
      setFilterType('vehicles');
      setHighlightedId(vehicleParam);
      setSelectedVehicles(vehicles.map(v => v.vehicle_number));

      setTimeout(() => {
        const element = document.getElementById(`row-${vehicleParam}`);
        if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 1000);
    }
  }, [vehicles]);

  // Load reference mileages from service_mg_versions table
  const loadReferenceMileages = async () => {
    try {
      // Use explicit type assertion for supabase client to bypass strict type checks for now
      const { data, error } = await ((supabase as any).from('service_mg_versions')
        .select('service_id, fuel_mileage')
        .eq('status', 'Active'));

      if (error) throw error;

      const mileageMap = new Map<string, number>();
      data?.forEach((item: any) => {
        mileageMap.set(item.service_id, item.fuel_mileage);
      });

      console.log('Loaded reference mileages:', mileageMap);
      setReferenceMileages(mileageMap);
    } catch (error) {
      console.error('Error loading reference mileages:', error);
    }
  };

  // Load trip data when filters change
  useEffect(() => {
    if (dateRange?.from && dateRange?.to) {
      loadTripData();
    }
  }, [dateRange, selectedServices, selectedVehicles, filterType]);

  const loadServices = async () => {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('service_id, service_name')
        .order('service_name');

      if (error) throw error;
      setServices(data || []);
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

  const loadVehicles = async () => {
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('vehicle_number')
        .order('vehicle_number');

      if (error) throw error;
      setVehicles(data || []);
    } catch (error) {
      console.error('Error loading vehicles:', error);
      toast({
        title: "Error",
        description: "Failed to load vehicles. Please try again.",
        variant: "destructive"
      });
    }
  };

  const loadTripData = async () => {
    try {
      setLoading(true);

      if (filterType === 'services' && selectedServices.length === 0) {
        setTripData([]);
        return;
      }

      if (filterType === 'vehicles' && selectedVehicles.length === 0) {
        setTripData([]);
        return;
      }

      const startDate = dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined;
      const endDate = dateRange?.to ? format(dateRange.to, 'yyyy-MM-dd') : undefined;

      // Query trips with staff assignments to get driver information
      let query = supabase
        .from('trips')
        .select(`
          trip_id,
          service_id,
          vehicle_number,
          calculated_mileage,
          trip_status,
          departure_datetime,
          trip_staff_assignments(
            staff_id,
            staff_type
          )
        `)
        .gte('departure_datetime', `${startDate} 00:00:00`)
        .lte('departure_datetime', `${endDate} 23:59:59`);

      if (filterType === 'services') {
        query = query.in('service_id', selectedServices);
      } else {
        query = query.in('vehicle_number', selectedVehicles);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Get all unique staff IDs for drivers
      const driverStaffIds = new Set<string>();
      data?.forEach(trip => {
        if (trip.trip_staff_assignments && Array.isArray(trip.trip_staff_assignments)) {
          trip.trip_staff_assignments.forEach(assignment => {
            if (assignment.staff_type === 'Driver') {
              driverStaffIds.add(assignment.staff_id);
            }
          });
        }
      });

      // Fetch driver names
      const driverNames = new Map<string, string>();
      if (driverStaffIds.size > 0) {
        const { data: driversData, error: driversError } = await supabase
          .from('drivers')
          .select('driver_id, full_name')
          .in('driver_id', Array.from(driverStaffIds));

        if (!driversError && driversData) {
          driversData.forEach(driver => {
            driverNames.set(driver.driver_id, driver.full_name);
          });
        }
      }

      // Process data to group by service_id or vehicle_number and date
      const processedData: TripData[] = [];
      const dataMap = new Map<string, TripData>();

      data?.forEach(trip => {
        const date = format(new Date(trip.departure_datetime), 'yyyy-MM-dd');
        const key = filterType === 'services'
          ? `${trip.service_id}-${date}`
          : `${trip.vehicle_number}-${date}`;

        if (!dataMap.has(key)) {
          dataMap.set(key, {
            service_id: filterType === 'services' ? trip.service_id : undefined,
            vehicle_number: filterType === 'vehicles' ? trip.vehicle_number : undefined,
            date,
            drivers: [],
            service_ids: [],
            vehicle_numbers: [],
            calculated_mileages: [],
            statuses: []
          });
        }

        const existing = dataMap.get(key)!;

        // For service mode: add vehicle numbers, for vehicle mode: add service IDs
        if (filterType === 'services') {
          if (!existing.vehicle_numbers.includes(trip.vehicle_number)) {
            existing.vehicle_numbers.push(trip.vehicle_number);
          }
        } else {
          if (!existing.service_ids.includes(trip.service_id)) {
            existing.service_ids.push(trip.service_id);
          }
        }

        // Add calculated mileage if not already present
        if (!existing.calculated_mileages.includes(trip.calculated_mileage)) {
          existing.calculated_mileages.push(trip.calculated_mileage);
        }

        // Add status if not already present
        if (!existing.statuses.includes(trip.trip_status)) {
          existing.statuses.push(trip.trip_status);
        }

        // Process staff assignments to get drivers
        if (trip.trip_staff_assignments && Array.isArray(trip.trip_staff_assignments)) {
          trip.trip_staff_assignments.forEach(assignment => {
            if (assignment.staff_type === 'Driver') {
              const driverName = driverNames.get(assignment.staff_id);
              if (driverName && !existing.drivers.includes(driverName)) {
                existing.drivers.push(driverName);
              }
            }
          });
        }
      });

      setTripData(Array.from(dataMap.values()));
    } catch (error) {
      console.error('Error loading trip data:', error);
      toast({
        title: "Error",
        description: "Failed to load trip data. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFilterTypeChange = (value: string) => {
    setFilterType(value as 'services' | 'vehicles');
    if (value === 'services') {
      setSelectedVehicles([]);
      setSelectedServices(services.map(s => s.service_id));
    } else {
      setSelectedServices([]);
      setSelectedVehicles(vehicles.map(v => v.vehicle_number));
    }
  };

  const handleServiceSelection = (value: string) => {
    if (value === 'all') {
      setSelectedServices(services.map(s => s.service_id));
    } else {
      setSelectedServices(value ? value.split(',') : []);
    }
  };

  const handleVehicleSelection = (value: string) => {
    if (value === 'all') {
      setSelectedVehicles(vehicles.map(v => v.vehicle_number));
    } else {
      setSelectedVehicles(value ? value.split(',') : []);
    }
  };

  const handleSelectAll = () => {
    if (filterType === 'services') {
      setSelectedServices(services.map(s => s.service_id));
    } else {
      setSelectedVehicles(vehicles.map(v => v.vehicle_number));
    }
  };

  const handleDeselectAll = () => {
    if (filterType === 'services') {
      setSelectedServices([]);
    } else {
      setSelectedVehicles([]);
    }
  };

  const handleItemToggle = (id: string) => {
    if (filterType === 'services') {
      if (selectedServices.includes(id)) {
        setSelectedServices(selectedServices.filter(serviceId => serviceId !== id));
      } else {
        setSelectedServices([...selectedServices, id]);
      }
    } else {
      if (selectedVehicles.includes(id)) {
        setSelectedVehicles(selectedVehicles.filter(vehicleNumber => vehicleNumber !== id));
      } else {
        setSelectedVehicles([...selectedVehicles, id]);
      }
    }
  };

  // Helper function to abbreviate city names by taking first 3 characters
  const abbreviateCityName = (cityName: string): string => {
    return cityName.substring(0, 3);
  };

  // Helper function to format service name with abbreviations
  const formatServiceName = (serviceName: string): string => {
    // Remove service ID from the beginning (e.g., "1046 Hyderabad-Eluru" -> "Hyderabad-Eluru")
    const withoutServiceId = serviceName.replace(/^\d+\s+/, '');

    const parts = withoutServiceId.split(/[-–—]/);
    if (parts.length >= 2) {
      const fromCity = parts[0].trim();
      const toCity = parts[1].trim();
      return `${abbreviateCityName(fromCity)}-${abbreviateCityName(toCity)}`;
    }
    return withoutServiceId;
  };

  // Helper function to format service/vehicle name
  const formatItemName = (item: Service | Vehicle): string => {
    if ('service_name' in item) {
      return formatServiceName(item.service_name);
    }
    return item.vehicle_number;
  };

  // Filter items based on search query
  const filteredItems = useMemo(() => {
    if (!searchQuery) return filterType === 'services' ? services : vehicles;
    const items = filterType === 'services' ? services : vehicles;
    return items.filter(item =>
    (filterType === 'services'
      ? (item as Service).service_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item as Service).service_name.toLowerCase().includes(searchQuery.toLowerCase())
      : (item as Vehicle).vehicle_number.toLowerCase().includes(searchQuery.toLowerCase())
    )
    );
  }, [filterType === 'services' ? services : vehicles, searchQuery, filterType]);

  // Generate date columns (sorted descending, latest first)
  const dateColumns = useMemo(() => {
    if (!dateRange?.from || !dateRange?.to) return [];

    const dates = eachDayOfInterval({
      start: dateRange.from,
      end: dateRange.to
    });

    return dates.sort((a, b) => b.getTime() - a.getTime()); // Descending order (latest first)
  }, [dateRange]);

  // Get trip data for a specific service/vehicle and date
  const getTripDataForItemAndDate = (itemId: string, date: Date): TripData | null => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const tripDataItem = tripData.find(data => {
      if (filterType === 'services') {
        return data.service_id === itemId && data.date === dateStr;
      } else {
        return data.vehicle_number === itemId && data.date === dateStr;
      }
    });

    return tripDataItem || null;
  };

  const getMileageTextColor = (tripData: TripData | null, serviceId?: string): string => {
    if (!tripData || !tripData.calculated_mileages.some(m => m !== null)) {
      return 'text-gray-500'; // Default gray for no data
    }

    const validMileages = tripData.calculated_mileages.filter(m => m !== null) as number[];
    if (validMileages.length === 0) {
      return 'text-gray-500'; // Default gray for no valid mileage
    }

    // Use the first valid mileage for color determination
    const mileage = validMileages[0];

    // Get reference mileage from service_mg_versions table
    const referenceMileage = serviceId ? referenceMileages.get(serviceId) : 3.5; // Default fallback

    if (!referenceMileage) {
      return 'text-gray-500'; // Gray if no reference mileage found
    }

    if (mileage >= referenceMileage + 0.3) {
      return 'text-[#3C9245]';
    } else if (mileage >= referenceMileage) {
      return 'text-[#E97451]';
    } else if (mileage >= referenceMileage - 0.2) {
      return 'text-[#D2042D]';
    } else {
      return 'text-[#D2042D]';
    }
  };

  const selectedItems = filterType === 'services' ? selectedServices : selectedVehicles;
  // Sort services by route category priority; vehicles unchanged
  const sortedSelectedItems = useMemo(() => {
    if (filterType !== 'services') return selectedItems;
    const serviceMap = new Map(services.map(s => [s.service_id, s] as const));
    return [...selectedItems].sort((a, b) => {
      const sa = serviceMap.get(a);
      const sb = serviceMap.get(b);
      const ca = routeCategoryPriority.indexOf(detectRouteFromName(sa?.service_name) as any);
      const cb = routeCategoryPriority.indexOf(detectRouteFromName(sb?.service_name) as any);
      const ia = ca === -1 ? 999 : ca;
      const ib = cb === -1 ? 999 : cb;
      return ia - ib;
    });
  }, [filterType, selectedItems, services]);
  const currentItems = filterType === 'services' ? services : vehicles;

  if (loading && currentItems.length === 0) {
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

  return (
    <div className="max-w-7xl mx-auto p-1 md:p-2">
      <div className="space-y-2">
        {/* Header */}
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-2xl font-bold">Fuel Mileage Detail</h1>
          <div className="flex items-center gap-4">
            <Button
              onClick={loadTripData}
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
            <div className="flex flex-col lg:flex-row gap-2 items-end justify-between">
              <div className="flex flex-col lg:flex-row gap-2 items-end">
                {/* Filter Type Selector */}
                <div className="w-32">
                  <Select value={filterType} onValueChange={handleFilterTypeChange}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="services">Services</SelectItem>
                      <SelectItem value="vehicles">Vehicles</SelectItem>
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

                {/* Item Selector - Multi-Select ComboBox */}
                <div className="flex items-center gap-2">
                  <div className="w-64">
                    <Select open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={`Select ${filterType}`}>
                          {selectedItems.length === currentItems.length
                            ? `All ${filterType.charAt(0).toUpperCase() + filterType.slice(1)} Selected`
                            : selectedItems.length === 0
                              ? `Select ${filterType.charAt(0).toUpperCase() + filterType.slice(1)}`
                              : `${selectedItems.length} ${filterType.charAt(0).toUpperCase() + filterType.slice(1)} Selected`}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {/* Search Input */}
                        <div className="p-2 border-b">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                            <Input
                              placeholder={`Search ${filterType}...`}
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

                        {/* Items List */}
                        <div className="max-h-48 overflow-y-auto">
                          {filteredItems.length === 0 ? (
                            <div className="p-3 text-sm text-gray-500 text-center">
                              No {filterType} found
                            </div>
                          ) : (
                            filteredItems.map((item) => (
                              <div
                                key={filterType === 'services' ? (item as Service).service_id : (item as Vehicle).vehicle_number}
                                className={`flex items-center space-x-2 p-2 hover:bg-gray-100 cursor-pointer ${selectedItems.includes(filterType === 'services' ? (item as Service).service_id : (item as Vehicle).vehicle_number)
                                  ? 'bg-blue-50 text-blue-600'
                                  : ''
                                  }`}
                                onClick={() => handleItemToggle(filterType === 'services' ? (item as Service).service_id : (item as Vehicle).vehicle_number)}
                              >
                                <div className="flex items-center space-x-2 flex-1">
                                  {selectedItems.includes(filterType === 'services' ? (item as Service).service_id : (item as Vehicle).vehicle_number) && (
                                    <span className="text-blue-600 font-bold">✓</span>
                                  )}
                                  <span className="text-sm">
                                    {filterType === 'services'
                                      ? `${(item as Service).service_id} - ${formatItemName(item as Service)}`
                                      : `${(item as Vehicle).vehicle_number}`
                                    }
                                  </span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Selected Items Count */}
                  {selectedItems.length > 0 && (
                    <div className="text-xs text-gray-600 whitespace-nowrap">
                      {selectedItems.length} {filterType.slice(0, -1)}{selectedItems.length !== 1 ? 's' : ''} selected
                    </div>
                  )}
                </div>
              </div>

              {/* Apply Filters Button */}
              <div className="flex-shrink-0">
                <Button onClick={loadTripData} disabled={loading}>
                  {loading ? 'Loading...' : 'Apply Filters'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Trip Data Grid */}
        <Card>
          <CardContent>
            {selectedItems.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Please select at least one {filterType.slice(0, -1)} to view trip data.
              </div>
            ) : loading ? (
              <div className="space-y-4">
                {/* Skeleton for table header */}
                <div className="flex">
                  <Skeleton className="h-12 w-[120px] mr-4" />
                  {dateColumns.map((_, index) => (
                    <Skeleton key={index} className="h-12 w-[120px] mr-4" />
                  ))}
                </div>
                {/* Skeleton for table rows */}
                {selectedItems.slice(0, 5).map((_, index) => (
                  <div key={index} className="flex">
                    <Skeleton className="h-16 w-[120px] mr-4" />
                    {dateColumns.map((_, colIndex) => (
                      <Skeleton key={colIndex} className="h-16 w-[120px] mr-4" />
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-auto max-h-[70vh]">
                <table className="min-w-full border-collapse">
                  <thead className="sticky top-0 bg-white z-20">
                    <tr>
                      {/* Sticky Column Header */}
                      <th
                        className="fixed left-0 bg-white z-50 border-r border-b w-[120px] p-3 font-semibold shadow-lg text-left"
                        style={{
                          position: 'fixed',
                          top: '0px',
                          left: '0px',
                          zIndex: 50,
                          minWidth: '120px',
                          maxWidth: '120px'
                        }}
                      >
                        {filterType === 'services' ? 'Service' : 'Vehicle'}
                      </th>
                      {/* Date Headers */}
                      {dateColumns.map((date) => (
                        <th key={date.toISOString()} className="min-w-[120px] p-3 font-semibold text-center border-r border-b bg-white">
                          {format(date, 'MMM dd')}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {(filterType === 'services' ? sortedSelectedItems : selectedItems).map((itemId) => {
                      const item = currentItems.find(i =>
                        (filterType === 'services' ? (i as Service).service_id === itemId : (i as Vehicle).vehicle_number === itemId)
                      );
                      if (!item) return null;

                      return (
                        <tr
                          key={itemId}
                          id={`row-${itemId}`}
                          className={highlightedId === itemId ? "bg-blue-50" : ""}
                        >
                          {/* Sticky Column */}
                          <td
                            className={`sticky left-0 border-r w-[120px] p-3 shadow-sm ${highlightedId === itemId ? "bg-blue-50 z-30" : "bg-white z-20"}`}
                            style={{
                              position: 'sticky',
                              left: 0,
                              zIndex: highlightedId === itemId ? 30 : 20,
                              minWidth: '120px',
                              maxWidth: '120px',
                              boxShadow: highlightedId === itemId ? 'inset 0 0 0 2px #2563eb' : undefined
                            }}
                          >
                            {filterType === 'services' ? (
                              <div className="font-medium text-center">
                                <div className="text-sm font-bold">{(item as Service).service_id}</div>
                                <div className="text-sm text-gray-600">{formatItemName(item as Service)}</div>
                                {(() => {
                                  const cat = detectRouteFromName((item as Service).service_name);
                                  const label = routeCategoryFullName(cat);
                                  return label ? (
                                    <div className="text-[10px] text-gray-600">{label}</div>
                                  ) : null;
                                })()}
                              </div>
                            ) : (
                              <div className="font-medium text-center">
                                <div className="text-sm font-bold">{(item as Vehicle).vehicle_number}</div>
                              </div>
                            )}
                          </td>

                          {/* Trip Data Cells */}
                          {dateColumns.map((date) => {
                            const tripData = getTripDataForItemAndDate(itemId, date);
                            return (
                              <td
                                key={`${itemId}-${date.toISOString()}`}
                                className={`min-w-[100px] max-w-[120px] p-2 border-r border-b ${highlightedId === itemId ? "relative z-10" : "bg-white"}`}
                                style={{
                                  boxShadow: highlightedId === itemId ? 'inset 0 0 0 2px #2563eb' : undefined
                                }}
                              >
                                {tripData ? (
                                  <div className="text-center space-y-0.5">
                                    {/* Calculated Mileage - Bigger font at top */}
                                    <div className={`text-lg font-bold ${getMileageTextColor(tripData, filterType === 'services' ? itemId : tripData?.service_ids?.[0])}`}>
                                      {tripData.calculated_mileages.some(m => m !== null)
                                        ? tripData.calculated_mileages.filter(m => m !== null).map(m => m?.toFixed(2)).join(', ')
                                        : '-'}
                                    </div>
                                    {/* Driver Names - Smaller font */}
                                    <div className="text-[10px] text-gray-700 truncate" title={tripData.drivers.length > 0 ? tripData.drivers.join(', ') : 'No Drivers'}>
                                      {tripData.drivers.length > 0 ? tripData.drivers.join(', ') : 'No Drivers'}
                                    </div>
                                    {/* Service IDs (for vehicle mode) or Vehicle Numbers (for service mode) - Smaller font */}
                                    {filterType === 'services' ? (
                                      <div className="text-[10px] text-gray-700 truncate">
                                        {tripData.vehicle_numbers.length > 0 ? tripData.vehicle_numbers.join(', ') : 'No Vehicles'}
                                      </div>
                                    ) : (
                                      <div className="text-[10px] text-gray-700 truncate">
                                        {tripData.service_ids.length > 0 ? tripData.service_ids.join(', ') : 'No Services'}
                                      </div>
                                    )}
                                    {/* Status Dot - Top right corner */}
                                    <div className="absolute top-1 right-1">
                                      {tripData.statuses.includes('Breakdown') ? (
                                        <div className="w-2 h-2 bg-orange-400 rounded-full"></div>
                                      ) : tripData.statuses.includes('Cancelled') ? (
                                        <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                      ) : (
                                        <div className="w-2 h-2 bg-white-400 rounded-full"></div>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-center text-gray-400 text-sm">
                                    No Data
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
