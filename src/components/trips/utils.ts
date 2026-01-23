
import { Database } from '@/integrations/supabase/types';

export type TripStatus = Database['public']['Enums']['trip_status_enum'];

export const getStatusBadgeClassName = (status: TripStatus | null) => {
  if (!status) return "bg-gray-200 text-gray-800";
  switch (status) {
    case 'Scheduled':
      return 'bg-blue-100 text-blue-800 hover:bg-blue-200';
    case 'In-Progress':
      return 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200';
    case 'Completed':
      return 'bg-green-100 text-green-800 hover:bg-green-200';
    case 'Cancelled':
      return 'bg-red-100 text-red-800 hover:bg-red-200';
    case 'Breakdown':
      return 'bg-orange-100 text-orange-800 hover:bg-orange-200';
    default:
      return 'bg-gray-100 text-gray-800 hover:bg-gray-200';
  }
};
