
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Database } from '@/integrations/supabase/types';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Edit } from 'lucide-react';

export type Service = Database['public']['Tables']['services']['Row'];

interface RouteCardProps {
  service: Service;
}

const getRatingColor = (rating: number | null) => {
  if (!rating) return 'text-gray-500';
  if (rating >= 4.5) return 'text-green-600';
  if (rating >= 4.0) return 'text-yellow-600';
  return 'text-red-600';
};

const RouteCard: React.FC<RouteCardProps> = ({ service }) => {
  const ratingColor = getRatingColor(service.redbus_avg_rating);

  return (
    <Card className="hover:shadow-md transition-shadow duration-200 flex flex-col">
      <CardHeader className="pb-4">
        <div className="flex justify-between items-start gap-2">
          <CardTitle className="text-lg font-bold">
            <Link 
              to={`/routes/${service.service_id}`} 
              className="hover:underline text-primary"
            >
              {service.service_id}
            </Link>
          </CardTitle>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 flex-shrink-0" 
            asChild
          >
            <Link to={`/routes/${service.service_id}`}>
              <Edit className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm flex-grow">
        <div>
          <p className="font-medium text-base">
            {service.source_city} - {service.destination_city}
          </p>
        </div>
        
        {(service.redbus_avg_rating || service.redbus_srp) && (
          <div className="flex items-baseline space-x-1.5">
            {service.redbus_avg_rating && (
              <p className={`font-bold ${ratingColor}`}>
                {service.redbus_avg_rating.toFixed(1)} ({service.count_of_ratings || 0})
              </p>
            )}
            {service.redbus_avg_rating && service.redbus_srp && (
              <span className="text-muted-foreground">|</span>
            )}
            {service.redbus_srp && (
              <p className={`font-medium ${ratingColor}`}>
                SRP: {service.redbus_srp}
              </p>
            )}
          </div>
        )}
        
        {service.status && (
          <div>
            <Badge variant={service.status === 'Active' ? 'default' : 'secondary'}>
              {service.status}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default RouteCard;
