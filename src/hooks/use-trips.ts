import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { DateRange } from 'react-day-picker';

export interface UseTripsOptions {
  filters?: {
    vehicleNumber?: string;
    driverId?: string;
    serviceId?: string;
    [key: string]: any;
  };
  pageSize?: number;
  search?: string;
  dateRange?: DateRange;
}

export function useTrips({ filters = {}, pageSize, search: initialSearch = '', dateRange }: UseTripsOptions) {
  const [trips, setTrips] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<null | string>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState(initialSearch);
  const [appliedDateRange, setAppliedDateRange] = useState(dateRange);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function fetchTrips() {
      setIsLoading(true);
      setError(null);
      try {
        // Use direct query to get trips with staff assignments (respects RLS)

        // Increase limit when date filtering is applied to ensure we get all trips for the date range
        const baseLimit = pageSize || 50;
        const limit = (appliedDateRange?.from || appliedDateRange?.to) ? Math.max(baseLimit, 1000) : baseLimit;
        const offset = pageSize ? (page - 1) * pageSize : 0;

        let data: any[] = [];

        // Skip RPC function to ensure RLS policies are respected
        // RPC functions may bypass RLS, so we use direct query instead
        console.log('Using direct query to respect RLS policies');
        
        // Use direct query to ensure RLS policies are respected
        const query = supabase
            .from('trips')
            .select(`
              *,
              service:services(service_name, service_id),
              trip_staff_assignments(
                staff_id,
                staff_type,
                slot_number
              )
            `)
            .order('departure_datetime', { ascending: false })
            .limit(limit);

          // Apply filters
          if (filters.vehicleNumber) query.eq('vehicle_number', filters.vehicleNumber);
          if (filters.serviceId) query.eq('service_id', filters.serviceId);
          if (appliedDateRange?.from) query.gte('departure_datetime', appliedDateRange.from.toISOString());
          if (appliedDateRange?.to) {
            const toDate = new Date(appliedDateRange.to);
            toDate.setHours(23, 59, 59, 999);
            query.lte('departure_datetime', toDate.toISOString());
          }

        const { data: directData, error: directError } = await query;
        if (directError) throw directError;
        data = directData || [];

        // Fetch staff information separately to get proper names
        const staffIds = new Set<string>();
        data.forEach((trip: any) => {
          trip.trip_staff_assignments?.forEach((tsa: any) => {
            if (tsa.staff_id) staffIds.add(tsa.staff_id);
          });
        });

        // Fetch drivers and helpers information
        const [driversRes, helpersRes] = await Promise.all([
          staffIds.size > 0 ? supabase
            .from('drivers')
            .select('driver_id, full_name')
            .in('driver_id', Array.from(staffIds))
            .then(res => res.data || [])
            : Promise.resolve([]),
          staffIds.size > 0 ? supabase
            .from('helpers')
            .select('helper_id, full_name')
            .in('helper_id', Array.from(staffIds))
            .then(res => res.data || [])
            : Promise.resolve([])
        ]);

        // Create lookup maps
        const driversMap = new Map(driversRes.map((d: any) => [d.driver_id, d] as [string, any]));
        const helpersMap = new Map(helpersRes.map((h: any) => [h.helper_id, h] as [string, any]));

        // Apply client-side filtering for features not yet in RPC (fallback)
        if (appliedDateRange?.from || appliedDateRange?.to) {
          data = data.filter((trip: any) => {
            if (!trip.departure_datetime) return false;
            const tripDate = new Date(trip.departure_datetime);
            if (appliedDateRange?.from && tripDate < appliedDateRange.from) return false;
            if (appliedDateRange?.to) {
              const to = new Date(appliedDateRange.to);
              to.setHours(23, 59, 59, 999);
              if (tripDate > to) return false;
            }
            return true;
          });
        }
        if (search) {
          data = data.filter((trip: any) =>
            trip.trip_id?.toLowerCase().includes(search.toLowerCase()) ||
            trip.service?.service_name?.toLowerCase().includes(search.toLowerCase())
          );
        }

        // Transform the data to match the expected format
        data = data.map((trip: any) => ({
          ...trip,
          service: { service_name: trip.service?.service_name },
          trip_drivers: trip.trip_staff_assignments?.filter((tsa: any) => tsa.staff_type === 'Driver').map((tsa: any) => ({
            slot_number: tsa.slot_number,
            driver_id: tsa.staff_id,
            driver: driversMap.get(tsa.staff_id) || { driver_id: tsa.staff_id, full_name: `Driver ${tsa.staff_id}` }
          })) || [],
          trip_staff_assignments: trip.trip_staff_assignments?.map((tsa: any) => ({
            ...tsa,
            staff_info: tsa.staff_type === 'Driver' 
              ? driversMap.get(tsa.staff_id) 
              : helpersMap.get(tsa.staff_id)
          })) || []
        }));

        const count = data.length; // For now, use length as count
        if (isMounted) {
          setTrips(data || []);
          setTotal(count || 0);
        }
      } catch (err: any) {
        if (isMounted) setError(err.message || 'Failed to fetch trips');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    fetchTrips();
    return () => { isMounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.vehicleNumber, filters.driverId, filters.serviceId, page, pageSize, search, appliedDateRange?.from, appliedDateRange?.to, refreshTrigger]);

  const refresh = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  return {
    trips,
    isLoading,
    error,
    total,
    page,
    setPage,
    search,
    setSearch,
    dateRange: appliedDateRange,
    setDateRange: setAppliedDateRange,
    filters,
    refresh,
  };
}