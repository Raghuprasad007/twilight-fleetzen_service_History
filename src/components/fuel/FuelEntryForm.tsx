
import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { DatePicker } from '@/components/ui/date-picker';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

import { Database, Tables } from '@/integrations/supabase/types';
import { FuelEntryWithVehicle } from '@/pages/FuelPage';

type Vehicle = Tables<'vehicles'>;
type FuelEntryStatus = Database['public']['Enums']['fuel_entry_status_enum'];

const formSchema = z.object({
  vehicle_number: z.string().min(1, 'Vehicle is required'),
  entry_datetime: z.date({ required_error: 'Entry date & time is required' }),
  odometer_reading: z.number().optional(),
  liters_filled: z.number().min(0.1, 'Liters filled must be greater than 0'),
  price_per_litre: z.number().min(0.01, 'Price per litre must be greater than 0'),
  fuel_source: z.enum(['Nayara', 'HPCL', 'Others', 'INDIAN OIL JADCHERLA']).default('Nayara'),
  is_full_tank: z.boolean().default(true),
  status: z.enum(['Pending', 'Processed', 'Error']).default('Pending'),
});

type FormData = z.infer<typeof formSchema>;

interface FuelEntryFormProps {
  onCancel: () => void;
  onSuccess: () => void;
  entryToEdit?: FuelEntryWithVehicle | null;
}

const fetchVehicles = async (): Promise<Vehicle[]> => {
  const { data, error } = await supabase
    .from('vehicles')
    .select('*')
    .eq('status', 'Active')
    .order('vehicle_number');

  if (error) throw new Error(error.message);
  return data;
};

const FuelEntryForm = ({ onCancel, onSuccess, entryToEdit }: FuelEntryFormProps) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [vehicleSearchOpen, setVehicleSearchOpen] = useState(false);

  const { data: vehicles, isLoading: vehiclesLoading } = useQuery({
    queryKey: ['vehicles_active'],
    queryFn: fetchVehicles,
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      vehicle_number: '',
      entry_datetime: new Date(),
      odometer_reading: undefined,
      liters_filled: 0,
      price_per_litre: 0,
      fuel_source: 'Nayara',
      is_full_tank: true,
      status: 'Pending',
    },
  });

  useEffect(() => {
    if (entryToEdit) {
      form.reset({
        vehicle_number: entryToEdit.vehicle_number,
        entry_datetime: new Date(entryToEdit.entry_datetime),
        odometer_reading: entryToEdit.odometer_reading || undefined,
        liters_filled: Number(entryToEdit.liters_filled),
        price_per_litre: Number(entryToEdit.price_per_litre) || 0,
        fuel_source: (entryToEdit as any).fuel_source || 'Nayara',
        is_full_tank: entryToEdit.is_full_tank,
        status: entryToEdit.status as FuelEntryStatus,
      });
    } else {
      form.reset({
        vehicle_number: '',
        entry_datetime: new Date(),
        odometer_reading: undefined,
        liters_filled: 0,
        price_per_litre: 0,
        fuel_source: 'Nayara',
        is_full_tank: true,
        status: 'Pending',
      });
    }
  }, [entryToEdit, form]);

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      if (entryToEdit) {
        // Update existing entry
        const { error } = await supabase
          .from('fuel_entries')
          .update({
            vehicle_number: data.vehicle_number,
            entry_datetime: data.entry_datetime.toISOString().slice(0, 19),
            odometer_reading: data.odometer_reading,
            liters_filled: data.liters_filled,
            price_per_litre: data.price_per_litre,
            fuel_source: data.fuel_source,
            is_full_tank: data.is_full_tank,
            status: data.status,
          })
          .eq('entry_id', entryToEdit.entry_id);

        if (error) throw error;
        toast({ title: 'Success', description: 'Fuel entry updated successfully' });
      } else {
        // Create new entry
        const { error } = await supabase
          .from('fuel_entries')
          .insert({
            vehicle_number: data.vehicle_number,
            entry_datetime: data.entry_datetime.toISOString().slice(0, 19),
            odometer_reading: data.odometer_reading,
            liters_filled: data.liters_filled,
            price_per_litre: data.price_per_litre,
            fuel_source: data.fuel_source,
            is_full_tank: data.is_full_tank,
            status: data.status,
          });

        if (error) throw error;
        toast({ title: 'Success', description: 'Fuel entry created successfully' });
      }

      queryClient.invalidateQueries({ queryKey: ['fuel_entries'] });
      onSuccess();
    } catch (error) {
      console.error('Error saving fuel entry:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save fuel entry',
        variant: 'destructive'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <SheetHeader className="px-6 py-4 border-b">
        <SheetTitle>{entryToEdit ? 'Edit Fuel Entry' : 'Add Fuel Entry'}</SheetTitle>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="vehicle_number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vehicle *</FormLabel>
                  <Popover open={vehicleSearchOpen} onOpenChange={setVehicleSearchOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={vehicleSearchOpen}
                          className="w-full justify-between"
                          disabled={vehiclesLoading}
                        >
                          {field.value
                            ? vehicles?.find((vehicle) => vehicle.vehicle_number === field.value)?.vehicle_number
                            : "Select a vehicle..."}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput placeholder="Search vehicles..." />
                        <CommandList>
                          <CommandEmpty>No vehicle found.</CommandEmpty>
                          <CommandGroup>
                            {vehicles?.map((vehicle) => (
                              <CommandItem
                                key={vehicle.vehicle_number}
                                value={vehicle.vehicle_number}
                                onSelect={() => {
                                  field.onChange(vehicle.vehicle_number);
                                  setVehicleSearchOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    field.value === vehicle.vehicle_number ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {vehicle.vehicle_number}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="entry_datetime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Entry Date & Time *</FormLabel>
                  <FormControl>
                    <DatePicker
                      date={field.value}
                      setDate={field.onChange}
                      showTime={true}
                      placeholderText="Select entry date & time"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="odometer_reading"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Odometer Reading</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="Enter odometer reading"
                      {...field}
                      onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="liters_filled"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Liters Filled *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.1"
                      placeholder="Liters Filled"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="price_per_litre"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Price per Litre *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Price per litre"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fuel_source"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fuel Source *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-background">
                      <SelectItem value="Nayara">Nayara</SelectItem>
                      <SelectItem value="HPCL">HPCL</SelectItem>
                      <SelectItem value="INDIAN OIL JADCHERLA">INDIAN OIL JADCHERLA</SelectItem>
                      <SelectItem value="Others">Others</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_full_tank"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <div className="flex flex-row items-start space-x-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel className="cursor-pointer">
                        Is this a full tank?
                      </FormLabel>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Please uncheck if fuel was filled in the middle of a trip.
                  </p>
                </FormItem>
              )}
            />

            {entryToEdit && (
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-background">
                        <SelectItem value="Pending">Pending</SelectItem>
                        <SelectItem value="Processed">Processed</SelectItem>
                        <SelectItem value="Error">Error</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </form>
        </Form>
      </div>

      <SheetFooter className="px-6 py-4 border-t mt-auto">
        <div className="flex gap-2 w-full">
          <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
            Cancel
          </Button>
          <Button
            type="submit"
            onClick={form.handleSubmit(onSubmit)}
            disabled={isSubmitting}
            className="flex-1"
          >
            {isSubmitting ? 'Saving...' : 'Save Entry'}
          </Button>
        </div>
      </SheetFooter>
    </div>
  );
};

export default FuelEntryForm;
