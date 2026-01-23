import { supabase } from '@/integrations/supabase/client';
import { VehicleHealthData } from '@/types/serviceHistory';

/**
 * Fetch and calculate vehicle health data from Supabase
 * 
 * This function queries real service history data and calculates the health metrics
 * needed for the health score algorithm.
 * 
 * @param vehicleNumber Vehicle registration number
 * @returns VehicleHealthData object or null if calculation fails
 */
export async function fetchVehicleHealthData(vehicleNumber: string): Promise<VehicleHealthData | null> {
    try {
        // Fetch all service events for this vehicle
        const { data: events, error: eventsError } = await (supabase as any)
            .from('showroom_service_events')
            .select('*')
            .eq('vehicle_number', vehicleNumber);

        if (eventsError) {
            console.error('Error fetching service events:', eventsError);
            return null;
        }

        // Fetch vehicle details for warranty info
        const { data: vehicle, error: vehicleError } = await (supabase as any)
            .from('vehicles')
            .select('registration_date, warranty_expiry_date')
            .eq('vehicle_number', vehicleNumber)
            .single();

        if (vehicleError) {
            console.error('Error fetching vehicle details:', vehicleError);
        }

        // Calculate health metrics from service events
        const now = new Date();

        // TODO: These calculations are simplified. In production, you would:
        // 1. Define service intervals based on vehicle type/manufacturer
        // 2. Query actual issues/maintenance tickets from an issues table
        // 3. Calculate based on real maintenance schedules

        // For now, we'll make reasonable estimates from available data
        const serviceEvents = events || [];

        // Calculate completed_late_count and missed_count
        // This is simplified - in production you'd compare against scheduled maintenance
        const totalEvents = serviceEvents.length;
        const completed_late_count = 0; // TODO: Implement based on maintenance schedule
        const missed_count = 0; // TODO: Query overdue scheduled maintenances

        // Calculate max_days_overdue
        // TODO: Implement based on scheduled vs actual service dates
        const max_days_overdue = 0;

        // Open issues - TODO: Query from issues/tickets table when available
        const critical_open = 0;
        const high_open = 0;
        const medium_open = 0;
        const low_open = 0;

        // Warranty status
        let warranty_active = false;
        let days_to_warranty_expiry = -365; // Default to expired

        if (vehicle?.warranty_expiry_date) {
            const warrantyExpiry = new Date(vehicle.warranty_expiry_date);
            const diffTime = warrantyExpiry.getTime() - now.getTime();
            days_to_warranty_expiry = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            warranty_active = days_to_warranty_expiry > 0;
        }

        return {
            completed_late_count,
            missed_count,
            max_days_overdue,
            critical_open,
            high_open,
            medium_open,
            low_open,
            warranty_active,
            days_to_warranty_expiry,
        };
    } catch (error) {
        console.error('Error calculating vehicle health data:', error);
        return null;
    }
}

/**
 * Get default/healthy health data
 * Used as fallback when real data can't be fetched
 */
export function getDefaultHealthData(): VehicleHealthData {
    return {
        completed_late_count: 0,
        missed_count: 0,
        max_days_overdue: 0,
        critical_open: 0,
        high_open: 0,
        medium_open: 0,
        low_open: 0,
        warranty_active: true,
        days_to_warranty_expiry: 365,
    };
}
