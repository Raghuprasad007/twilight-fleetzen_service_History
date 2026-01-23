
import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Phone, Edit } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';
import { getStatusBadgeClassName } from './utils';
import { Button } from '@/components/ui/button';

export type Driver = Database['public']['Tables']['drivers']['Row'];

interface DriverCardProps {
  driver: Driver;
  onEdit: () => void;
}

const DriverCard: React.FC<DriverCardProps> = ({ driver, onEdit }) => {
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
        <Link to={`/drivers/${driver.driver_id}`} className="flex-1 space-y-1">
            <h3 className="text-lg font-semibold hover:text-primary transition-colors">{driver.full_name}</h3>
        </Link>
        <Avatar className="h-12 w-12">
          <AvatarImage src={driver.photo_url ?? undefined} alt={driver.full_name} />
          <AvatarFallback>{getInitials(driver.full_name)}</AvatarFallback>
        </Avatar>
      </CardHeader>
      <CardContent className="space-y-2">
         <Badge variant="outline" className={`w-fit ${getStatusBadgeClassName(driver.status)}`}>
            {driver.status}
        </Badge>
        <div className="flex items-center justify-between text-sm text-muted-foreground pt-2">
            <div className="flex items-center">
                <Phone className="mr-2 h-4 w-4" />
                <span>{driver.phone_number}</span>
            </div>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit}>
                <Edit className="h-4 w-4" />
            </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default DriverCard;
