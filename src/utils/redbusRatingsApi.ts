import { supabase } from '@/integrations/supabase/client';

export interface RedbusRating {
  id: string;
  service_id: string;
  rating_date: string;
  rating: number;
  number_of_ratings: number;
  srp: number | null;
  created_at: string;
  updated_at: string;
}

export interface Service {
  service_id: string;
  service_name: string;
}

export interface RedbusRatingsFilters {
  serviceIds?: string[];
  dateFrom?: string;
  dateTo?: string;
}

/**
 * Fetch all available services for the current user (filtered by RLS)
 */
export async function getAvailableServices(): Promise<Service[]> {
  try {
    const { data, error } = await supabase
      .from('services')
      .select('service_id, service_name')
      .order('service_id');

    if (error) {
      console.error('Error fetching services:', error);
      throw new Error(`Failed to fetch services: ${error.message}`);
    }

    return (data as unknown as Service[]) || [];
  } catch (error) {
    console.error('Error in getAvailableServices:', error);
    throw error;
  }
}

/**
 * Fetch redbus ratings data based on filters
 */
export async function getRedbusRatings(filters: RedbusRatingsFilters): Promise<RedbusRating[]> {
  try {
    let query = supabase
      .from('redbus_ratings' as any)
      .select('*')
      .order('rating_date', { ascending: false });

    // Apply service ID filter
    if (filters.serviceIds && filters.serviceIds.length > 0) {
      query = query.in('service_id', filters.serviceIds);
    }

    // Apply date range filter
    if (filters.dateFrom) {
      query = query.gte('rating_date', filters.dateFrom);
    }
    if (filters.dateTo) {
      query = query.lte('rating_date', filters.dateTo);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching redbus ratings:', error);
      throw new Error(`Failed to fetch redbus ratings: ${error.message}`);
    }

    return (data as unknown as RedbusRating[]) || [];
  } catch (error) {
    console.error('Error in getRedbusRatings:', error);
    throw error;
  }
}

/**
 * Get rating color based on rating value
 */
export function getRatingColor(rating: number): string {
  if (rating >= 4.5) {
    return '#c8e6c9'; // Green
  } else if (rating >= 4.0) {
    return '#fff9c4'; // Orange
  } else {
    return '#ffcdd2'; // Red
  }
}

/**
 * Format rating for display
 */
export function formatRating(rating: number): string {
  return rating.toFixed(1);
}

/**
 * Generate date range for the last N days
 */
export function getDateRange(days: number = 7): { from: Date; to: Date } {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - days);
  
  return { from, to };
}

/**
 * Get today's date range (single day)
 */
export function getTodayDateRange(): { from: Date; to: Date } {
  const today = new Date();
  return { from: today, to: today };
}

/**
 * Fetch ratings report using the backend function (pivoted format)
 */
export async function getRatingsReport(
  serviceIds?: string[],
  startDate?: string,
  endDate?: string
): Promise<any[]> {
  try {
    const { data, error } = await supabase.rpc('get_ratings_report' as any, {
      p_service_ids: serviceIds || null,
      p_start_date: startDate || new Date().toISOString().split('T')[0],
      p_end_date: endDate || new Date().toISOString().split('T')[0]
    });

    if (error) {
      console.error('Error fetching ratings report:', error);
      throw new Error(`Failed to fetch ratings report: ${error.message}`);
    }

    return (data as any[]) || [];
  } catch (error) {
    console.error('Error in getRatingsReport:', error);
    throw error;    
  }
}

/**
 * Trigger the fetch-redbus-ratings edge function
 */
export async function triggerFetchRatings(): Promise<any> {
  try {
    console.log('🚀 Triggering fetch-redbus-ratings Edge Function...');
    
    const { data, error } = await supabase.functions.invoke('fetch-redbus-ratings', {
      method: 'POST'
    });

    if (error) {
      console.error('❌ Error triggering fetch ratings:', error);
      throw new Error(`Failed to trigger fetch ratings: ${error.message}`);
    }

    console.log('✅ Edge Function Response:', data);
    
    // Verify the response structure
    if (!data) {
      throw new Error('No data returned from Edge Function');
    }
    
    if (typeof data.processed_services !== 'number') {
      console.warn('⚠️ Unexpected response format:', data);
    }

    return data;
  } catch (error) {
    console.error('❌ Error in triggerFetchRatings:', error);
    throw error;
  }
}
