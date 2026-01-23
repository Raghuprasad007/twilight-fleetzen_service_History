import { supabase } from '@/integrations/supabase/client';
import { ServiceEvent } from '@/types/serviceHistory';

/**
 * Fetch service history for a specific vehicle from Supabase
 * Simple version - fetches data separately without joins
 */
export async function fetchServiceHistory(vehicleNumber: string): Promise<ServiceEvent[]> {
    try {
        console.log('[fetchServiceHistory] Fetching service history for vehicle:', vehicleNumber);

        // Step 1: Fetch service events (no joins)
        const { data: serviceEvents, error: eventsError } = await supabase
            .from('showroom_service_events')
            .select('*')
            .eq('vehicle_number', vehicleNumber)
            .order('job_card_date', { ascending: false });

        console.log('[fetchServiceHistory] Events query result:', { count: serviceEvents?.length, error: eventsError });

        if (eventsError) {
            console.error('Error fetching service events:', eventsError);
            return [];
        }

        if (!serviceEvents || serviceEvents.length === 0) {
            console.warn('[fetchServiceHistory] No service events found for vehicle:', vehicleNumber);
            return [];
        }

        console.log(`[fetchServiceHistory] Found ${serviceEvents.length} service events`);
        console.log('[fetchServiceHistory] First event sample:', serviceEvents[0]);

        // Step 2: Fetch parts for all events
        // The ID field is 'service_event_id', not 'id'
        const eventIds = serviceEvents.map(e => e.service_event_id).filter(id => id !== undefined && id !== null);

        console.log('[fetchServiceHistory] Event IDs extracted:', eventIds.length, 'valid IDs from', serviceEvents.length, 'events');

        if (eventIds.length === 0) {
            console.warn('[fetchServiceHistory] No valid event IDs found - returning events WITHOUT parts');
            // Return events without parts data
            return serviceEvents.map(event => ({
                id: event.service_event_id || event.job_card_no, // Use service_event_id as ID
                job_card_no: event.job_card_no,
                job_card_date: event.job_card_date,
                vehicle_number: event.vehicle_number,
                kms: event.kms || 0,
                hrs: event.hrs || 0,
                dealer_name: event.dealer_name || '',
                dealer_city: event.dealer_city || '',
                parts: [],
            }));
        }

        const { data: allParts, error: partsError } = await supabase
            .from('showroom_service_event_parts')
            .select('*')
            .in('service_event_id', eventIds);

        console.log('[fetchServiceHistory] Parts query result:', { count: allParts?.length, error: partsError });

        if (partsError) {
            console.error('Error fetching parts:', partsError);
        }

        // Step 3: Fetch all unique part descriptions
        const partIds = [...new Set((allParts || []).map(p => p.part_id))].filter(id => id);

        console.log('[fetchServiceHistory] Fetching', partIds.length, 'unique part descriptions');

        const { data: partMaster, error: masterError } = await supabase
            .from('showroom_parts_master')
            .select('*')
            .in('part_id', partIds);

        console.log('[fetchServiceHistory] Parts master query result:', { count: partMaster?.length, error: masterError });

        // Create a map of part_id to description
        const partDescriptions = new Map();
        (partMaster || []).forEach(pm => {
            partDescriptions.set(pm.part_id, pm.part_description);
        });

        // Step 4: Combine the data
        const eventsWithParts: ServiceEvent[] = serviceEvents.map(event => {
            const eventParts = (allParts || [])
                .filter(p => p.service_event_id === event.service_event_id)
                .map(part => ({
                    id: part.id,
                    service_event_id: event.service_event_id,
                    part_id: part.part_id,
                    part_description: partDescriptions.get(part.part_id) || 'Unknown Part',
                    quantity: part.quantity || 1,
                    bill_to: part.bill_to || 'PAID',
                    claim_number: part.claim_number || null,
                }));

            return {
                id: event.service_event_id, // Use service_event_id as the ID
                job_card_no: event.job_card_no,
                job_card_date: event.job_card_date,
                vehicle_number: event.vehicle_number,
                kms: event.kms || 0,
                hrs: event.hrs || 0,
                dealer_name: event.dealer_name || '',
                dealer_city: event.dealer_city || '',
                parts: eventParts,
            };
        });

        console.log(`[fetchServiceHistory] Successfully built ${eventsWithParts.length} events with parts`);
        console.log('[fetchServiceHistory] Sample event with parts:', eventsWithParts[0]);
        return eventsWithParts;
    } catch (error) {
        console.error('Unexpected error fetching service history:', error);
        return [];
    }
}

/**
 * Fetch all service events (for admin/fleet view)
 */
export async function fetchAllServiceHistory(): Promise<ServiceEvent[]> {
    try {
        const { data: serviceEvents, error: eventsError } = await supabase
            .from('showroom_service_events')
            .select('*')
            .order('job_card_date', { ascending: false })
            .limit(100); // Limit for performance

        if (eventsError) {
            console.error('Error fetching all service events:', eventsError);
            return [];
        }

        if (!serviceEvents || serviceEvents.length === 0) {
            return [];
        }

        // Simplified - just return events without parts for now
        return serviceEvents.map(event => ({
            id: event.id,
            job_card_no: event.job_card_no,
            job_card_date: event.job_card_date,
            vehicle_number: event.vehicle_number,
            kms: event.kms || 0,
            hrs: event.hrs || 0,
            dealer_name: event.dealer_name || '',
            dealer_city: event.dealer_city || '',
            parts: [],
        }));
    } catch (error) {
        console.error('Unexpected error fetching all service history:', error);
        return [];
    }
}
