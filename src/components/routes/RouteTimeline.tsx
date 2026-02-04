import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { UtensilsCrossed, Truck } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';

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

import { MOCK_SCHEDULE_STOPS } from '@/data/mock_schedule_stops';

interface RouteTimelineProps {
  servicePoints: any;
  sourceCity: string;
  destinationCity: string;
  scheduleId?: string;
}

const RouteTimeline: React.FC<RouteTimelineProps> = ({ servicePoints, sourceCity, destinationCity, scheduleId }) => {
  const isMobile = useIsMobile();

  let points = (Array.isArray(servicePoints) ? servicePoints : []) as ServicePoint[];

  // Fallback to mock data for specific route or if servicePoints is empty but scheduleId exists in mock
  if (points.length === 0 && scheduleId) {
    let mockData = null;
    if (scheduleId === '1046') {
      mockData = MOCK_SCHEDULE_STOPS['2a32f8bf-7e7f-497a-aaf2-888c14ce901c'];
    } else if (MOCK_SCHEDULE_STOPS[scheduleId]) {
      mockData = MOCK_SCHEDULE_STOPS[scheduleId];
    }

    if (mockData) {
      points = mockData.map(stop => ({
        departure_time: stop.departure_time || '',
        boarding_point: stop.point_name,
        address: stop.address || '',
        city: stop.city || '',
        is_van_pickup: stop.is_van_pickup || stop.point_type === 'van_pickup',
        is_food_point: stop.point_type === 'rest' || stop.point_type === 'food_point',
      }));
    }
  }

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
