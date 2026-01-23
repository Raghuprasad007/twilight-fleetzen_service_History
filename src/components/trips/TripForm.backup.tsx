import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DatePicker } from '@/components/ui/date-picker';
import { SheetHeader, SheetTitle, SheetDescription, SheetFooter, SheetClose } from '@/components/ui/sheet';
import { toast } from 'sonner';
import { Tables, Constants } from '@/integrations/supabase/types';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useFieldArray } from "react-hook-form";
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { format } from 'date-fns';
import { useEnums } from '@/contexts/EnumContext';
import { useAuth } from '@/contexts/AuthContext';

type Service = Tables<'services'>;
type Vehicle = Tables<'vehicles'>;
type Driver = Tables<'drivers'>;

const formSchema = z.object({
  service_id: z.string().min(1, 'Service is required'),
  vehicle_number: z.string().min(1, 'Vehicle is required'),
  departure_datetime: z.date({ required_error: "Departure date is required." }),
  trip_status: z.enum(Constants.public.Enums.trip_status_enum),
  driver_slots: z.array(z.object({
    driver_id: z.string().nullable().optional()
  })),

  // Post-trip fields
  arrival_datetime: z.date().optional().nullable(),
  start_odometer: z.coerce.number().int().gte(0).optional().nullable(),
  end_odometer: z.coerce.number().int().gte(0).optional().nullable(),
  seats_booked: z.coerce.number().int().gte(0).optional().nullable(),
  total_revenue: z.coerce.number().gte(0).optional().nullable(),

  // Exception fields (saved to trip_events only)
  exception_reason: z.string().optional(),
  payment_decision: z.string().optional(),
  notes: z.string().optional(),
}).refine(data => {
    if (data.end_odometer != null && data.start_odometer != null) {
        return data.end_odometer >= data.start_odometer;
    }
    return true;
}, {
    message: "End odometer must be greater than or equal to start odometer.",
    path: ["end_odometer"],
}).refine(data => {
    if (data.trip_status === 'Cancelled' || data.trip_status === 'Breakdown') {
        return !!data.exception_reason && !!data.payment_decision && !!data.notes && data.notes.trim().length > 0;
    }
    return true;
}, {
    message: "Reason, payment decision and notes are required for exceptions.",
    path: ["payment_decision"],
});

const fetchFormData = async () => {
  const servicesPromise = supabase.from('services').select('service_id, service_name, max_drivers').eq('status', 'Active').order('service_id');
  const vehiclesPromise = supabase.from('vehicles').select('vehicle_number, make_model').eq('status', 'Active');
  const driversPromise = supabase.from('drivers').select('driver_id, full_name').eq('status', 'Active');

  const [servicesRes, vehiclesRes, driversRes] = await Promise.all([servicesPromise, vehiclesPromise, driversPromise]);

  if (servicesRes.error) throw new Error(servicesRes.error.message);
  if (vehiclesRes.error) throw new Error(vehiclesRes.error.message);
  if (driversRes.error) throw new Error(driversRes.error.message);
  
  return { services: servicesRes.data, vehicles: vehiclesRes.data, drivers: driversRes.data };
};

const fetchCancellationRule = async (reason: string) => {
  if (!reason) return null;
  const { data, error } = await (supabase as any)
    .from('dpay_cancellation_rules' as any)
    .select('default_payment_decision')
    .eq('reason', reason)
    .single();
  if (error) throw new Error(error.message);
  return data as { default_payment_decision: string } | null;
};

const fetchBreakdownRule = async (reason: string) => {
  if (!reason) return null;
  const { data, error } = await (supabase as any)
    .from('dpay_breakdown_rules' as any)
    .select('default_payment_decision')
    .eq('reason', reason)
    .single();
  if (error) throw new Error(error.message);
  return data as { default_payment_decision: string } | null;
};

interface TripFormProps {
  onCancel: () => void;
  onSuccess: () => void;
  tripToEdit: any | null;
}

// Normalization function for trip_drivers
function normalizeTripDrivers(trip_drivers: any[] = []) {
  if (!trip_drivers || !Array.isArray(trip_drivers)) {
    console.log("Empty or invalid trip_drivers:", trip_drivers);
    return [];
  }
  
  console.log("Trip drivers structure:", JSON.stringify(trip_drivers, null, 2));
  
  return trip_drivers.map(td => {
    // Handle different possible structures
    if (td.driver && td.driver.driver_id) {
      return { driver_id: td.driver.driver_id };
    }
    if (td.driver_id) {
      return { driver_id: td.driver_id };
    }
    const driver = td.drivers || td.driver || {};
    return { driver_id: driver.driver_id || "" };
  });
}

const TripForm = ({ onCancel, onSuccess, tripToEdit }: TripFormProps) => {
  const queryClient = useQueryClient();
  const { enums } = useEnums();
  const { user } = useAuth();
  const { data: formData, isLoading: isFormDataLoading } = useQuery({ queryKey: ['tripFormData'], queryFn: fetchFormData });
  
  // Store the original driver slots to preserve them during form initialization
  const [originalDriverSlots, setOriginalDriverSlots] = React.useState<any[]>([]);

  const [servicePopoverOpen, setServicePopoverOpen] = React.useState(false);
  const [vehiclePopoverOpen, setVehiclePopoverOpen] = React.useState(false);
  
  // Initialize original driver slots when tripToEdit changes
  React.useEffect(() => {
    if (tripToEdit && tripToEdit.trip_drivers) {
      console.log("Trip to edit:", JSON.stringify(tripToEdit, null, 2));
      const normalizedDrivers = normalizeTripDrivers(tripToEdit.trip_drivers);
      setOriginalDriverSlots(normalizedDrivers);
      console.log("Original driver slots set to:", normalizedDrivers);
    } else {
      setOriginalDriverSlots([]);
    }
  }, [tripToEdit]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      service_id: tripToEdit?.service_id || '',
      vehicle_number: tripToEdit?.vehicle_number || '',
      departure_datetime: tripToEdit ? new Date(tripToEdit.departure_datetime) : new Date(),
      trip_status: tripToEdit?.trip_status || 'Scheduled',
      driver_slots: [], // Initialize empty, we'll set this after form is created
      arrival_datetime: tripToEdit?.arrival_datetime ? new Date(tripToEdit.arrival_datetime) : undefined,
      start_odometer: tripToEdit?.start_odometer ?? undefined,
      end_odometer: tripToEdit?.end_odometer ?? undefined,
      seats_booked: tripToEdit?.seats_booked ?? undefined,
      total_revenue: tripToEdit?.total_revenue ?? undefined,
      exception_reason: undefined,
      payment_decision: undefined,
      notes: '',
    },
  });
  
  const { fields, replace } = useFieldArray({ control: form.control, name: "driver_slots" });
  const selectedServiceId = form.watch('service_id');
  const watchedTripStatus = form.watch('trip_status');
  const watchedExceptionReason = form.watch('exception_reason');

  // Set driver slots when form and original driver slots are ready
  React.useEffect(() => {
    if (originalDriverSlots.length > 0) {
      console.log("Setting driver slots from original:", originalDriverSlots);
      form.setValue('driver_slots', originalDriverSlots);
    }
  }, [originalDriverSlots, form]);

  // Smart default for payment decision when reason changes
  useQuery({
    queryKey: ['exception-default', watchedTripStatus, watchedExceptionReason],
    queryFn: async () => {
      if (!watchedExceptionReason) return null;
      if (watchedTripStatus === 'Cancelled') return await fetchCancellationRule(watchedExceptionReason);
      if (watchedTripStatus === 'Breakdown') return await fetchBreakdownRule(watchedExceptionReason);
      return null;
    },
    enabled: (watchedTripStatus === 'Cancelled' || watchedTripStatus === 'Breakdown') && !!watchedExceptionReason,
    onSuccess: (data: any) => {
      if (data?.default_payment_decision) {
        form.setValue('payment_decision', data.default_payment_decision);
      }
    }
  } as any);

  // This effect handles initializing and updating driver slots based on service selection
  React.useEffect(() => {
    if (!selectedServiceId || !formData?.services) {
      return;
    }
    
    const service = formData.services.find(s => s.service_id === selectedServiceId);
    const maxDrivers = service?.max_drivers || 0;
    
    // Get current driver slots
    const currentDrivers = form.getValues('driver_slots');
    console.log("Current drivers:", currentDrivers);
    
    // If we have original driver slots and this is the initial service selection
    if (originalDriverSlots.length > 0 && currentDrivers.length === 0) {
      // Use original driver slots but limit to max drivers
      const initialSlots = originalDriverSlots.slice(0, maxDrivers);
      console.log("Using original driver slots:", initialSlots);
      
      // If we need more slots than we have, add empty ones
      if (initialSlots.length < maxDrivers) {
        const additionalSlots = Array.from(
          { length: maxDrivers - initialSlots.length }, 
          () => ({ driver_id: '' })
        );
        const combinedSlots = [...initialSlots, ...additionalSlots];
        console.log("Combined slots:", combinedSlots);
        replace(combinedSlots);
      } else {
        replace(initialSlots);
      }
    } 
    // If the number of slots doesn't match max drivers, adjust
    else if (maxDrivers !== currentDrivers.length) {
      console.log(`Adjusting slots: current=${currentDrivers.length}, max=${maxDrivers}`);
      
      // Create new fields array preserving existing driver assignments
      const newFields = Array.from({ length: maxDrivers }, (_, i) => {
        return currentDrivers[i] || { driver_id: '' };
      });
      
      console.log("New fields to replace:", newFields);
      replace(newFields);
    }
  }, [selectedServiceId, formData?.services, replace, form, originalDriverSlots]);

  const mutation = useMutation({
    mutationFn: async (values: z.infer<typeof formSchema>) => {
      const driverSlots = values.driver_slots; // array keeps slot order

      // Build payload for RPC
      const payload: any = {
        trip: {
          trip_id: tripToEdit ? tripToEdit.trip_id : `${values.service_id}_${format(values.departure_datetime, 'yyyyMMdd')}`,
          service_id: values.service_id,
          vehicle_number: values.vehicle_number,
          departure_datetime: values.departure_datetime.toISOString(),
          trip_status: values.trip_status,
          arrival_datetime: values.arrival_datetime ? values.arrival_datetime.toISOString() : null,
          start_odometer: values.start_odometer ?? null,
          end_odometer: values.end_odometer ?? null,
          seats_booked: values.seats_booked ?? null,
          total_revenue: values.total_revenue ?? null,
        },
        trip_drivers: driverSlots.map((slot, idx) => ({ driver_id: slot.driver_id ?? null, slot_number: idx + 1 })),
        trip_events: (values.trip_status === 'Cancelled' || values.trip_status === 'Breakdown') && values.exception_reason && values.payment_decision && values.notes
          ? [{
              event_type: values.trip_status === 'Cancelled' ? 'Cancellation' : 'Breakdown',
              reason: values.exception_reason,
              notes: values.notes,
              payment_decision: values.payment_decision as any,
              created_by_admin_id: user?.id || null,
            }]
          : [],
      };

      const { data, error } = await (supabase as any).rpc('upsert_trip_with_related', {
        p_trip: payload.trip,
        p_trip_drivers: payload.trip_drivers,
        p_trip_events: payload.trip_events,
      });

      if (error) throw error;
      if (!data) throw new Error('No data returned from upsert_trip_with_related');

      return data;
    },
    onSuccess: () => {
      toast.success(tripToEdit ? 'Trip updated successfully!' : 'Trip created successfully!');
      queryClient.invalidateQueries({ queryKey: ['trips'] });
      onSuccess();
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    mutation.mutate(values);
  };

  if (isFormDataLoading) {
    return <div className="flex justify-center items-center h-full"><Loader2 className="h-8 w-8 animate-spin" /></div>
  }

  return (
    <>
      <SheetHeader className="px-6 pt-6 flex-shrink-0">
        <SheetTitle>{tripToEdit ? 'Edit Trip' : 'Create New Trip'}</SheetTitle>
        <SheetDescription>
          {tripToEdit ? 'Update the details of the existing trip.' : 'Fill in the details to schedule a new trip.'}
        </SheetDescription>
      </SheetHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col flex-grow overflow-hidden">
          <ScrollArea className="flex-grow px-6">
              <div className="space-y-6 py-6">
                <FormField
                  control={form.control}
                  name="service_id"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Service / Route</FormLabel>
                      <Popover open={servicePopoverOpen} onOpenChange={setServicePopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              <span className="truncate">
                                {field.value
                                  ? formData?.services.find(s => s.service_id === field.value)?.service_name
                                  : "Select a service"}
                              </span>
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                            <CommandInput placeholder="Search service..." />
                            <CommandEmpty>No service found.</CommandEmpty>
                            <CommandList>
                              <CommandGroup>
                                {formData?.services.map((service: Service) => (
                                  <CommandItem
                                    value={service.service_name}
                                    key={service.service_id}
                                    onSelect={() => {
                                      field.onChange(service.service_id);
                                      setServicePopoverOpen(false);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        field.value === service.service_id
                                          ? "opacity-100"
                                          : "opacity-0"
                                      )}
                                    />
                                    {service.service_name}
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
                  name="vehicle_number"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Vehicle</FormLabel>
                      <Popover open={vehiclePopoverOpen} onOpenChange={setVehiclePopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              <span className="truncate">
                                {field.value
                                  ? `${field.value}`
                                  : "Select a vehicle"}
                              </span>
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                            <CommandInput placeholder="Search vehicle..." />
                            <CommandEmpty>No vehicle found.</CommandEmpty>
                            <CommandList>
                              <CommandGroup>
                                {formData?.vehicles.map((vehicle: Vehicle) => (
                                  <CommandItem
                                    value={`${vehicle.vehicle_number}`}
                                    key={vehicle.vehicle_number}
                                    onSelect={() => {
                                      field.onChange(vehicle.vehicle_number);
                                      setVehiclePopoverOpen(false);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        field.value === vehicle.vehicle_number
                                          ? "opacity-100"
                                          : "opacity-0"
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
                <div className="space-y-4">
                  {fields.map((item, index) => (
                    <FormField
                      key={item.id}
                      control={form.control}
                      name={`driver_slots.${index}.driver_id`}
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Driver {index + 1}</FormLabel>
                            <Popover>
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    role="combobox"
                                    className={cn(
                                      "w-full justify-between",
                                      !field.value && "text-muted-foreground"
                                    )}
                                  >
                                    <span className="truncate">
                                    {field.value
                                      ? formData?.drivers.find(d => d.driver_id === field.value)?.full_name
                                      : `Select Driver ${index + 1}`}
                                    </span>
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                <Command>
                                  <CommandInput placeholder="Search driver..." />
                                  <CommandEmpty>No driver found.</CommandEmpty>
                                  <CommandList>
                                    <CommandGroup>
                                      {/* Clear selection option */}
                                      <CommandItem value="__none__" key="__none__" onSelect={() => { field.onChange(null); }}>
                                        <span className="italic text-muted-foreground">None</span>
                                      </CommandItem>
                                      {(formData?.drivers || []).map((driver: Driver) => (
                                        <CommandItem
                                          value={driver.full_name}
                                          key={driver.driver_id}
                                          onSelect={() => { field.onChange(field.value === driver.driver_id ? null : driver.driver_id); }}
                                        >
                                          <Check
                                            className={cn(
                                              "mr-2 h-4 w-4",
                                              field.value === driver.driver_id
                                                ? "opacity-100"
                                                : "opacity-0"
                                            )}
                                          />
                                          {driver.full_name}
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
                  ))}
                  {form.formState.errors.driver_slots && (
                     <p className="text-sm font-medium text-destructive">{form.formState.errors.driver_slots.root?.message}</p>
                  )}
                </div>

                <FormField
                  control={form.control}
                  name="departure_datetime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Departure Date & Time</FormLabel>
                      <DatePicker date={field.value} setDate={field.onChange} placeholderText="Select departure date" />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="trip_status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger><SelectValue placeholder="Select a status" /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Constants.public.Enums.trip_status_enum.map(status => (
                            <SelectItem key={status} value={status}>{status}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Exception Details (for Cancelled or Breakdown) */}
                {(watchedTripStatus === 'Cancelled' || watchedTripStatus === 'Breakdown') && (
                  <div className="space-y-4 p-4 border rounded-lg bg-red-50/30">
                    <h3 className="text-lg font-medium text-red-900">Exception Details</h3>

                    {/* Reason */}
                    <FormField
                      control={form.control}
                      name="exception_reason"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Reason</FormLabel>
                          <Select onValueChange={(v) => field.onChange(v)} value={field.value as string | undefined}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder={watchedTripStatus === 'Cancelled' ? 'Select cancellation reason' : 'Select breakdown reason'} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {(watchedTripStatus === 'Cancelled'
                                ? (enums.trip_cancellation_reason_enum || [])
                                : (enums.trip_breakdown_reason_enum || ['ACCIDENT','MECHANICAL_FAILURE','OTHERS'])
                              ).map((reason: string) => (
                                <SelectItem key={reason} value={reason}>{reason}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Payment Decision */}
                    <FormField
                      control={form.control}
                      name="payment_decision"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Payment Decision</FormLabel>
                          <Select onValueChange={(v) => field.onChange(v)} value={field.value as string | undefined}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select payment decision" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {(enums.dpay_payment_decision_enum || ['NO_PAYMENT','ONLY_HALT_BATTA','FULL_PAYMENT']).map((opt: string) => (
                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Notes */}
                    <FormField
                      control={form.control}
                      name="notes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Notes / Explanation</FormLabel>
                          <FormControl>
                            <Textarea placeholder={`Provide details for this ${watchedTripStatus.toLowerCase()}...`} className="min-h-[80px]" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {tripToEdit && (
                  <div className="space-y-6 pt-4 border-t">
                    <h3 className="text-lg font-medium">Post-Trip Details</h3>
                    <FormField
                      control={form.control}
                      name="arrival_datetime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Arrival Date & Time</FormLabel>
                           <DatePicker date={field.value ?? undefined} setDate={field.onChange} placeholderText="Select arrival date" />
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="start_odometer"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Start Odometer (km)</FormLabel>
                            <FormControl>
                              <Input type="number" placeholder="e.g. 12345" {...field} value={field.value ?? ''} className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="end_odometer"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>End Odometer (km)</FormLabel>
                            <FormControl>
                              <Input type="number" placeholder="e.g. 12845" {...field} value={field.value ?? ''} className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="seats_booked"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Seats Booked</FormLabel>
                            <FormControl>
                              <Input type="number" placeholder="e.g. 35" {...field} value={field.value ?? ''} className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="total_revenue"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Total Revenue (₹)</FormLabel>
                            <FormControl>
                              <Input type="number" placeholder="e.g. 15000" {...field} value={field.value ?? ''} className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                )}
              </div>
          </ScrollArea>
          <SheetFooter className="px-6 py-4 border-t mt-auto flex-shrink-0">
            <SheetClose asChild>
              <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
            </SheetClose>
            <Button type="submit" disabled={mutation.isPending || isFormDataLoading}>
              {(mutation.isPending || isFormDataLoading) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {tripToEdit ? 'Save Changes' : 'Create Trip'}
            </Button>
          </SheetFooter>
        </form>
      </Form>
    </>
  );
};

export default TripForm;