import { supabase } from '@/integrations/supabase/client';
import { format, startOfMonth, endOfMonth } from 'date-fns';

export type FuelSavingsData = {
    service_pair: string;
    service_ids: string[];
    total_trips: number;
    total_mg_fuel_cost: number;
    total_actual_fuel_cost: number;
    fuel_savings: number;
    total_mg_fuel_consumption: number;
    total_actual_fuel_consumption: number;
    consumption_difference: number;
    avg_mg_fuel_consumption: number;
    avg_actual_fuel_consumption: number;
    avg_consumption_difference: number;
};

/**
 * Fetches and calculates fuel savings for a specific month using the EXACT logic
 * from MgFuelSavingsPage.tsx to ensure consistency.
 * 
 * @param monthStr Month in 'yyyy-MM' format
 */
export async function fetchFuelSavingsForMonth(monthStr: string): Promise<{ totalSavings: number; data: FuelSavingsData[] }> {
    try {
        // Parse selected month to get start and end dates
        const [year, month] = monthStr.split('-').map(Number);
        const startDate = startOfMonth(new Date(year, month - 1));
        const endDate = endOfMonth(new Date(year, month - 1));

        const startDateStr = format(startDate, 'yyyy-MM-dd');
        const endDateStr = format(endDate, 'yyyy-MM-dd');

        // 1. Fetch Services to map IDs to Pairs AND get distances (Combined logic from Page's useEffect and load function)
        const { data: services, error: servicesError } = await supabase
            .from('services')
            .select('service_id, service_name, pair_service_id, scheduled_distance_gps, scheduled_distance_odometer');

        if (servicesError) throw servicesError;

        // Build Service Distance Map
        const serviceDistanceMap = new Map<string, number>();
        (services || []).forEach(s => {
            const distance = s.scheduled_distance_gps || s.scheduled_distance_odometer || 0;
            serviceDistanceMap.set(String(s.service_id), distance);
        });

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
            // @ts-ignore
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
            totalTripCount: number;
            totalActualCost: number;
            totalActualCons: number;
            totalMgCons: number;
        }>();

        // Initialize Pair Map
        (services || []).forEach(service => {
            const sId = String(service.service_id);
            const pId = service.pair_service_id ? String(service.pair_service_id) : undefined;

            if (pId) {
                const pairIds = [sId, pId].sort();
                const pairKey = pairIds.join('-');

                if (!pairMap.has(pairKey)) {
                    pairMap.set(pairKey, {
                        pairKey,
                        primaryServiceId: pairIds[0],
                        totalMgCost: 0,
                        roundTripCount: 0,
                        totalTripCount: 0,
                        totalActualCost: 0,
                        totalActualCons: 0,
                        totalMgCons: 0
                    });
                }
            }
        });

        // Calculate MG Fuel Cost
        (trips || []).forEach((trip: any) => {
            const sId = String(trip.service_id);
            const serviceObj = services.find(s => String(s.service_id) === sId);
            if (!serviceObj || !serviceObj.pair_service_id) return;

            const pairIds = [sId, String(serviceObj.pair_service_id)].sort();
            const pairKey = pairIds.join('-');
            const pairData = pairMap.get(pairKey);

            if (pairData) {
                if (trip.linked_mg_data && trip.processing_fuel_entry_id) {
                    pairData.totalTripCount += 1;

                    const mgUuid = trip.linked_mg_data;
                    const mgData = mgUuid ? mgVersionMap.get(mgUuid) : null;
                    const mgCostRaw = mgData?.fuel_cost;
                    const mgCostOneWay = (mgCostRaw !== undefined && mgCostRaw !== null && !isNaN(Number(mgCostRaw)))
                        ? Number(mgCostRaw)
                        : 0;

                    const fuelQtyRaw = mgData?.fuel_qty;
                    const fuelQtyOneWay = (fuelQtyRaw !== undefined && fuelQtyRaw !== null && !isNaN(Number(fuelQtyRaw)))
                        ? Number(fuelQtyRaw)
                        : 0;

                    pairData.totalMgCost += mgCostOneWay;
                    pairData.totalMgCons += fuelQtyOneWay;
                }
            }
        });

        // 4. Calculate Actual Fuel Cost
        const fuelEntryIds = Array.from(new Set(
            (trips || [])
                .map((t: any) => t.processing_fuel_entry_id)
                .filter(Boolean)
        )) as string[];

        const fuelEntriesMap = new Map<string, any>();
        const nonFullTankEntriesMap = new Map<string, any[]>();

        if (fuelEntryIds.length > 0) {
            const { data: fuelEntries } = await (supabase
                .from('fuel_entries')
                .select('entry_id, liters_filled, price_per_litre, is_full_tank, vehicle_number')
                .in('entry_id', fuelEntryIds) as any);

            (fuelEntries || []).forEach((entry: any) => {
                fuelEntriesMap.set(entry.entry_id, entry);
            });

            const { data: nonFullTankEntries } = await ((supabase
                .from('fuel_entries') as any)
                .select('entry_id, liters_filled, price_per_litre, is_full_tank, processing_trip_cycle_end')
                .in('processing_trip_cycle_end', fuelEntryIds)
                .eq('is_full_tank', false));

            (nonFullTankEntries || []).forEach((entry: any) => {
                const fullTankId = entry.processing_trip_cycle_end;
                if (!nonFullTankEntriesMap.has(fullTankId)) {
                    nonFullTankEntriesMap.set(fullTankId, []);
                }
                nonFullTankEntriesMap.get(fullTankId)!.push(entry);
            });
        }

        // Calculate actual fuel cost for each trip
        (trips || []).forEach((trip: any) => {
            const sId = String(trip.service_id);
            const serviceObj = services.find(s => String(s.service_id) === sId);
            if (!serviceObj || !serviceObj.pair_service_id) return;

            const pairIds = [sId, String(serviceObj.pair_service_id)].sort();
            const pairKey = pairIds.join('-');
            const pairData = pairMap.get(pairKey);

            if (pairData && trip.linked_mg_data && trip.processing_fuel_entry_id) {
                const fuelEntryId = trip.processing_fuel_entry_id;
                const fullTankEntry = fuelEntriesMap.get(fuelEntryId);

                if (!fullTankEntry) return;

                const distance = serviceDistanceMap.get(sId) || 0;
                if (distance === 0) return;

                const nonFullEntries = nonFullTankEntriesMap.get(fuelEntryId) || [];

                const fullTankLitres = Number(fullTankEntry.liters_filled) || 0;
                const nonFullTankLitres = nonFullEntries.reduce((sum, entry) =>
                    sum + (Number(entry.liters_filled) || 0), 0);
                const totalLitres = fullTankLitres + nonFullTankLitres;

                if (totalLitres === 0) return;

                const fullTankCost = fullTankLitres * (Number(fullTankEntry.price_per_litre) || 0);
                const nonFullTankCost = nonFullEntries.reduce((sum, entry) =>
                    sum + ((Number(entry.liters_filled) || 0) * (Number(entry.price_per_litre) || 0)), 0);
                const totalCost = fullTankCost + nonFullTankCost;
                const weightedAvgPrice = totalLitres > 0 ? totalCost / totalLitres : 0;

                const tripMileage = Number(trip.calculated_mileage) || 0;
                const effectiveMileage = tripMileage > 0 ? tripMileage : 0;

                const fuelConsumedForCost = effectiveMileage > 0 ? distance / effectiveMileage : 0;
                const actualCost = fuelConsumedForCost * weightedAvgPrice;

                // Metric
                const mileageForMetric = effectiveMileage;
                const fuelConsumedForMetric = mileageForMetric > 0 ? distance / mileageForMetric : 0;

                pairData.totalActualCost += actualCost;
                pairData.totalActualCons += fuelConsumedForMetric;
            }
        });

        const summaries: FuelSavingsData[] = [];
        pairMap.forEach((data) => {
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
                    total_trips: data.totalTripCount,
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

        const totalSavings = summaries.reduce((sum, row) => sum + row.fuel_savings, 0);
        return { totalSavings, data: summaries };

    } catch (error) {
        console.error('Error fetching fuel savings:', error);
        return { totalSavings: 0, data: [] };
    }
}
