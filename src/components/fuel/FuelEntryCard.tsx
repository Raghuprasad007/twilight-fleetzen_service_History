import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit, Fuel, Calendar, Gauge, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getStatusBadgeClassName } from './utils';
import { FuelEntryWithVehicle } from '@/pages/FuelPage';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';

interface FuelEntryCardProps {
  entry: FuelEntryWithVehicle;
  onEdit: (entry: FuelEntryWithVehicle) => void;
}

const FuelEntryCard = ({ entry, onEdit }: FuelEntryCardProps) => {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-bold">
          {entry.vehicles?.vehicle_number || 'N/A'}
        </CardTitle>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(entry)}>
          <Edit className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent className="flex-grow space-y-3">
        <div className="text-sm text-muted-foreground space-y-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            <span>{format(new Date(entry.entry_datetime), 'dd/MM/yyyy HH:mm', { locale: enUS })}</span>
          </div>
          <div className="flex items-center gap-2">
            <Fuel className="h-4 w-4" />
            <span>{entry.liters_filled} L @ ₹{entry.price_per_litre} {entry.is_full_tank ? '(Full Tank)' : ''}</span>
          </div>
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4" />
            <span>{(entry as any).fuel_source}</span>
          </div>
          {entry.odometer_reading && (
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4" />
              <span>{entry.odometer_reading} km</span>
            </div>
          )}
        </div>
        <div className="pt-2">
          <Badge className={getStatusBadgeClassName(entry.status)}>{entry.status}</Badge>
        </div>
      </CardContent>
    </Card>
  );
};

export default FuelEntryCard;
