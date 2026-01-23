
import { Database } from '@/integrations/supabase/types';

export type FuelEntryStatus = Database['public']['Enums']['fuel_entry_status_enum'];

export const getStatusBadgeClassName = (status: FuelEntryStatus | null) => {
  if (!status) return "bg-gray-200 text-gray-800";
  switch (status) {
    case 'Pending':
      return 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200';
    case 'Processed':
      return 'bg-green-100 text-green-800 hover:bg-green-200';
    case 'Error':
      return 'bg-red-100 text-red-800 hover:bg-red-200';
    default:
      return 'bg-gray-100 text-gray-800 hover:bg-gray-200';
  }
};
