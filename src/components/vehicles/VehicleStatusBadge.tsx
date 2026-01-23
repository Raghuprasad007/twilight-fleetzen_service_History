import React from 'react';
import { Badge } from '@/components/ui/badge';
import { getStatusBadgeClassName } from './utils';
import { Database } from '@/integrations/supabase/types';

type Vehicle = Database['public']['Tables']['vehicles']['Row'];

interface VehicleStatusBadgeProps {
  status: Vehicle['status'] | null;
  className?: string;
}

const VehicleStatusBadge: React.FC<VehicleStatusBadgeProps> = ({ status, className = '' }) => {
  return (
    <Badge className={`${getStatusBadgeClassName(status)} ${className}`}>{status || 'Unknown'}</Badge>
  );
};

export default VehicleStatusBadge; 