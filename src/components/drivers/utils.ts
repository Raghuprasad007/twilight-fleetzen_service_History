
import { Database } from '@/integrations/supabase/types';

type DriverStatus = Database['public']['Enums']['driver_status_enum'];

export const getStatusBadgeClassName = (status: DriverStatus | null) => {
  switch (status) {
    case 'Active':
      return 'bg-green-100 text-green-800 border-green-200 hover:bg-green-100';
    case 'Fired':
      return 'bg-red-100 text-red-800 border-red-200 hover:bg-red-100';
    case 'Inactive':
      return 'bg-red-100 text-red-800 border-red-200 hover:bg-red-100';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-100';
  }
};
