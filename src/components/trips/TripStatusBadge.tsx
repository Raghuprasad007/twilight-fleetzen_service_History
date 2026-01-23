import React from 'react';
import { Badge } from '@/components/ui/badge';
import { getStatusBadgeClassName, TripStatus } from './utils';

interface TripStatusBadgeProps {
  status: TripStatus | null;
  className?: string;
}

const TripStatusBadge: React.FC<TripStatusBadgeProps> = ({ status, className = '' }) => {
  return (
    <Badge className={`${getStatusBadgeClassName(status)} ${className}`}>{status || 'Unknown'}</Badge>
  );
};

export default TripStatusBadge;