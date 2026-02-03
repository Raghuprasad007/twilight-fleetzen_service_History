import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { UtensilsCrossed, Truck } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';

import { MOCK_SCHEDULE_STOPS } from '@/data/mock_schedule_stops';

type ServicePoint = {
  departure_time: string;
  boarding_point: string;
  address: string;
  city: string;
  is_van_pickup?: boolean;
  is_food_point?: boolean;
  is_popular?: boolean;
  amenities?: string[];
  landmark?: string;
};

interface RouteTimelineProps {
  servicePoints: any;
  sourceCity: string;
  destinationCity: string;
}

const RouteTimeline: React.FC<RouteTimelineProps> = ({ servicePoints, sourceCity, destinationCity }) => {
  const isMobile = useIsMobile();

  // Use mock data if servicePoints is empty or not an array, otherwise use provided points
  // We prioritize the CSV data as requested by the user for this specific UI task
  const hasServicePoints = Array.isArray(servicePoints) && servicePoints.length > 0;

  const points = hasServicePoints
    ? (servicePoints as ServicePoint[])
    : MOCK_SCHEDULE_STOPS.map((stop: any) => ({
      departure_time: stop.departure_time,
      boarding_point: stop.point_name,
      address: stop.address,
      city: stop.city,
      is_van_pickup: stop.is_van_pickup,
      is_food_point: stop.is_food_point,
      is_popular: false
    })) as ServicePoint[];

  if (points.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground">No service points available for this route.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="flex-grow pt-6">
        <ScrollArea className={cn(isMobile ? 'h-[400px]' : 'h-[600px]', "pr-4")}>
          <div className="relative">
            {points.map((point, index) => (
              <div key={index} className="relative mb-6 flex items-start">
                <div className="w-16 flex-shrink-0 whitespace-nowrap pr-4 font-medium text-muted-foreground">
                  {point.departure_time}
                </div>
                <div className="flex-grow">
                  {point.is_popular && <p className="text-sm text-orange-500 font-semibold">Popular boarding point</p>}
                  <p className="font-semibold">{point.boarding_point}</p>
                  <p className="text-xs text-muted-foreground">{point.address}</p>
                  <p className="text-sm text-muted-foreground">{point.city}</p>
                  <div className="mt-2 flex flex-wrap gap-2 items-center">
                    {point.is_van_pickup && (
                      <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">
                        <Truck className="mr-1.5 h-3.5 w-3.5" />
                        Van Pickup
                      </Badge>
                    )}
                    {point.is_food_point && (
                      <Badge variant="outline" className="bg-green-50 border-green-200 text-green-700">
                        <UtensilsCrossed className="mr-1.5 h-3.5 w-3.5" />
                        Food Point
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default RouteTimeline;
