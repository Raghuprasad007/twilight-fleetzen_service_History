import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Database } from '@/integrations/supabase/types';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import RouteTimeline from '@/components/routes/RouteTimeline';
import { cn } from '@/lib/utils';

type Service = Database['public']['Tables']['services']['Row'] & {
  mg_data?: any;
  service_points?: any;
};

const fetchService = async (serviceId: string) => {
  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('service_id', serviceId)
    .order('service_id')
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data as Service | null;
};

const getRatingColor = (rating: number | null) => {
  if (!rating) return 'text-gray-500';
  if (rating >= 4.5) return 'text-green-600';
  if (rating >= 4.0) return 'text-yellow-600';
  return 'text-red-600';
};

const getStatusVariant = (status: string | null): 'default' | 'secondary' | 'destructive' | 'outline' => {
  if (status === 'Active') return 'default';
  if (status === 'Inactive') return 'secondary';
  return 'outline';
};

const DetailItem = ({ label, value, children, highlight = false }: { label: string; value?: React.ReactNode; children?: React.ReactNode; highlight?: boolean }) => (
  <div className={cn("flex justify-between items-center py-3 transition-colors", highlight && "font-bold bg-muted rounded px-2 -mx-2")}>
    <p className={cn("text-sm text-muted-foreground capitalize flex-shrink-0 pr-4", highlight && "text-foreground")}>{label}</p>
    <div className="text-sm font-medium text-right break-words text-foreground">
      {children || (value ? String(value) : <span className="text-muted-foreground">N/A</span>)}
    </div>
  </div>
);

const RouteDetailPage = () => {
  const { service_id } = useParams<{ service_id: string }>();

  const { data: service, isLoading, error } = useQuery({
    queryKey: ['service', service_id],
    queryFn: () => fetchService(service_id!),
    enabled: !!service_id,
  });

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <Skeleton className="h-8 w-48" />
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-32" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 p-4 md:p-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/routes">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">Route Details</h1>
        </div>
        <div className="text-red-500 flex items-center gap-2 bg-red-50 p-4 rounded-md">
          <AlertCircle className="h-5 w-5" />
          <span>Error fetching route details: {error.message}</span>
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="space-y-6 p-4 md:p-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/routes">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">Route Details</h1>
        </div>
        <div className="text-center py-16 bg-muted/20 rounded-lg border border-dashed">
          <p className="text-lg font-medium text-muted-foreground">Route not found</p>
          <p className="text-sm text-muted-foreground mt-1">
            The requested route with ID "{service_id}" does not exist.
          </p>
          <Button variant="outline" size="sm" className="mt-4" asChild>
            <Link to="/routes">Back to Routes</Link>
          </Button>
        </div>
      </div>
    );
  }

  // Fetch schedule stops from DB
  const { data: dbScheduleStops } = useQuery({
    queryKey: ['schedule_stops', service_id],
    queryFn: async () => {
      // 1. Get the latest schedule for this service
      const { data: schedules, error: scheduleError } = await supabase
        .from('service_schedules')
        .select('id')
        .eq('service_id', service_id!)
        .order('version', { ascending: false })
        .limit(1);

      if (scheduleError) {
        console.error('Error fetching schedules:', scheduleError);
        return null;
      }

      if (!schedules || schedules.length === 0) return null;

      const scheduleId = schedules[0].id;

      // 2. Get stops for this schedule
      const { data: stops, error: stopsError } = await supabase
        .from('schedule_stops')
        .select('*')
        .eq('schedule_id', scheduleId)
        .order('sequence_order');

      if (stopsError) {
        console.error('Error fetching stops:', stopsError);
        return null;
      }

      return stops;
    },
    enabled: !!service_id && service_id !== '1046', // Skip for legacy mock ID
  });

  // Transform DB stops to ServicePoint format
  const dbServicePoints = dbScheduleStops?.map(stop => ({
    departure_time: stop.departure_time || '',
    boarding_point: stop.point_name,
    address: stop.address || '',
    city: stop.city || '',
    is_van_pickup: stop.point_type === 'van_pickup',
    is_food_point: stop.point_type === 'rest' || stop.point_type === 'food_point',
  }));

  const finalServicePoints = (dbServicePoints && dbServicePoints.length > 0)
    ? dbServicePoints
    : service.service_points;

  const mgData = service.mg_data && typeof service.mg_data === 'object' && !Array.isArray(service.mg_data) ? service.mg_data : null;

  const mgKeyOrder = ["route", "kms", "fuelMileage", "fuelQty", "fuelPrice", "fuelCost", "maintenance", "tyres", "stateTax", "aitp", "entry", "staffSalary", "parkingAndCleaning", "blanketsWashing", "water", "insurance", "adBlue", "miscellaneous", "others", "total"];

  const orderedMgEntries = mgData
    ? mgKeyOrder
      .map(key => ({ key, value: (mgData as any)[key] }))
      .filter(entry => entry.value !== undefined && entry.value !== null)
    : [];

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/routes">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{service.service_name || `Route ${service.service_id}`}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <CardContent className="grid grid-cols-2 gap-x-4 gap-y-6 text-sm p-6">
              <div>
                <p className="text-muted-foreground">Status</p>
                <Badge variant={getStatusVariant(service.status)} className="mt-1">{service.status}</Badge>
              </div>
              <div>
                <p className="text-muted-foreground">Seats</p>
                <p className="font-medium mt-1">{service.no_of_seats ?? 'N/A'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Redbus Rating</p>
                <p className="font-bold text-base mt-1">
                  <span className={getRatingColor(service.redbus_avg_rating)}>
                    {service.redbus_avg_rating ? `${service.redbus_avg_rating.toFixed(1)} (${service.count_of_ratings || 0} ratings)` : 'N/A'}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Redbus SRP</p>
                <p className={cn("font-medium mt-1", getRatingColor(service.redbus_avg_rating))}>{service.redbus_srp ?? 'N/A'}</p>
              </div>
            </CardContent>
          </Card>

          <Accordion type="multiple" className="w-full space-y-6">
            <Card>
              <CardContent className="p-0">
                <AccordionItem value="mg-details" className="border-b-0">
                  <AccordionTrigger className="text-lg font-semibold px-6 py-4 hover:no-underline">
                    Minimum Guarantee
                  </AccordionTrigger>
                  <AccordionContent className="px-6 pb-4">
                    {orderedMgEntries.length > 0 ? (
                      <div>
                        {orderedMgEntries.map(({ key, value }, index) => (
                          <React.Fragment key={key}>
                            <DetailItem
                              label={key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase())}
                              value={String(value)}
                              highlight={key === 'total'}
                            />
                            {index < orderedMgEntries.length - 1 && <div className="border-t border-dashed" />}
                          </React.Fragment>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground pt-2 text-sm">No Minimum Guarantee data available.</p>
                    )}
                  </AccordionContent>
                </AccordionItem>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-0">
                <AccordionItem value="meta-data" className="border-b-0">
                  <AccordionTrigger className="text-lg font-semibold px-6 py-4 hover:no-underline">Meta Data</AccordionTrigger>
                  <AccordionContent className="px-6 pb-4">
                    <DetailItem label="Scheduled Distance (GPS)" value={service.scheduled_distance_gps ? `${service.scheduled_distance_gps} km` : undefined} />
                    <div className="border-t border-dashed" />
                    <DetailItem label="Scheduled Distance (Odometer)" value={service.scheduled_distance_odometer ? `${service.scheduled_distance_odometer} km` : undefined} />
                    <div className="border-t border-dashed" />
                    <DetailItem label="Redbus Route ID" value={service.redbus_route_id} />
                    <div className="border-t border-dashed" />
                    <DetailItem label="Redbus From City ID" value={service.redbus_from_city_id} />
                    <div className="border-t border-dashed" />
                    <DetailItem label="Redbus To City ID" value={service.redbus_to_city_id} />
                  </AccordionContent>
                </AccordionItem>
              </CardContent>
            </Card>
          </Accordion>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-3">
          <RouteTimeline
            servicePoints={finalServicePoints}
            sourceCity={service.source_city || ''}
            destinationCity={service.destination_city || ''}
            scheduleId={service.service_id}
          />
        </div>
      </div>
    </div>
  );
};

export default RouteDetailPage;
