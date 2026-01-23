import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RefreshCw, Eye, ChevronDown, ChevronRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';

type FuelSavingsData = {
  service_pair: string;
  service_ids: string[];
  total_trips: number;
  total_mg_fuel_cost: number;
  total_actual_fuel_cost: number;
  fuel_savings: number;
  total_mg_fuel_consumption: number;
  total_actual_fuel_consumption: number;
  consumption_difference: number;
  // Average consumption for display (calculated from AVERAGE row)
  avg_mg_fuel_consumption: number;
  avg_actual_fuel_consumption: number;
  avg_consumption_difference: number;
};

type TripAllocationRow = {
  service_pair: string;
  trip_date: string;
  trip_id: string | null;
  service_id: string | null;
  liters_filled: string | number | null;
  price_per_litre: string | number | null;
  total_cost_for_trip: string | number | null;
  mg_cost_for_trip: string | number | null;
  mg_fuel_consumption_round_trip: string | number | null;
  vehicle_number?: string;
  fuel_entry_id?: string;
  fuel_entry_datetime?: string;
  is_service_pair_trip?: boolean;
  departure_datetime?: string;
};

import { useSearchParams } from 'react-router-dom';

export default function MGFuelSavingsPage() {
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<FuelSavingsData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    searchParams.get('month') || format(new Date(), 'yyyy-MM')
  );
  const [allAllocations, setAllAllocations] = useState<TripAllocationRow[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedPair, setSelectedPair] = useState<FuelSavingsData | null>(null);
  const [pairTripRows, setPairTripRows] = useState<TripAllocationRow[]>([]);
  const [serviceNameMap, setServiceNameMap] = useState<Map<string, string>>(new Map());
  const [serviceDistanceMap, setServiceDistanceMap] = useState<Map<string, number>>(new Map());
  const [loadingBreakdown, setLoadingBreakdown] = useState(false);

  // Calculation breakdown dialog states
  const [calcDialogOpen, setCalcDialogOpen] = useState(false);
  const [selectedCalcPair, setSelectedCalcPair] = useState<FuelSavingsData | null>(null);
  const [calcBreakdownData, setCalcBreakdownData] = useState<any[]>([]);
  const [loadingCalcBreakdown, setLoadingCalcBreakdown] = useState(false);
  const [expandedTripIndices, setExpandedTripIndices] = useState<Set<number>>(new Set());

  const { toast } = useToast();
  const { user } = useAuth();

  // Route category ordering (same as ServiceIdFuelAvgPage)
  const routeCategoryPriority = ['tirupathi', 'blr', 'pune', 'guntur', 'eluru', 'bhim', 'vija'] as const;

  // Route detection functions (same as ServiceIdFuelAvgPage)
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

  const getCategoryForPairKey = (pairKey: string): string => {
    const ids = pairKey.split('-');
    for (const id of ids) {
      const name = serviceNameMap.get(id);
      const cat = detectRouteFromName(name);
      if (cat !== 'zzz') return cat;
    }
    return 'zzz';
  };

  // Load service names on mount
  useEffect(() => {
    const loadServiceNames = async () => {
      try {
        const { data: services, error } = await supabase
          .from('services')
          .select('service_id, service_name, scheduled_distance_gps, scheduled_distance_odometer');

        if (error) throw error;

        const nameMap = new Map<string, string>();
        const distanceMap = new Map<string, number>();
        (services || []).forEach(s => {
          nameMap.set(String(s.service_id), s.service_name);
          // Use scheduled_distance_gps if available, otherwise scheduled_distance_odometer
          const distance = s.scheduled_distance_gps || s.scheduled_distance_odometer || 0;
          distanceMap.set(String(s.service_id), distance);
        });
        setServiceNameMap(nameMap);
        setServiceDistanceMap(distanceMap);
      } catch (error: any) {
        console.error('Error loading service names:', error);
      }
    };
    loadServiceNames();
  }, []);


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

      console.log('[PageView] Logging visit for Parking Incharge:', opsProfile.id, 'on page: MGFuelSavingsPage');

      const pageView: any = {
        user_name: opsProfile.id,
        page_name: 'MGFuelSavingsPage',
        viewed_at: new Date().toISOString(),
      };

      const { error: logError } = await ((supabase as any).from('page_views').insert(pageView));
      if (logError) {
        console.error('[PageView] Failed to log:', logError.message);
      } else {
        console.log('[PageView] Successfully logged MGFuelSavingsPage view.');
      }
    };
    logPageView();
  }, [user]);

  const loadFuelSavingsData = useCallback(async () => {
    try {
      setLoading(true);

      // Parse selected month to get start and end dates
      const [year, month] = selectedMonth.split('-').map(Number);
      const startDate = startOfMonth(new Date(year, month - 1));
      const endDate = endOfMonth(new Date(year, month - 1));

      const startDateStr = format(startDate, 'yyyy-MM-dd');
      const endDateStr = format(endDate, 'yyyy-MM-dd');

      // 1. Fetch Services to map IDs to Pairs
      const { data: services, error: servicesError } = await supabase
        .from('services')
        .select('service_id, service_name, pair_service_id');

      if (servicesError) throw servicesError;

      // 2. Fetch Trips for the month with linked_mg_data and processing_fuel_entry_id
      // Only trips with BOTH will be counted
      const { data: trips, error: tripsError } = await (supabase.from('trips') as any)
        .select('trip_id, service_id, departure_datetime, linked_mg_data, processing_fuel_entry_id, calculated_mileage')
        .gte('departure_datetime', `${startDateStr} 00:00:00`)
        .lte('departure_datetime', `${endDateStr} 23:59:59`)
        .not('processing_fuel_entry_id', 'is', null)
        .not('linked_mg_data', 'is', null);

      if (tripsError) throw tripsError;

      // 3. Fetch MG Version data
      const mgUuids = (trips || []).map((t: any) => t.linked_mg_data).filter(Boolean);
      const mgVersionMap = new Map<string, any>();

      if (mgUuids.length > 0) {
        // @ts-ignore - service_mg_versions table exists but not in TypeScript types
        const { data: mgVersions, error: mgError } = await (supabase as any)
          .from('service_mg_versions')
          .select('id, fuel_cost, fuel_qty')
          .in('id', mgUuids);

        if (mgError) {
          console.error('Error fetching MG versions:', mgError);
        } else {
          (mgVersions || []).forEach((mg: any) => {
            mgVersionMap.set(mg.id, mg);
          });
        }
      }

      // Create Pair Map to accumulate metrics
      const pairMap = new Map<string, {
        pairKey: string;
        primaryServiceId: string;
        totalMgCost: number;
        roundTripCount: number;
        totalTripCount: number;  // Total trips from BOTH services
        totalActualCost: number;
        totalActualCons: number;
        totalMgCons: number;
      }>();

      // Initialize Pair Map
      (services || []).forEach(service => {
        const sId = String(service.service_id);
        const pId = service.pair_service_id ? String(service.pair_service_id) : undefined;

        // precise pairing logic: sorted IDs joined by hyphen
        // We only process if we have a pair, or treat single as pair? "processing in pairs" implies pairs.
        if (pId) {
          const pairIds = [sId, pId].sort();
          const pairKey = pairIds.join('-');

          // We only initialize once per pair
          if (!pairMap.has(pairKey)) {
            pairMap.set(pairKey, {
              pairKey,
              primaryServiceId: pairIds[0], // Use lower ID as primary for MG cost calculation
              totalMgCost: 0,
              roundTripCount: 0,
              totalTripCount: 0,  // Count ALL trips from both services
              totalActualCost: 0,
              totalActualCons: 0,
              totalMgCons: 0
            });
          }
        }
      });

      // Calculate MG Fuel Cost
      /*
        -------------------------------------------------------------------------
        CORE LOGIC 1: MG FUEL COST CALCULATION
        -------------------------------------------------------------------------
        Objective: Calculate the theoretical "MG Cost" based on predefined Service MG Versions.
        
        Logic:
        1. Identify the Service Pair for each trip (e.g., Trip 1458 <-> 1459).
        2. Filter: Only process trips that have BOTH `linked_mg_data` (MG Version) AND `processing_fuel_entry_id` (Fuel Entry).
        3. Avoid Double Counting: We iterate through all trips, but only accumulate cost when processing the "Primary" Service ID of the pair.
        
        Calculation:
        - Retrieve `fuel_cost` from the `service_mg_versions` table using the `linked_mg_data` UUID.
        - Multiply by 2 (Assumption: Each MG entry represents a one-way trip, but we want Round Trip cost).
        - Add to Pair's Total MG Cost.
      */
      (trips || []).forEach((trip: any) => {
        const sId = String(trip.service_id);
        // Find which pair this service belongs to
        // (Inefficient O(N) lookup here, but safe for now. Optimally we'd have a service->pair map)
        const serviceObj = services.find(s => String(s.service_id) === sId);
        if (!serviceObj || !serviceObj.pair_service_id) return;

        const pairIds = [sId, String(serviceObj.pair_service_id)].sort();
        const pairKey = pairIds.join('-');
        const pairData = pairMap.get(pairKey);

        if (pairData) {
          // Only process trips that have BOTH linked_mg_data AND processing_fuel_entry_id
          if (trip.linked_mg_data && trip.processing_fuel_entry_id) {
            // Count ALL trips from both services in the pair
            pairData.totalTripCount += 1;

            // Calculate MG costs for EACH trip individually (One-Way)
            // This handles imbalanced pairs (e.g. 4 primary, 6 secondary) correctly.
            const mgUuid = trip.linked_mg_data;
            const mgData = mgUuid ? mgVersionMap.get(mgUuid) : null;

            const mgCostRaw = mgData?.fuel_cost;
            const mgCostOneWay = (mgCostRaw !== undefined && mgCostRaw !== null && !isNaN(Number(mgCostRaw)))
              ? Number(mgCostRaw)
              : 0;

            // MG Fuel Consumption calculation
            const fuelQtyRaw = mgData?.fuel_qty;
            const fuelQtyOneWay = (fuelQtyRaw !== undefined && fuelQtyRaw !== null && !isNaN(Number(fuelQtyRaw)))
              ? Number(fuelQtyRaw)
              : 0;

            // Add One-Way values (We sum up all trips, so Total will be correct)
            pairData.totalMgCost += mgCostOneWay;
            pairData.totalMgCons += fuelQtyOneWay;
            // pairData.roundTripCount is now derived from totalTripCount / 2
          }
        }
      });

      // 4. Calculate Actual Fuel Cost
      // Fetch all unique fuel entry IDs from trips
      const fuelEntryIds = Array.from(new Set(
        (trips || [])
          .map((t: any) => t.processing_fuel_entry_id)
          .filter(Boolean)
      )) as string[];

      // Fetch all fuel entries (full tank entries)
      const fuelEntriesMap = new Map<string, any>();
      const nonFullTankEntriesMap = new Map<string, any[]>(); // Map: fullTankEntryId -> array of non-full tank entries

      if (fuelEntryIds.length > 0) {
        // Fetch full tank entries
        const { data: fuelEntries, error: fuelError } = await (supabase
          .from('fuel_entries')
          .select('entry_id, liters_filled, price_per_litre, is_full_tank, vehicle_number')
          .in('entry_id', fuelEntryIds) as any);

        if (fuelError) {
          console.error('Error fetching fuel entries:', fuelError);
        } else {
          console.log(`[Actual Fuel Cost] Fetched ${(fuelEntries || []).length} full tank entries`);
          (fuelEntries || []).forEach((entry: any) => {
            fuelEntriesMap.set(entry.entry_id, entry);
          });
        }


        // Fetch non-full tank entries that are associated with these full tank entries
        // Non-full tank entries have processing_trip_cycle_end pointing to the full tank entry
        const { data: nonFullTankEntries, error: nonFullError } = await ((supabase
          .from('fuel_entries') as any)
          .select('entry_id, liters_filled, price_per_litre, is_full_tank, processing_trip_cycle_end')
          .in('processing_trip_cycle_end', fuelEntryIds)
          .eq('is_full_tank', false));

        if (nonFullError) {
          console.error('Error fetching non-full tank entries:', nonFullError);
          console.warn('[Actual Fuel Cost] processing_trip_cycle_end column may not exist. Continuing without non-full tank entries.');
        } else {
          console.log(`[Actual Fuel Cost] Fetched ${(nonFullTankEntries || []).length} non-full tank entries`);
          (nonFullTankEntries || []).forEach((entry: any) => {
            const fullTankId = entry.processing_trip_cycle_end;
            if (!nonFullTankEntriesMap.has(fullTankId)) {
              nonFullTankEntriesMap.set(fullTankId, []);
            }
            nonFullTankEntriesMap.get(fullTankId)!.push(entry);
          });
        }
      }

      // Calculate actual fuel cost for each trip
      let processedTripsCount = 0;
      let skippedTripsCount = 0;
      (trips || []).forEach((trip: any) => {
        const sId = String(trip.service_id);
        const serviceObj = services.find(s => String(s.service_id) === sId);
        if (!serviceObj || !serviceObj.pair_service_id) {
          skippedTripsCount++;
          return;
        }

        const pairIds = [sId, String(serviceObj.pair_service_id)].sort();
        const pairKey = pairIds.join('-');
        const pairData = pairMap.get(pairKey);

        if (pairData && trip.linked_mg_data && trip.processing_fuel_entry_id) {
          const fuelEntryId = trip.processing_fuel_entry_id;
          const fullTankEntry = fuelEntriesMap.get(fuelEntryId);

          if (!fullTankEntry) {
            console.warn(`[Actual Fuel Cost] No fuel entry found for trip ${trip.trip_id}, fuel_entry_id: ${fuelEntryId}`);
            skippedTripsCount++;
            return;
          }

          // Get distance for this service
          const distance = serviceDistanceMap.get(sId) || 0;
          if (distance === 0) {
            console.warn(`[Actual Fuel Cost] No distance found for service ${sId}`);
            skippedTripsCount++;
            return;
          }

          // Get associated non-full tank entries
          const nonFullEntries = nonFullTankEntriesMap.get(fuelEntryId) || [];

          // Calculate total litres (full tank + non-full tank)
          const fullTankLitres = Number(fullTankEntry.liters_filled) || 0;
          const nonFullTankLitres = nonFullEntries.reduce((sum, entry) =>
            sum + (Number(entry.liters_filled) || 0), 0);
          const totalLitres = fullTankLitres + nonFullTankLitres;

          if (totalLitres === 0) {
            console.warn(`[Actual Fuel Cost] Total litres is 0 for trip ${trip.trip_id}`);
            skippedTripsCount++;
            return;
          }

          /*
            -------------------------------------------------------------------------
            CORE LOGIC 2: ACTUAL FUEL COST (FINANCIAL)
            -------------------------------------------------------------------------
            Objective: Calculate the actual money spent on fuel for this trip.
            
            Source: `fuel_entries` table (Full Tank + Associated Non-Full Tank entries).
            
            Logic:
            1. Fetch the "Full Tank" entry linked to this trip (`processing_fuel_entry_id`).
            2. Fetch any "Non-Full Tank" entries linked to that Full Tank entry (`processing_trip_cycle_end`).
            3. Sum the TOTAL LITRES filled across all these entries.
            4. Calculate Weighted Average Price:
               (Cost of Full Tank + Cost of Non-Full Tanks) / Total Litres
            5. Calculate Mileage:
               - Always use DB calculated_mileage from trips table (more accurate, especially with non-full tank entries)
            
            Formula:
            Mileage = calculated_mileage from DB (trips table)
            Fuel Consumed = Distance / Mileage
            Actual Cost = Fuel Consumed × Weighted Avg Price
          */

          // Calculate weighted average price per litre
          const fullTankCost = fullTankLitres * (Number(fullTankEntry.price_per_litre) || 0);
          const nonFullTankCost = nonFullEntries.reduce((sum, entry) =>
            sum + ((Number(entry.liters_filled) || 0) * (Number(entry.price_per_litre) || 0)), 0);
          const totalCost = fullTankCost + nonFullTankCost;
          const weightedAvgPrice = totalLitres > 0 ? totalCost / totalLitres : 0;

          // Always use DB calculated_mileage instead of calculating
          // This avoids incorrect mileage when non-full tank entries exist
          const tripMileage = Number(trip.calculated_mileage) || 0;
          const effectiveMileage = tripMileage > 0 ? tripMileage : 0;

          // Calculate fuel consumed for cost
          const fuelConsumedForCost = effectiveMileage > 0 ? distance / effectiveMileage : 0;

          // Calculate actual cost
          const actualCost = fuelConsumedForCost * weightedAvgPrice;

          /*
            -------------------------------------------------------------------------
            CORE LOGIC 3: ACTUAL FUEL CONSUMPTION AVG (EFFICIENCY METRIC)
            -------------------------------------------------------------------------
            Objective: Calculate a performance metric based on vehicle efficiency.
            
            Logic:
            - Always use DB calculated_mileage from trips table
            - Fuel Consumed = Distance / Mileage
          */

          // For Avg Consumption Metric: use same mileage calculation as cost
          const mileageForMetric = effectiveMileage;
          const fuelConsumedForMetric = mileageForMetric > 0 ? distance / mileageForMetric : 0;

          if (processedTripsCount < 3) {
            console.log(`[Actual Fuel Cost] Trip ${trip.trip_id} (Service ${sId}):`, {
              distance,
              totalLitres,
              tripMileage: tripMileage.toFixed(2),
              weightedAvgPrice: weightedAvgPrice.toFixed(2),
              actualCost: actualCost.toFixed(2),
              fuelConsumedForMetric: fuelConsumedForMetric.toFixed(2)
            });
          }

          // Add to pair data
          pairData.totalActualCost += actualCost;
          pairData.totalActualCons += fuelConsumedForMetric; // Use the metric-specific consumption logic
          processedTripsCount++;
        }
      });

      console.log(`[Actual Fuel Cost] Summary: Processed ${processedTripsCount} trips, Skipped ${skippedTripsCount} trips`);

      const summaries: FuelSavingsData[] = [];
      const allRows: TripAllocationRow[] = [];

      pairMap.forEach((data) => {
        // Calculate averages
        // Use totalTripCount / 2 as the unified round trip count
        const unifiedRoundTripCount = data.totalTripCount > 0 ? data.totalTripCount / 2 : 0;

        const avgMgFuelConsumption = unifiedRoundTripCount > 0
          ? data.totalMgCons / unifiedRoundTripCount
          : 0;

        const avgActualFuelConsumption = unifiedRoundTripCount > 0
          ? data.totalActualCons / unifiedRoundTripCount
          : 0;

        const avgConsumptionDifference = avgMgFuelConsumption - avgActualFuelConsumption;
        const fuelSavings = data.totalMgCost - data.totalActualCost;
        const consumptionDifference = data.totalMgCons - data.totalActualCons;

        if (data.totalTripCount > 0) {
          summaries.push({
            service_pair: data.pairKey,
            service_ids: [data.primaryServiceId],
            total_trips: data.totalTripCount,  // Use actual total from both services
            total_mg_fuel_cost: data.totalMgCost,
            total_actual_fuel_cost: data.totalActualCost,
            fuel_savings: fuelSavings,
            total_mg_fuel_consumption: data.totalMgCons,
            total_actual_fuel_consumption: data.totalActualCons,
            consumption_difference: consumptionDifference,
            avg_mg_fuel_consumption: avgMgFuelConsumption,
            avg_actual_fuel_consumption: avgActualFuelConsumption,
            avg_consumption_difference: avgConsumptionDifference,
          });
        }
      });

      setData(summaries);
      setAllAllocations(allRows);

    } catch (error: any) {
      console.error('Error loading fuel savings data:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to load fuel savings data. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, serviceDistanceMap, toast]);

  // Load data when month changes or on mount
  useEffect(() => {
    if (selectedMonth) {
      loadFuelSavingsData();
    }
  }, [selectedMonth, loadFuelSavingsData]);

  // Generate month options (last 12 months)
  const monthOptions = Array.from({ length: 12 }, (_, i) => {
    const date = subMonths(new Date(), i);
    return {
      value: format(date, 'yyyy-MM'),
      label: format(date, 'MMMM yyyy')
    };
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  // Calculate total fuel savings for the month
  const totalFuelSavings = data.reduce((sum, row) => sum + row.fuel_savings, 0);

  const openBreakdownDialog = async (row: FuelSavingsData) => {
    setSelectedPair(row);
    setDialogOpen(true);
    setLoadingBreakdown(true);

    try {
      // 1. Identify fuel entries used by this pair in the current month
      const pairRowsInMonth = allAllocations.filter(r => r.service_pair === row.service_pair);
      const fuelEntryIds = Array.from(new Set(pairRowsInMonth.map(r => r.fuel_entry_id).filter(Boolean))) as string[];

      if (fuelEntryIds.length === 0) {
        setPairTripRows([]);
        setLoadingBreakdown(false);
        return;
      }

      // 2. Fetch ALL trips associated with these fuel entries (including other service IDs)
      const { data: allRelatedTrips, error } = await supabase
        .from('trips')
        .select('trip_id, service_id, departure_datetime, calculated_mileage, processing_fuel_entry_id')
        .in('processing_fuel_entry_id', fuelEntryIds);

      if (error) throw error;

      // 3. Process these trips
      // We need fuel entry details (price, liters) which we can get from our existing pairRowsInMonth
      // (since we know these fuel entries are present there)
      const fuelEntryDetailsMap = new Map<string, { price: number, liters: number, date: string, vehicle: string }>();
      pairRowsInMonth.forEach(r => {
        if (r.fuel_entry_id && r.price_per_litre) {
          fuelEntryDetailsMap.set(r.fuel_entry_id, {
            price: Number(r.price_per_litre),
            liters: Number(r.liters_filled),
            date: r.fuel_entry_datetime || '',
            vehicle: r.vehicle_number || ''
          });
        }
      });

      const processedRows: TripAllocationRow[] = (allRelatedTrips || []).map((trip: any) => {
        const entryDetails = fuelEntryDetailsMap.get(trip.processing_fuel_entry_id);
        const price = entryDetails?.price || 0;

        // Get distance from service map
        const distance = serviceDistanceMap.get(String(trip.service_id)) || 0;
        const mileage = Number(trip.calculated_mileage) || 0;

        let actualCost = 0;
        if (mileage > 0 && distance > 0) {
          const actualCons = distance / mileage;
          actualCost = actualCons * price;
        }

        const isServicePairTrip = row.service_ids.includes(String(trip.service_id));

        return {
          service_pair: row.service_pair, // Keep the context of the opened dialog
          trip_date: trip.departure_datetime ? format(new Date(trip.departure_datetime), 'dd MMM yyyy') : 'N/A',
          trip_id: trip.trip_id,
          service_id: trip.service_id,
          liters_filled: entryDetails?.liters,
          price_per_litre: price,
          total_cost_for_trip: actualCost,
          mg_cost_for_trip: null,
          mg_fuel_consumption_round_trip: null,
          vehicle_number: entryDetails?.vehicle,
          fuel_entry_id: trip.processing_fuel_entry_id,
          fuel_entry_datetime: entryDetails?.date,
          is_service_pair_trip: isServicePairTrip,
          departure_datetime: trip.departure_datetime
        };
      });

      setPairTripRows(processedRows);

    } catch (error) {
      console.error('Error loading breakdown:', error);
      toast({
        title: "Error",
        description: "Failed to load complete breakdown.",
        variant: "destructive"
      });
      // Fallback to just showing what we have in memory
      setPairTripRows(allAllocations.filter(r => r.service_pair === row.service_pair));
    } finally {
      setLoadingBreakdown(false);
    }
  };

  const openCalculationBreakdown = async (row: FuelSavingsData) => {
    setSelectedCalcPair(row);
    setCalcDialogOpen(true);
    setLoadingCalcBreakdown(true);
    setExpandedTripIndices(new Set()); // Reset expanded indices when opening dialog

    try {
      // Parse selected month to get start and end dates
      const [year, month] = selectedMonth.split('-').map(Number);
      const startDate = startOfMonth(new Date(year, month - 1));
      const endDate = endOfMonth(new Date(year, month - 1));
      const startDateStr = format(startDate, 'yyyy-MM-dd');
      const endDateStr = format(endDate, 'yyyy-MM-dd');

      // Get service IDs from the pair
      const serviceIds = row.service_pair.split('-');

      // Fetch trips for this service pair
      const { data: trips, error: tripsError } = await (supabase
        .from('trips') as any)
        .select('trip_id, service_id, departure_datetime, linked_mg_data, processing_fuel_entry_id, calculated_mileage, trip_status')
        .in('service_id', serviceIds)
        .gte('departure_datetime', `${startDateStr} 00:00:00`)
        .lte('departure_datetime', `${endDateStr} 23:59:59`)
        .not('processing_fuel_entry_id', 'is', null)
        .not('linked_mg_data', 'is', null);

      if (tripsError) throw tripsError;

      // Get all fuel entry IDs
      const fuelEntryIds = Array.from(new Set(
        (trips || []).map((t: any) => t.processing_fuel_entry_id).filter(Boolean)
      )) as string[];

      if (fuelEntryIds.length === 0) {
        setCalcBreakdownData([]);
        setLoadingCalcBreakdown(false);
        return;
      }

      // Fetch fuel entries
      const { data: fuelEntries, error: fuelError } = await (supabase
        .from('fuel_entries') as any)
        .select('entry_id, liters_filled, price_per_litre, is_full_tank, vehicle_number')
        .in('entry_id', fuelEntryIds);

      if (fuelError) throw fuelError;

      const fuelEntriesMap = new Map<string, any>();
      (fuelEntries || []).forEach((entry: any) => {
        fuelEntriesMap.set(entry.entry_id, entry);
      });

      // Fetch non-full tank entries
      const { data: nonFullTankEntries, error: nonFullError } = await ((supabase
        .from('fuel_entries') as any)
        .select('entry_id, liters_filled, price_per_litre, is_full_tank, processing_trip_cycle_end')
        .in('processing_trip_cycle_end', fuelEntryIds)
        .eq('is_full_tank', false));

      if (nonFullError) throw nonFullError;

      const nonFullTankEntriesMap = new Map<string, any[]>();
      (nonFullTankEntries || []).forEach((entry: any) => {
        const fullTankId = entry.processing_trip_cycle_end;
        if (!nonFullTankEntriesMap.has(fullTankId)) {
          nonFullTankEntriesMap.set(fullTankId, []);
        }
        nonFullTankEntriesMap.get(fullTankId)!.push(entry);
      });

      // Calculate breakdown for each trip
      const breakdownData = (trips || []).map((trip: any) => {
        const fuelEntryId = trip.processing_fuel_entry_id;
        const fullTankEntry = fuelEntriesMap.get(fuelEntryId);
        const nonFullEntries = nonFullTankEntriesMap.get(fuelEntryId) || [];
        const distance = serviceDistanceMap.get(String(trip.service_id)) || 0;

        // Calculate total litres
        const fullTankLitres = Number(fullTankEntry?.liters_filled) || 0;
        const nonFullTankLitres = nonFullEntries.reduce((sum, entry) =>
          sum + (Number(entry.liters_filled) || 0), 0);
        const totalLitres = fullTankLitres + nonFullTankLitres;

        /* 
           CORRESPONDING LOGIC TO "CORE LOGIC 2" (Actual Cost)
           Calculating weighted average price across full tank + non-full tank entries.
        */
        // Calculate weighted average price
        const fullTankCost = fullTankLitres * (Number(fullTankEntry?.price_per_litre) || 0);
        const nonFullTankCost = nonFullEntries.reduce((sum, entry) =>
          sum + ((Number(entry.liters_filled) || 0) * (Number(entry.price_per_litre) || 0)), 0);
        const totalCost = fullTankCost + nonFullTankCost;
        const weightedAvgPrice = totalLitres > 0 ? totalCost / totalLitres : 0;

        // Always use DB calculated_mileage instead of calculating
        // This avoids incorrect mileage when non-full tank entries exist
        const tripMileage = Number(trip.calculated_mileage) || 0;
        const effectiveMileage = tripMileage > 0 ? tripMileage : 0;

        const fuelConsumedForCost = effectiveMileage > 0 ? distance / effectiveMileage : 0;

        // Calculate actual cost
        const actualCost = fuelConsumedForCost * weightedAvgPrice;

        // Calculate metric values - use same mileage as cost calculation
        const mileageForMetric = effectiveMileage;
        const fuelConsumedForMetric = mileageForMetric > 0 ? distance / mileageForMetric : 0;

        return {
          trip_id: trip.trip_id,
          service_id: trip.service_id,
          departure_datetime: trip.departure_datetime,
          trip_status: trip.trip_status,
          distance,
          fullTankEntry,
          nonFullEntries,
          fullTankLitres,
          nonFullTankLitres: nonFullTankLitres,
          totalLitres,
          mileage: effectiveMileage, // Effective Mileage used for Cost
          effectiveMileage,
          fuelConsumedForCost,
          fullTankCost,
          nonFullTankCost,
          totalCost,
          weightedAvgPrice,
          fuelConsumed: fuelConsumedForCost,
          fuelConsumedMetric: fuelConsumedForMetric,
          actualCost
        };
      });

      // Sort by departure_datetime (ascending)
      breakdownData.sort((a, b) => new Date(a.departure_datetime).getTime() - new Date(b.departure_datetime).getTime());

      setCalcBreakdownData(breakdownData);

    } catch (error) {
      console.error('Error loading calculation breakdown:', error);
      toast({
        title: "Error",
        description: "Failed to load calculation breakdown.",
        variant: "destructive"
      });
    } finally {
      setLoadingCalcBreakdown(false);
    }
  };

  const toggleTripExpansion = (index: number) => {
    setExpandedTripIndices(prev => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">
            Fuel Savings Report - {format(new Date(selectedMonth + '-01'), 'MMM yyyy')}
          </h1>
          {/* Small total savings display in the middle */}
          {!loading && data.length > 0 && (
            <div className="text-center">
              <p className="text-lg">
                <span className="text-gray-600">Total Savings = </span>
                <span
                  className="text-black"
                >
                  {formatCurrency(totalFuelSavings)}
                </span>
              </p>
            </div>
          )}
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
            <Button
              onClick={loadFuelSavingsData}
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

        {/* Data Table */}
        <Card>
          <CardContent>
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-12 w-full" />
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : data.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No data available for the selected month.
              </div>
            ) : (
              <div className="flex justify-center">
                <table className="border-collapse border border-gray-300 rounded-lg">
                  <thead>
                    <tr>
                      <th className="text-center px-4 py-2 font-semibold text-sm border-r border-gray-300 w-40">
                        Service Pair / Round Trips
                      </th>
                      <th className="text-center px-4 py-2 font-semibold text-sm border-r border-gray-300 w-40">
                        <div className="flex flex-col">
                          <span>MG Fuel Cost</span>
                          <span className="text-xs font-normal text-gray-600 mt-1">
                            MG Fuel Cons.(Avg)
                          </span>
                        </div>
                      </th>
                      <th className="text-center px-4 py-2 font-semibold text-sm border-r border-gray-300 w-40">
                        <div className="flex flex-col">
                          <span>Actual Fuel Cost</span>
                          <span className="text-xs font-normal text-gray-600 mt-1">
                            Actual Fuel Cons.(Avg)
                          </span>
                        </div>
                      </th>
                      <th className="text-center px-4 py-2 font-semibold text-sm w-40">
                        <div className="flex flex-col">
                          <span>Fuel Savings</span>
                          <span className="text-xs font-normal text-gray-600 mt-1">
                            Consumption Diff.(Avg)
                          </span>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data
                      .sort((a, b) => {
                        const catA = getCategoryForPairKey(a.service_pair);
                        const catB = getCategoryForPairKey(b.service_pair);
                        const idxA = routeCategoryPriority.indexOf(catA as any);
                        const idxB = routeCategoryPriority.indexOf(catB as any);

                        // First sort by route category
                        if (idxA !== idxB) {
                          return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
                        }

                        // If same route category, sort by minimum service ID in pair (to match ServiceIdFuelAvgPage order)
                        // This ensures 1458-1459 comes before 980-981, which comes before 708-709
                        const idsA = a.service_pair.split('-').map(Number);
                        const idsB = b.service_pair.split('-').map(Number);
                        const minIdA = Math.min(...idsA);
                        const minIdB = Math.min(...idsB);
                        return minIdB - minIdA; // Reverse order: higher IDs first (1458 > 980 > 708)
                      })
                      .map((row, index) => (
                        <React.Fragment key={row.service_pair}>
                          <tr className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <td className="px-4 py-3 text-center border-r border-gray-300">
                              <div className="flex flex-col gap-1 items-center justify-center">
                                {(() => {
                                  const cat = getCategoryForPairKey(row.service_pair);
                                  const routeName = routeCategoryFullName(cat);
                                  return routeName ? (
                                    <span className="text-xs text-gray-600">{routeName}</span>
                                  ) : null;
                                })()}
                                <span className="font-medium text-sm">{row.service_pair}</span>
                                <span className="text-xs text-gray-600 font-bold">{(row.total_trips / 2).toFixed(1)}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center text-sm border-r border-gray-300">
                              <div className="flex flex-col space-y-1">
                                <span className="text-black">
                                  {formatCurrency(row.total_mg_fuel_cost)}
                                </span>
                                <span className="text-xs text-black">
                                  {formatNumber(row.avg_mg_fuel_consumption)} L
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center text-sm border-r border-gray-300">
                              <div className="flex flex-col space-y-1">
                                <div className="flex items-center justify-center gap-1">
                                  <span
                                    className="text-black cursor-pointer hover:underline"
                                    onClick={() => openCalculationBreakdown(row)}
                                    title="View calculation breakdown"
                                  >
                                    {formatCurrency(row.total_actual_fuel_cost)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openCalculationBreakdown(row)}
                                    className="text-gray-400 hover:text-blue-600"
                                    title="View calculation breakdown"
                                  >
                                    <Eye className="h-3.5 w-3.5" strokeWidth={2.5} />
                                  </button>
                                </div>
                                <span className="text-xs text-black">
                                  {formatNumber(row.avg_actual_fuel_consumption)} L
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center text-sm">
                              <div className="flex flex-col space-y-1">
                                <span
                                  className={row.fuel_savings < 0 ? "text-red-600 font-bold" : "text-black"}
                                >
                                  {formatCurrency(row.fuel_savings)}
                                </span>
                                <span
                                  className={row.avg_consumption_difference < 0 ? "text-xs text-red-600 font-bold" : "text-xs text-black"}
                                >
                                  {formatNumber(row.avg_consumption_difference)} L
                                </span>
                              </div>
                            </td>
                          </tr>
                          {index < data.length - 1 && (
                            <tr>
                              <td colSpan={4} className="px-0 py-0">
                                <div className="border-b border-gray-300"></div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cost breakdown dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="fixed right-0 top-0 h-full w-full max-w-3xl translate-x-0 translate-y-0 !translate-x-0 !translate-y-0 rounded-l-lg rounded-r-none data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right left-auto flex flex-col overflow-y-auto">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle>
                Cost Breakdown: {selectedPair?.service_pair}
              </DialogTitle>
            </DialogHeader>

            {loadingBreakdown ? (
              <div className="py-12 flex justify-center">
                <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
              </div>
            ) : pairTripRows.length === 0 ? (
              <div className="py-6 text-center text-sm text-gray-500">
                No trips found for this service pair in the selected month.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {/* Group trips by fuel entry */}
                {(() => {
                  // Group by fuel entry ID
                  const groupedByEntry = new Map<string, typeof pairTripRows>();
                  pairTripRows.forEach(row => {
                    const key = (row as any).fuel_entry_id || `${row.trip_date}_${row.liters_filled}_${row.price_per_litre}`;
                    if (!groupedByEntry.has(key)) {
                      groupedByEntry.set(key, []);
                    }
                    groupedByEntry.get(key)!.push(row);
                  });

                  const entries = Array.from(groupedByEntry.entries())
                    .map(([key, trips]) => {
                      // Use fuel entry date if available, otherwise fall back to trip date
                      const fuelEntryDate = (trips[0] as any).fuel_entry_datetime
                        ? format(new Date((trips[0] as any).fuel_entry_datetime), 'dd MMM yyyy')
                        : trips[0].trip_date;

                      // Calculate total cost ONLY for trips belonging to this service pair
                      const pairTrips = trips.filter(t => t.is_service_pair_trip);
                      const pairCost = pairTrips.reduce((sum, t) => sum + (Number(t.total_cost_for_trip) || 0), 0);

                      return {
                        fuelEntryDate: fuelEntryDate,
                        litersFilled: trips[0].liters_filled,
                        pricePerLitre: trips[0].price_per_litre,
                        pairCost: pairCost,
                        trips: trips,
                        originalLiters: trips[0].liters_filled, // Keeping original for reference
                        originalPrice: trips[0].price_per_litre
                      };
                    })
                    .sort((a, b) => {
                      // Sort by fuel entry date (parse the formatted date string)
                      const dateA = new Date(a.fuelEntryDate).getTime();
                      const dateB = new Date(b.fuelEntryDate).getTime();
                      return dateB - dateA;
                    });

                  return (
                    <div className="space-y-4">
                      {entries.map((entry, entryIdx) => {
                        const vehicleNumber = (entry.trips[0] as any).vehicle_number || '-';
                        return (
                          <div key={entryIdx} className="border rounded-lg overflow-hidden">
                            <div className="bg-gray-50 px-3 py-2 border-b">
                              <div className="grid grid-cols-5 gap-2 text-sm">
                                <div>
                                  <span className="text-gray-600 text-xs">Fuel Entry:</span>
                                  <div className="font-medium">{entry.fuelEntryDate}</div>
                                </div>
                                <div>
                                  <span className="text-gray-600 text-xs">Vehicle:</span>
                                  <div className="font-medium">{vehicleNumber}</div>
                                </div>
                                <div>
                                  <span className="text-gray-600 text-xs">Original:</span>
                                  <div className="font-medium">{formatNumber(Number(entry.originalLiters))} L</div>
                                </div>
                                <div>
                                  <span className="text-gray-600 text-xs">Price/L:</span>
                                  <div className="font-medium">₹{formatNumber(Number(entry.originalPrice))}</div>
                                </div>
                                <div>
                                  <span className="text-gray-600 text-xs">Pair Cost:</span>
                                  <div className="text-black">{formatCurrency(entry.pairCost)}</div>
                                </div>
                              </div>
                            </div>
                            <div className="divide-y">
                              {entry.trips
                                .sort((a, b) => {
                                  // Sort: Service Pair trips first, then others
                                  if (a.is_service_pair_trip && !b.is_service_pair_trip) return -1;
                                  if (!a.is_service_pair_trip && b.is_service_pair_trip) return 1;
                                  // Then by date
                                  return new Date(b.trip_date).getTime() - new Date(a.trip_date).getTime();
                                })
                                .map((trip, tripIdx) => {
                                  const isPairTrip = trip.is_service_pair_trip;
                                  return (
                                    <div
                                      key={tripIdx}
                                      className={`pl-4 pr-3 py-2 text-sm grid grid-cols-5 gap-2 ${isPairTrip ? 'bg-blue-50' : 'bg-white opacity-75'}`}
                                    >
                                      <div>
                                        {/* Empty - aligns with Fuel Entry column */}
                                      </div>
                                      <div>
                                        {/* Service ID under Vehicle column */}
                                        <span className={`${isPairTrip ? 'text-blue-700 font-semibold' : 'text-gray-500'}`}>
                                          Service {trip.service_id}
                                        </span>
                                      </div>
                                      <div>
                                        {/* Date in middle */}
                                        <span className="text-gray-600">
                                          {(() => {
                                            const depDateTime = (trip as any).departure_datetime;
                                            if (depDateTime) {
                                              try {
                                                return format(new Date(depDateTime), 'dd MMM yyyy');
                                              } catch (e) {
                                                return trip.trip_date;
                                              }
                                            }
                                            return trip.trip_date;
                                          })()}
                                        </span>
                                      </div>
                                      <div>
                                        {/* Empty - aligns with Price/L column */}
                                      </div>
                                      <div className="text-right">
                                        {/* Cost under Original Cost column */}
                                        <span className="text-gray-600">Cost: </span>
                                        <span className={`${isPairTrip ? 'text-black' : 'text-gray-400'}`}>
                                          {formatCurrency(Number(trip.total_cost_for_trip) || 0)}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm pt-4 border-t">
                  <div className="space-x-4">
                    <span>
                      <span className="text-gray-600 mr-1">Monthly Actual Fuel Cost:</span>
                      <span className="text-black">
                        {formatCurrency(selectedPair?.total_actual_fuel_cost ?? 0)}
                      </span>
                    </span>
                    <span>
                      <span className="text-gray-600 mr-1">Monthly MG Fuel Cost:</span>
                      <span className="text-black">
                        {formatCurrency(selectedPair?.total_mg_fuel_cost ?? 0)}
                      </span>
                    </span>
                    <span>
                      <span className="text-gray-600 mr-1">Fuel Savings:</span>
                      <span className="font-semibold text-black">
                        {formatCurrency(selectedPair?.fuel_savings ?? 0)}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Calculation breakdown dialog */}
        <Dialog open={calcDialogOpen} onOpenChange={setCalcDialogOpen}>
          <DialogContent className="fixed right-0 top-0 h-full w-full max-w-4xl translate-x-0 translate-y-0 !translate-x-0 !translate-y-0 rounded-l-lg rounded-r-none data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right left-auto flex flex-col overflow-y-auto">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle>
                Calculation Breakdown: {selectedCalcPair?.service_pair}
              </DialogTitle>
            </DialogHeader>

            {loadingCalcBreakdown ? (
              <div className="py-12 flex justify-center">
                <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
              </div>
            ) : calcBreakdownData.length === 0 ? (
              <div className="py-6 text-center text-sm text-gray-500">
                No trips found for this service pair in the selected month.
              </div>
            ) : (
              <div className="mt-4 space-y-6">
                {calcBreakdownData.map((trip, idx) => {
                  const isExpanded = expandedTripIndices.has(idx);
                  const isBreakdownTrip = String((trip as any).trip_status || '').toLowerCase() === 'breakdown';
                  return (
                    <div key={idx} className="border rounded-lg bg-gray-50">
                      {/* Trip Header - Clickable */}
                      <div
                        className="p-4 border-b cursor-pointer hover:bg-gray-100 transition-colors"
                        onClick={() => toggleTripExpansion(idx)}
                      >
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown className="h-5 w-5 text-gray-600" />
                            ) : (
                              <ChevronRight className="h-5 w-5 text-gray-600" />
                            )}
                            <div>
                              <span className="font-semibold text-lg">Service {trip.service_id}</span>
                              <span className="text-sm text-gray-600 ml-3">
                                {format(new Date(trip.departure_datetime), 'dd MMM yyyy')}
                                {isBreakdownTrip && (
                                  <span className="ml-2 text-sm font-medium text-amber-700">
                                    (Breakdown trip)
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                          <div className="flex gap-4">
                            <div className="text-right">
                              <div className="text-sm text-gray-600">Total Litres</div>
                              <div className="font-semibold">{formatNumber(trip.totalLitres)} L</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm text-gray-600">Mileage</div>
                              <div className="font-semibold">
                                {formatNumber(trip.effectiveMileage)} km/L
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm text-gray-600">Actual Cost</div>
                              <div className="font-semibold">{formatCurrency(trip.actualCost)}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm text-gray-600">Actual Fuel</div>
                              <div className="font-semibold">{formatNumber(trip.fuelConsumed)} L</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Calculation Steps - Only show when expanded */}
                      {isExpanded && (
                        <div className="p-4 space-y-6">
                          {/* Step 1: Fuel Entries */}
                          <div className="mb-4">
                            <div className="font-semibold text-sm mb-2 text-blue-700">Step 1: Fuel Entries</div>
                            <div className="bg-white rounded p-3 space-y-2">
                              {/* Full Tank Entry */}
                              <div className="flex justify-between items-center">
                                <span className="text-sm">Full Tank Entry:</span>
                                <span className="font-mono text-sm">
                                  {formatNumber(trip.fullTankLitres)} L @ ₹{formatNumber(trip.fullTankEntry?.price_per_litre || 0)}/L
                                </span>
                              </div>
                              {/* Non-Full Tank Entries */}
                              {trip.nonFullEntries.length > 0 && trip.nonFullEntries.map((entry: any, i: number) => (
                                <div key={i} className="flex justify-between items-center">
                                  <span className="text-sm">Non-Full Tank Entry {i + 1}:</span>
                                  <span className="font-mono text-sm">
                                    {formatNumber(Number(entry.liters_filled))} L @ ₹{formatNumber(Number(entry.price_per_litre))}/L
                                  </span>
                                </div>
                              ))}
                              <div className="flex justify-between items-center pt-2 border-t font-semibold">
                                <span className="text-sm">Total Litres:</span>
                                <span className="font-mono text-sm">{formatNumber(trip.totalLitres)} L</span>
                              </div>
                            </div>
                          </div>

                          {/* Step 2: Mileage Used */}
                          <div className="mb-4">
                            <div className="font-semibold text-sm mb-2 text-blue-700">Step 2: Mileage Used</div>
                            <div className="bg-white rounded p-3">
                              <div className="text-sm font-mono text-gray-500 mb-1">
                                {trip.effectiveMileage > 0
                                  ? '(Using DB calculated_mileage from trips table)'
                                  : '(No mileage available in DB)'}
                              </div>
                              <div className="text-sm font-mono mt-1 font-semibold text-green-700">
                                = {formatNumber(trip.effectiveMileage)} km/L
                              </div>
                            </div>
                          </div>

                          {/* Step 3: Weighted Average Price */}
                          <div className="mb-4">
                            <div className="font-semibold text-sm mb-2 text-blue-700">Step 3: Weighted Average Price</div>
                            <div className="bg-white rounded p-3 space-y-2">
                              <div className="flex justify-between text-sm">
                                <span>Full Tank Cost:</span>
                                <span className="font-mono">
                                  {formatNumber(trip.fullTankLitres)} L × ₹{formatNumber(trip.fullTankEntry?.price_per_litre || 0)} = ₹{formatNumber(trip.fullTankCost)}
                                </span>
                              </div>
                              {trip.nonFullTankCost > 0 && (
                                <div className="flex justify-between text-sm">
                                  <span>Non-Full Tank Cost:</span>
                                  <span className="font-mono">₹{formatNumber(trip.nonFullTankCost)}</span>
                                </div>
                              )}
                              <div className="flex justify-between text-sm pt-2 border-t">
                                <span>Total Cost:</span>
                                <span className="font-mono font-semibold">₹{formatNumber(trip.totalCost)}</span>
                              </div>
                              <div className="text-sm font-mono mt-2">
                                Weighted Avg Price = Total Cost / Total Litres
                              </div>
                              <div className="text-sm font-mono">
                                = ₹{formatNumber(trip.totalCost)} / {formatNumber(trip.totalLitres)} L
                              </div>
                              <div className="text-sm font-mono font-semibold text-green-700">
                                = ₹{formatNumber(trip.weightedAvgPrice)}/L
                              </div>
                            </div>
                          </div>

                          {/* Step 4: Actual Fuel Cost (Allocated) */}
                          <div className="mb-4">
                            <div className="font-semibold text-sm mb-2 text-blue-700">Step 4: Actual Fuel Cost (Allocated)</div>
                            <div className="bg-white rounded p-3 space-y-2">
                              <div className="flex justify-between text-sm items-center border-b pb-2 mb-2">
                                <span className="text-gray-600 italic">Formula: Cost = (Distance / Mileage) × Weighted Price</span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span>Fuel Consumed (Distance / Mileage):</span>
                                <span className="font-mono">
                                  {trip.distance} / {formatNumber(trip.effectiveMileage)} = {formatNumber(trip.fuelConsumed)} L
                                </span>
                              </div>
                              <div className="flex justify-between text-sm pt-2 border-t font-semibold items-center">
                                <span>Actual Cost:</span>
                                <span className="font-mono text-lg text-blue-700">
                                  {formatNumber(trip.fuelConsumed)} L × ₹{formatNumber(trip.weightedAvgPrice)} = {formatCurrency(trip.actualCost)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Step 5: Efficiency Metric (For Avg Consumption Display) */}
                          <div className="mb-0 border-t pt-4 mt-4">
                            <div className="font-semibold text-sm mb-2 text-purple-700">Step 5: Avg. Consumption Metric (Additional Info)</div>
                            <div className="bg-purple-50 rounded p-3 border border-purple-100">
                              <div className="text-sm font-mono text-gray-700 mb-2">
                                Used for "Actual Fuel Cons. (Avg)" column only.
                              </div>
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <div className="text-xs text-gray-500">Trip Mileage (from DB)</div>
                                  <div className="font-mono font-semibold">{formatNumber(trip.mileage)} km/L</div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-500">Theor. Consumption</div>
                                  <div className="font-mono font-semibold">
                                    {trip.distance} km / {formatNumber(trip.mileage)} = {formatNumber(trip.fuelConsumedMetric)} L
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
