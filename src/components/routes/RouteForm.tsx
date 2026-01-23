import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter, SheetDescription, SheetClose } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Database } from '@/integrations/supabase/types';
import { useAuth } from '@/contexts/AuthContext';

type Service = Database['public']['Tables']['services']['Row'];
type ServiceInsert = Database['public']['Tables']['services']['Insert'];
type ServiceUpdate = Database['public']['Tables']['services']['Update'];

const routeSchema = z.object({
  service_id: z.string().min(1, 'Service ID is required'),
  service_name: z.string().min(1, 'Service name is required'),
  source_city: z.string().min(1, 'Source city is required'),
  destination_city: z.string().min(1, 'Destination city is required'),
  max_drivers: z.coerce.number().int().min(1, 'Must have at least 1 driver').max(10, 'Cannot exceed 10 drivers'),
  max_helpers: z.coerce.number().int().min(0, 'Cannot be negative').max(10, 'Cannot exceed 10 helpers'),
  no_of_seats: z.coerce.number().int().min(1, 'Must have at least 1 seat').optional().nullable(),
  status: z.enum(['Active', 'Inactive']),
  scheduled_distance_gps: z.coerce.number().min(0, 'Distance cannot be negative').optional().nullable(),
  scheduled_distance_odometer: z.coerce.number().min(0, 'Distance cannot be negative').optional().nullable(),
  parking_location_id: z.string().min(1, 'Parking location is required'),
});

type RouteFormData = z.infer<typeof routeSchema>;

interface RouteFormProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  route: Service | null;
}

const RouteForm: React.FC<RouteFormProps> = ({ isOpen, onOpenChange, route }) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { role, parkingLocationId } = useAuth();
  const isEditMode = route !== null;
  
  // Check if user can edit parking location (Admin/Fleet Manager only)
  const canEditParkingLocation = role === 'Admin' || role === 'Fleet Manager';

  const form = useForm<RouteFormData>({
    resolver: zodResolver(routeSchema),
    defaultValues: {
      service_id: '',
      service_name: '',
      source_city: '',
      destination_city: '',
      max_drivers: 1,
      max_helpers: 0,
      no_of_seats: null,
      status: 'Active',
      scheduled_distance_gps: null,
      scheduled_distance_odometer: null,
      parking_location_id: canEditParkingLocation ? '' : (parkingLocationId || ''),
    }
  });

  useEffect(() => {
    if (route) {
      form.reset({
        service_id: route.service_id,
        service_name: route.service_name,
        source_city: route.source_city,
        destination_city: route.destination_city,
        max_drivers: route.max_drivers,
        max_helpers: route.max_helpers || 0,
        no_of_seats: route.no_of_seats,
        status: route.status as 'Active' | 'Inactive',
        scheduled_distance_gps: route.scheduled_distance_gps,
        scheduled_distance_odometer: route.scheduled_distance_odometer,
        parking_location_id: (route as any).parking_location_id || '',
      });
    } else {
      form.reset({
        service_id: '',
        service_name: '',
        source_city: '',
        destination_city: '',
        max_drivers: 1,
        max_helpers: 0,
        no_of_seats: null,
        status: 'Active',
        scheduled_distance_gps: null,
        scheduled_distance_odometer: null,
        parking_location_id: canEditParkingLocation ? '' : (parkingLocationId || ''),
      });
    }
  }, [route, form.reset, isOpen, canEditParkingLocation, parkingLocationId]);

  const onSubmit = async (data: RouteFormData) => {
    setIsSubmitting(true);

    try {
      const routeData = {
        service_id: data.service_id,
        service_name: data.service_name,
        source_city: data.source_city,
        destination_city: data.destination_city,
        max_drivers: data.max_drivers,
        max_helpers: data.max_helpers,
        no_of_seats: data.no_of_seats,
        status: data.status,
        scheduled_distance_gps: data.scheduled_distance_gps,
        scheduled_distance_odometer: data.scheduled_distance_odometer,
        parking_location_id: data.parking_location_id,
      };

      if (isEditMode) {
        const { error } = await supabase
          .from('services')
          .update(routeData as ServiceUpdate)
          .eq('service_id', route!.service_id);
        if (error) throw error;
        toast.success('Route updated successfully!');
      } else {
        const { error } = await supabase
          .from('services')
          .insert(routeData as ServiceInsert);
        if (error) throw error;
        toast.success('Route created successfully!');
      }

      queryClient.invalidateQueries({ queryKey: ['services'] });
      onOpenChange(false);
    } catch (error: any) {
      toast.error(`Error: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b">
          <SheetTitle>{isEditMode ? 'Edit Route' : 'Create New Route'}</SheetTitle>
          <SheetDescription>
            {isEditMode ? 'Update the details of the existing route.' : 'Fill in the details to create a new route.'}
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form id="route-form" onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
              <h4 className="text-md font-semibold text-foreground">Basic Information</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={form.control} name="service_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Service ID *</FormLabel>
                    <FormControl>
                      <Input {...field} disabled={isEditMode} placeholder="e.g. BLR-HYD-001" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="service_name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Service Name *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Bangalore to Hyderabad Express" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="source_city" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Source City *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Bangalore" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="destination_city" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Destination City *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Hyderabad" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="status" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Active">Active</SelectItem>
                        <SelectItem value="Inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="parking_location_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Parking Location *</FormLabel>
                    <Select 
                      onValueChange={field.onChange} 
                      defaultValue={field.value}
                      disabled={!canEditParkingLocation}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select parking location" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Mehd_Hyd">Mehdipatnam, Hyderabad</SelectItem>
                        <SelectItem value="Miyapur_Hyd">Miyapur, Hyderabad</SelectItem>
                      </SelectContent>
                    </Select>
                    {!canEditParkingLocation && (
                      <p className="text-xs text-muted-foreground">
                        Only Admin and Fleet Manager can change parking location
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="no_of_seats" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Number of Seats</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} value={field.value ?? ''} placeholder="e.g. 40" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <h4 className="text-md font-semibold text-foreground pt-4">Staff Configuration</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={form.control} name="max_drivers" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max Drivers *</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} placeholder="e.g. 2" />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">Maximum number of drivers for this route</p>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="max_helpers" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max Helpers *</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} placeholder="e.g. 1" />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">Maximum number of helpers for this route</p>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <h4 className="text-md font-semibold text-foreground pt-4">Distance Information (Optional)</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={form.control} name="scheduled_distance_gps" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Scheduled Distance (GPS) - km</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} value={field.value ?? ''} placeholder="e.g. 560.5" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="scheduled_distance_odometer" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Scheduled Distance (Odometer) - km</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} value={field.value ?? ''} placeholder="e.g. 570.2" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </div>
          </form>
        </Form>
        <SheetFooter className="p-6 pt-4 border-t bg-background shrink-0">
          <SheetClose asChild>
            <Button type="button" variant="outline">Cancel</Button>
          </SheetClose>
          <Button type="submit" form="route-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export default RouteForm;