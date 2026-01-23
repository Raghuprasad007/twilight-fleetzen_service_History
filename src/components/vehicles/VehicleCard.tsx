import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Database } from '@/integrations/supabase/types';
import { Link } from 'react-router-dom';
import { getStatusBadgeClassName } from './utils';
import { Button } from '@/components/ui/button';
import { Edit } from 'lucide-react';
import VehicleStatusBadge from './VehicleStatusBadge';

export type Vehicle = Database['public']['Tables']['vehicles']['Row'] & {
  ops_team: { name: string; } | null;
};

interface VehicleCardProps {
  vehicle: Vehicle;
  onEdit: (vehicle: Vehicle) => void;
}

const VehicleCard: React.FC<VehicleCardProps> = ({ vehicle, onEdit }) => {
  return (
    <Card className="hover:shadow-md transition-shadow duration-200 flex flex-col">
      <CardHeader className="pb-4">
        <div className="flex justify-between items-start gap-2">
          <CardTitle className="text-lg font-bold">
            <Link to={`/vehicles/${vehicle.vehicle_number}?tab=documents`} className="hover:underline text-primary">
              {vehicle.vehicle_number}
            </Link>
          </CardTitle>
          <div className="flex items-center gap-1 flex-shrink-0">
            <VehicleStatusBadge status={vehicle.status} />
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(vehicle)}>
              <Edit className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm flex-grow">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-muted-foreground">Type</p>
            <p className="font-medium">{vehicle.type}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Body Type</p>
            <p className="font-medium">{vehicle.body_type}</p>
          </div>
        </div>
        <div className="pt-4 border-t grid grid-cols-2 gap-4">
          <div>
            <p className="text-muted-foreground">Odometer</p>
            <p className="font-medium">{vehicle.current_odometer.toLocaleString()} km</p>
          </div>
          <div>
            <p className="text-muted-foreground">Fleet Manager</p>
            <p className="font-medium">{vehicle.ops_team?.name ?? 'N/A'}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default VehicleCard;