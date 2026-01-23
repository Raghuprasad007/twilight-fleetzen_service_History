import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit, Bus, Calendar, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getStatusBadgeClassName } from './utils';
import { format } from 'date-fns';

interface TripCardProps {
  trip: any;
  onEdit?: (trip: any) => void;
}

const TripCard = ({ trip, onEdit }: TripCardProps) => {
  const slots = (trip.trip_drivers || []) as any[];
  const driverCounts = slots.reduce<Record<string, { driver: any; count: number }>>((acc, td) => {
    if (!td.driver) return acc;
    const id = td.driver.driver_id;
    if (!acc[id]) acc[id] = { driver: td.driver, count: 0 };
    acc[id].count += 1;
    return acc;
  }, {});
  const drivers = Object.values(driverCounts);

  // Get helpers from trip staff assignments
  const helpers = (trip.trip_staff_assignments || [])
    .filter((tsa: any) => tsa.staff_type === 'Helper' && tsa.staff_info)
    .map((tsa: any) => tsa.staff_info);

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-bold">
          <Link to={`/trips/${trip.trip_id}`} className="hover:underline">
          {trip.vehicle_number}
          </Link>
        </CardTitle>
        {onEdit && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(trip)}>
            <Edit className="h-4 w-4" />
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex-grow space-y-3">
        <div className="text-sm text-muted-foreground space-y-2">
          <div className="flex items-center gap-2">
            <Bus className="h-4 w-4" />
            <span>{trip.service?.service_name || 'N/A'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            <span>{format(new Date(trip.departure_datetime), 'PPp')}</span>
          </div>
          <div className="flex items-start gap-2">
            <Users className="h-4 w-4 mt-0.5" />
            <div className="flex flex-col space-y-1">
              <div>
                <span className="text-xs font-medium text-muted-foreground">Drivers:</span>
                {drivers.length > 0 ? drivers.map(({ driver, count }: any) => (
                  <Link key={driver.driver_id} to={`/drivers/${driver.driver_id}`} className="text-primary hover:underline text-sm font-medium flex items-center gap-1 ml-1">
                    {driver.full_name}
                    {count > 1 && <span className="text-xs text-muted-foreground">×{count}</span>}
                  </Link>
                )) : <span className="text-sm ml-1">No drivers assigned</span> }
              </div>
              {helpers.length > 0 && (
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Helpers:</span>
                  {helpers.map((helper: any) => (
                    <Link key={helper.helper_id} to={`/staff/${helper.helper_id}?staffType=Helper`} className="text-primary hover:underline text-sm font-medium block ml-1">
                      {helper.full_name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="pt-2">
           <Badge className={getStatusBadgeClassName(trip.trip_status)}>{trip.trip_status}</Badge>
        </div>
      </CardContent>
    </Card>
  );
};

export default TripCard;