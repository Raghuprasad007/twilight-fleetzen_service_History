import React, { useState, useEffect } from 'react';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { RefreshCw, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';

interface FuelEntry {
  entry_id: string;
  entry_datetime: string;
  vehicle_number: string;
  liters_filled: number;
  price_per_litre: number;
  status: string;
  is_full_tank: boolean;
  verified: boolean;
  remarks: string | null;
}

interface Trip {
  trip_id: string;
  service_id: string;
  service_name?: string;
  departure_datetime: string;
  vehicle_number: string;
  calculated_mileage: number | null;
  trip_status: string;
}

interface FuelEntryWithTrips extends FuelEntry {
  trips: Trip[];
}

const FuelProcessedEntriesPage = () => {
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    const today = new Date();
    const seventeenDaysAgo = new Date();
    seventeenDaysAgo.setDate(today.getDate() - 17);
    return { from: seventeenDaysAgo, to: today };
  });
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<FuelEntryWithTrips[]>([]);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [expandedEntries, setExpandedEntries] = useState<Set<string>>(new Set());
  const [verifiedColumnExists, setVerifiedColumnExists] = useState<boolean>(true);
  const [remarksInputs, setRemarksInputs] = useState<Record<string, string>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [verifiedFilter, setVerifiedFilter] = useState<string>('All');
  const [fullTankFilter, setFullTankFilter] = useState<string>('All');

  useEffect(() => {
    if (dateRange?.from && dateRange?.to) {
      loadData();
    }
  }, [dateRange]);

  const loadData = async () => {
    if (!dateRange?.from || !dateRange?.to) return;

    try {
      setLoading(true);

      const startDate = format(dateRange.from, 'yyyy-MM-dd');
      const endDate = format(dateRange.to, 'yyyy-MM-dd');

      // Fetch processed fuel entries in date range
      // Try with verified column first, fallback if it doesn't exist
      let fuelEntriesData: any;
      let fuelError: any;
      
      const queryWithVerified = supabase
        .from('fuel_entries')
        .select('entry_id, entry_datetime, vehicle_number, liters_filled, price_per_litre, status, is_full_tank, Verified, Remarks')
        .in('status', ['Processed', 'Pending', 'Error'])
        .gte('entry_datetime', `${startDate} 00:00:00`)
        .lte('entry_datetime', `${endDate} 23:59:59`)
        .order('entry_datetime', { ascending: false });

      const result = await queryWithVerified;
      fuelEntriesData = result.data;
      fuelError = result.error;

      // If Verified column doesn't exist, try without it
      if (fuelError && (fuelError.message?.toLowerCase().includes('verified') || fuelError.code === 'PGRST204')) {
        setVerifiedColumnExists(false);
        const queryWithoutVerified = supabase
          .from('fuel_entries')
          .select('entry_id, entry_datetime, vehicle_number, liters_filled, price_per_litre, status, is_full_tank, Remarks')
          .in('status', ['Processed', 'Pending', 'Error'])
          .gte('entry_datetime', `${startDate} 00:00:00`)
          .lte('entry_datetime', `${endDate} 23:59:59`)
          .order('entry_datetime', { ascending: false });
        
        const fallbackResult = await queryWithoutVerified;
        fuelEntriesData = fallbackResult.data;
        fuelError = fallbackResult.error;
      } else {
        setVerifiedColumnExists(true);
      }

      if (fuelError) throw fuelError;

      if (!fuelEntriesData || fuelEntriesData.length === 0) {
        setData([]);
        setLastRefresh(new Date());
        return;
      }

      // Get all entry IDs
      const entryIds = fuelEntriesData.map(fe => fe.entry_id);

      // Fetch trips that reference these fuel entries
      const { data: tripsData, error: tripsError } = await supabase
        .from('trips')
        .select('trip_id, service_id, departure_datetime, vehicle_number, calculated_mileage, trip_status')
        .in('processing_fuel_entry_id', entryIds)
        .order('departure_datetime', { ascending: false });

      if (tripsError) throw tripsError;

      // Group trips by fuel entry ID
      const tripsByEntryId = new Map<string, Trip[]>();
      (tripsData || []).forEach((trip: Trip) => {
        // Find which fuel entry this trip references
        // We need to get the processing_fuel_entry_id from the trip
        // But we already filtered by entryIds, so we need to fetch it again with that field
      });

      // Re-fetch trips with processing_fuel_entry_id and service name included
      const { data: tripsWithEntryId, error: tripsWithEntryIdError } = await supabase
        .from('trips')
        .select('trip_id, service_id, departure_datetime, vehicle_number, calculated_mileage, trip_status, processing_fuel_entry_id, service:services(service_name)')
        .in('processing_fuel_entry_id', entryIds)
        .order('departure_datetime', { ascending: false });

      if (tripsWithEntryIdError) throw tripsWithEntryIdError;

      // Group trips by processing_fuel_entry_id
      const tripsByEntryIdMap = new Map<string, Trip[]>();
      (tripsWithEntryId || []).forEach((trip: any) => {
        if (trip.processing_fuel_entry_id) {
          const entryId = trip.processing_fuel_entry_id;
          if (!tripsByEntryIdMap.has(entryId)) {
            tripsByEntryIdMap.set(entryId, []);
          }
          tripsByEntryIdMap.get(entryId)!.push({
            trip_id: trip.trip_id,
            service_id: trip.service_id,
            service_name: trip.service?.service_name || undefined,
            departure_datetime: trip.departure_datetime,
            vehicle_number: trip.vehicle_number,
            calculated_mileage: trip.calculated_mileage,
            trip_status: trip.trip_status,
          });
        }
      });

      // Combine fuel entries with their trips
      const fuelEntriesWithTrips: FuelEntryWithTrips[] = (fuelEntriesData || []).map((entry: any) => ({
        ...entry,
        verified: entry.Verified ?? entry.verified ?? false,
        remarks: entry.Remarks ?? entry.remarks ?? null,
        trips: tripsByEntryIdMap.get(entry.entry_id) || [],
      }));

      // Group by date
      const groupedByDate = new Map<string, FuelEntryWithTrips[]>();
      fuelEntriesWithTrips.forEach(entry => {
        const dateKey = format(new Date(entry.entry_datetime), 'yyyy-MM-dd');
        if (!groupedByDate.has(dateKey)) {
          groupedByDate.set(dateKey, []);
        }
        groupedByDate.get(dateKey)!.push(entry);
      });

      // Sort by date descending and flatten
      const sortedDates = Array.from(groupedByDate.keys()).sort((a, b) => b.localeCompare(a));
      const finalData: FuelEntryWithTrips[] = [];
      sortedDates.forEach(date => {
        finalData.push(...(groupedByDate.get(date) || []));
      });

      setData(finalData);
      setLastRefresh(new Date());
    } catch (error) {
      console.error('Error loading processed fuel entries:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFuelStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'Processed':
        return 'default';
      case 'Pending':
        return 'secondary';
      case 'Error':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  // Helper function to abbreviate city names by taking first 3 characters
  const abbreviateCityName = (cityName: string): string => {
    const firstThree = cityName.substring(0, 3);
    return firstThree.charAt(0).toUpperCase() + firstThree.slice(1).toLowerCase();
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

  // Format service display as "service_id(abbreviated_route)"
  const formatServiceDisplay = (serviceId: string, serviceName?: string): string => {
    if (serviceName) {
      const abbreviatedRoute = formatServiceName(serviceName);
      return `${serviceId}(${abbreviatedRoute})`;
    }
    return serviceId;
  };

  const toggleEntry = (entryId: string) => {
    setExpandedEntries(prev => {
      const newSet = new Set(prev);
      if (newSet.has(entryId)) {
        newSet.delete(entryId);
      } else {
        newSet.add(entryId);
      }
      return newSet;
    });
  };

  const handleVerifiedChange = async (entryId: string, verified: boolean) => {
    if (!verifiedColumnExists) {
      alert('The Verified column does not exist in the database. Please add it first.');
      return;
    }

    try {
      const { error } = await supabase
        .from('fuel_entries')
        .update({ Verified: verified } as any)
        .eq('entry_id', entryId);

      if (error) {
        // Check if it's a column not found error
        if (error.code === 'PGRST204' || error.message?.toLowerCase().includes('verified')) {
          setVerifiedColumnExists(false);
          alert('The Verified column does not exist in the database. Please add it first.');
          return;
        }
        throw error;
      }

      // Update local state
      setData(prevData =>
        prevData.map(entry =>
          entry.entry_id === entryId ? { ...entry, verified } : entry
        )
      );
    } catch (error: any) {
      console.error('Error updating verified status:', error);
      if (error.code === 'PGRST204' || error.message?.toLowerCase().includes('verified')) {
        setVerifiedColumnExists(false);
        alert('The Verified column does not exist in the database. Please add it first.');
      } else {
        alert('Failed to update verified status. Please try again.');
      }
    }
  };

  const handleRemarksChange = async (entryId: string, remarks: string) => {
    try {
      const { error } = await supabase
        .from('fuel_entries')
        .update({ Remarks: remarks || null } as any)
        .eq('entry_id', entryId);

      if (error) {
        throw error;
      }

      // Update local state
      setData(prevData =>
        prevData.map(entry =>
          entry.entry_id === entryId ? { ...entry, remarks: remarks || null } : entry
        )
      );
    } catch (error: any) {
      console.error('Error updating remarks:', error);
      alert('Failed to update remarks. Please try again.');
    }
  };

  // Filter data based on filters
  const filteredData = data.filter(entry => {
    // Search filter
    const searchMatch = searchTerm.trim() === '' || 
      entry.vehicle_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.entry_id.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Status filter
    const statusMatch = statusFilter === 'All' || entry.status === statusFilter;
    
    // Verified filter
    const verifiedMatch = verifiedFilter === 'All' || 
      (verifiedFilter === 'true' && entry.verified) ||
      (verifiedFilter === 'false' && !entry.verified);
    
    // Full tank filter
    const fullTankMatch = fullTankFilter === 'All' ||
      (fullTankFilter === 'true' && entry.is_full_tank) ||
      (fullTankFilter === 'false' && !entry.is_full_tank);
    
    return searchMatch && statusMatch && verifiedMatch && fullTankMatch;
  });

  // Group filtered data by date for display
  const groupedData = filteredData.reduce((acc, entry) => {
    const dateKey = format(new Date(entry.entry_datetime), 'yyyy-MM-dd');
    if (!acc[dateKey]) {
      acc[dateKey] = [];
    }
    acc[dateKey].push(entry);
    return acc;
  }, {} as Record<string, FuelEntryWithTrips[]>);

  const sortedDates = Object.keys(groupedData).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-4 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Processed Fuel Entries
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={loadData}
            variant="outline"
            size="icon"
            aria-label="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Filters - 2 rows on mobile, 1 row on desktop, sticky on mobile */}
      <div className="sticky top-0 z-10 bg-background pb-2 -mx-4 px-4 sm:static sm:z-auto sm:mx-0 sm:px-0">
        {/* Row 1: Three filters on mobile, all filters on desktop */}
        <div className="flex flex-col sm:flex-row gap-2 w-full">
          {/* Mobile: First row - 3 filters */}
          <div className="flex gap-2 sm:hidden">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="flex-1 h-8 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Status</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Processed">Processed</SelectItem>
                <SelectItem value="Error">Error</SelectItem>
              </SelectContent>
            </Select>
            <Select value={verifiedFilter} onValueChange={setVerifiedFilter}>
              <SelectTrigger className="flex-1 h-8 text-xs">
                <SelectValue placeholder="Verified" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Verified</SelectItem>
                <SelectItem value="true">Verified</SelectItem>
                <SelectItem value="false">Not Verified</SelectItem>
              </SelectContent>
            </Select>
            <Select value={fullTankFilter} onValueChange={setFullTankFilter}>
              <SelectTrigger className="flex-1 h-8 text-xs">
                <SelectValue placeholder="Full Tank" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All FullTank</SelectItem>
                <SelectItem value="true">Yes</SelectItem>
                <SelectItem value="false">No</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Mobile: Second row - Search and Date */}
          <div className="flex gap-2 sm:hidden">
            <div className="relative flex-1">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input 
                placeholder="Search..." 
                className="pl-7 h-8 text-xs" 
                value={searchTerm} 
                onChange={e => setSearchTerm(e.target.value)} 
              />
            </div>
            <div className="shrink-0">
              <DatePickerWithRange
                date={dateRange}
                setDate={setDateRange}
                className="h-8 text-xs"
                placeholderText="Date"
              />
            </div>
          </div>

          {/* Desktop: All in one row */}
          <div className="hidden sm:flex flex-nowrap gap-2 w-full">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input 
                placeholder="Search..." 
                className="pl-7 h-8 text-xs" 
                value={searchTerm} 
                onChange={e => setSearchTerm(e.target.value)} 
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[100px] h-8 text-xs shrink-0">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Status</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Processed">Processed</SelectItem>
                <SelectItem value="Error">Error</SelectItem>
              </SelectContent>
            </Select>
            <Select value={verifiedFilter} onValueChange={setVerifiedFilter}>
              <SelectTrigger className="w-[100px] h-8 text-xs shrink-0">
                <SelectValue placeholder="Verified" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">Verified Status</SelectItem>
                <SelectItem value="true">Verified</SelectItem>
                <SelectItem value="false">Not Verified</SelectItem>
              </SelectContent>
            </Select>
            <Select value={fullTankFilter} onValueChange={setFullTankFilter}>
              <SelectTrigger className="w-[100px] h-8 text-xs shrink-0">
                <SelectValue placeholder="Full Tank" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">FullTank Status</SelectItem>
                <SelectItem value="true">Yes</SelectItem>
                <SelectItem value="false">No</SelectItem>
              </SelectContent>
            </Select>
            <div className="shrink-0">
              <DatePickerWithRange
                date={dateRange}
                setDate={setDateRange}
                className="h-8 text-xs"
                placeholderText="Date"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Data Display */}
      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
      ) : sortedDates.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              No processed fuel entries found for the selected date range.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {sortedDates.map(date => {
            const entries = groupedData[date];
            return (
              <Card key={date}>
                <CardHeader className="bg-muted/50 py-3 px-4">
                  <CardTitle className="text-base sm:text-xl">
                    {format(new Date(date), 'dd MMM yyyy')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-3 sm:pt-6 px-3 sm:px-6">
                  <div className="space-y-4">
                    {entries.map(entry => {
                      const isExpanded = expandedEntries.has(entry.entry_id);
                      return (
                        <div key={entry.entry_id} className="border rounded-lg overflow-hidden">
                          {/* Fuel Entry Info - Always Visible */}
                          <Collapsible open={isExpanded} onOpenChange={() => toggleEntry(entry.entry_id)}>
                            <CollapsibleTrigger className="w-full">
                              <div className="p-2.5 sm:p-3 bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-100/50 dark:hover:bg-blue-950/30 transition-colors">
                                {/* Mobile View - Compact & Improved */}
                                <div className="flex flex-col sm:hidden gap-2.5">
                                  {/* Top Row: Vehicle, Time (center) & Trips */}
                                  <div className="flex items-center justify-between">
                                    <div className="font-semibold text-sm">{entry.vehicle_number}</div>
                                    <div className="font-semibold text-sm">
                                      {format(new Date(entry.entry_datetime), 'HH:mm')}
                                    </div>
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
                                      {entry.trips.length} Trips
                                    </Badge>
                                  </div>
                                  
                                  {/* Middle Row: Liters, Price, Status, Full Tank */}
                                  <div className="grid grid-cols-4 gap-2">
                                    <div>
                                      <div className="text-[10px] text-muted-foreground">Liters</div>
                                      <div className="text-sm font-semibold">{entry.liters_filled} L</div>
                                    </div>
                                    <div>
                                      <div className="text-[10px] text-muted-foreground">Price</div>
                                      <div className="text-sm font-semibold">₹{entry.price_per_litre}</div>
                                    </div>
                                    <div>
                                      <div className="text-[10px] text-muted-foreground">Status</div>
                                      <div className="text-sm font-semibold">
                                        <Badge variant={getFuelStatusBadgeVariant(entry.status)} className="text-[10px] px-1.5 py-0 h-4">
                                          {entry.status}
                                        </Badge>
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-[10px] text-muted-foreground">Full Tank</div>
                                      <div className="text-sm font-semibold">
                                        <Badge variant={entry.is_full_tank ? 'default' : 'outline'} className="text-[10px] px-1.5 py-0 h-4">
                                          {entry.is_full_tank ? 'Yes' : 'No'}
                                        </Badge>
                                      </div>
                                    </div>
                                  </div>
                                  
                                  {/* Bottom Row: Verified & Expand */}
                                  <div className="flex items-center gap-2">
                                    <div onClick={(e) => e.stopPropagation()} className="flex-1">
                                      <Select
                                        value={entry.verified ? 'true' : 'false'}
                                        onValueChange={(value) => handleVerifiedChange(entry.entry_id, value === 'true')}
                                        disabled={!verifiedColumnExists}
                                      >
                                        <SelectTrigger 
                                          className={`h-7 w-full text-xs border ${
                                            entry.verified 
                                              ? 'bg-blue-100 border-blue-500 hover:bg-blue-200 dark:bg-blue-900 dark:border-blue-700' 
                                              : 'bg-red-100 border-red-500 hover:bg-red-200 dark:bg-red-900 dark:border-red-700'
                                          }`} 
                                          disabled={!verifiedColumnExists}
                                        >
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="true">Verified</SelectItem>
                                          <SelectItem value="false">Not Verified</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div onClick={(e) => e.stopPropagation()} className="w-full flex-1">
                                      <Input
                                        value={remarksInputs[entry.entry_id] !== undefined ? remarksInputs[entry.entry_id] : (entry.remarks || '')}
                                        onChange={(e) => {
                                          setRemarksInputs(prev => ({
                                            ...prev,
                                            [entry.entry_id]: e.target.value
                                          }));
                                        }}
                                        onBlur={(e) => {
                                          const value = e.target.value;
                                          handleRemarksChange(entry.entry_id, value);
                                          setRemarksInputs(prev => {
                                            const newState = { ...prev };
                                            delete newState[entry.entry_id];
                                            return newState;
                                          });
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.currentTarget.blur();
                                          }
                                        }}
                                        placeholder="Remarks..."
                                        className="h-7 text-xs px-2 py-1"
                                      />
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 shrink-0"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleEntry(entry.entry_id);
                                      }}
                                    >
                                      {isExpanded ? (
                                        <ChevronDown className="h-4 w-4 text-muted-foreground font-bold" />
                                      ) : (
                                        <ChevronRight className="h-4 w-4 text-muted-foreground font-bold" />
                                      )}
                                    </Button>
                                  </div>
                                </div>
                                
                                {/* Desktop View - Grid */}
                                <div className="hidden sm:grid sm:grid-cols-10 gap-3">
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Liters</div>
                                  <div className="text-base font-semibold truncate">{entry.liters_filled} L</div>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Price</div>
                                  <div className="text-base font-semibold truncate">₹{entry.price_per_litre}</div>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Vehicle Number</div>
                                  <div className="text-base font-semibold truncate">{entry.vehicle_number}</div>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Time</div>
                                  <div className="text-base font-semibold truncate">
                                    {format(new Date(entry.entry_datetime), 'HH:mm')}
                                  </div>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Status</div>
                                  <Badge variant={getFuelStatusBadgeVariant(entry.status)} className="text-xs">
                                    {entry.status}
                                  </Badge>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Full Tank</div>
                                  <Badge variant={entry.is_full_tank ? 'default' : 'outline'} className="text-xs">
                                    {entry.is_full_tank ? 'Yes' : 'No'}
                                  </Badge>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Verified</div>
                                  <div onClick={(e) => e.stopPropagation()} className="inline-block">
                                    <Select
                                      value={entry.verified ? 'true' : 'false'}
                                      onValueChange={(value) => handleVerifiedChange(entry.entry_id, value === 'true')}
                                      disabled={!verifiedColumnExists}
                                    >
                                      <SelectTrigger 
                                        className={`h-5 w-auto min-w-[60px] text-xs px-2 py-0 border ${
                                          entry.verified 
                                            ? 'bg-blue-100 border-blue-500 hover:bg-blue-200 dark:bg-blue-900 dark:border-blue-700' 
                                            : 'bg-red-100 border-red-500 hover:bg-red-200 dark:bg-red-900 dark:border-red-700'
                                        }`} 
                                        disabled={!verifiedColumnExists}
                                      >
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="true">True</SelectItem>
                                        <SelectItem value="false">False</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Associated Trips</div>
                                  <div className="text-base font-semibold">{entry.trips.length}</div>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs text-muted-foreground">Remarks</div>
                                  <div onClick={(e) => e.stopPropagation()} className="inline-block w-full">
                                    <Input
                                      value={remarksInputs[entry.entry_id] !== undefined ? remarksInputs[entry.entry_id] : (entry.remarks || '')}
                                      onChange={(e) => {
                                        setRemarksInputs(prev => ({
                                          ...prev,
                                          [entry.entry_id]: e.target.value
                                        }));
                                      }}
                                      onBlur={(e) => {
                                        const value = e.target.value;
                                        handleRemarksChange(entry.entry_id, value);
                                        setRemarksInputs(prev => {
                                          const newState = { ...prev };
                                          delete newState[entry.entry_id];
                                          return newState;
                                        });
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.currentTarget.blur();
                                        }
                                      }}
                                      placeholder="Add remarks..."
                                      className="h-7 text-xs px-2 py-1 w-full min-w-[100px]"
                                    />
                                  </div>
                                </div>
                                <div className="flex items-center justify-end">
                                  {isExpanded ? (
                                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                  )}
                                  </div>
                                </div>
                              </div>
                            </CollapsibleTrigger>

                            {/* Associated Trips - Expandable */}
                            <CollapsibleContent>
                              <div className="p-4 border-t bg-muted/30">
                                {entry.trips.length > 0 ? (
                                  <div className="space-y-2">
                                    {/* <div className="text-sm font-medium text-muted-foreground mb-3">
                                      Associated Trips ({entry.trips.length})
                                    </div> */}
                                    <div className="overflow-x-auto">
                                      <Table>
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead>Service</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Vehicle Number</TableHead>
                                            <TableHead>Mileage</TableHead>
                                            <TableHead>Trip Status</TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {entry.trips.map(trip => (
                                            <TableRow key={trip.trip_id}>
                                              <TableCell className="font-medium">
                                                {formatServiceDisplay(trip.service_id, trip.service_name)}
                                              </TableCell>
                                              <TableCell>
                                                {format(new Date(trip.departure_datetime), 'dd MMM yyyy HH:mm')}
                                              </TableCell>
                                              <TableCell>{trip.vehicle_number}</TableCell>
                                              <TableCell>
                                                {trip.calculated_mileage !== null
                                                  ? `${trip.calculated_mileage.toFixed(2)} km`
                                                  : 'N/A'}
                                              </TableCell>
                                              <TableCell>
                                                <Badge variant="outline">
                                                  {trip.trip_status.replace('_', ' ')}
                                                </Badge>
                                              </TableCell>
                                            </TableRow>
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-sm text-muted-foreground italic p-4 bg-muted/50 rounded-lg text-center">
                                    No trips associated with this fuel entry
                                  </div>
                                )}
                              </div>
                            </CollapsibleContent>
                          </Collapsible>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FuelProcessedEntriesPage;

