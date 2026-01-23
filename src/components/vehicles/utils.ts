
import { Database } from '@/integrations/supabase/types';
type Vehicle = Database['public']['Tables']['vehicles']['Row'];

export const getStatusBadgeClassName = (status: Vehicle['status']) => {
  // Handle both old "Breakdown" and new "Accident" status for backward compatibility
  // Type assertion needed because TypeScript types may not reflect DB migration yet
  const statusStr = status as string;
  const normalizedStatus = statusStr === 'Breakdown' ? 'Accident' : status;
  
  switch (normalizedStatus) {
    case 'Active':
      return 'bg-green-100 text-green-800 border-green-200 hover:bg-green-100';
    case 'Maintenance':
      return 'bg-sky-100 text-sky-800 border-sky-200 hover:bg-sky-100';
    case 'Sold':
      return 'bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-100';
    case 'Docs Pending':
      return 'bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-100';
    case 'Accident':
      return 'bg-red-100 text-red-800 border-red-200 hover:bg-red-100';
    default:
      // Type assertion to handle potential type mismatches during migration
      const _exhaustiveCheck: never = normalizedStatus as never;
      return 'bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-100';
  }
};
