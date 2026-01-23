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
import { Tables } from '@/integrations/supabase/types';

// Define the payload type inline since it's not in the generated types
type UpsertTripPayload = {
  trip: {
    trip_id: string;
    service_id?: string;
    vehicle_number?: string;
    departure_datetime?: string;
    trip_status?: "Scheduled" | "In-Progress" | "Completed" | "Cancelled" | "Breakdown";
    arrival_datetime?: string | null;
    start_odometer?: number | null;
    end_odometer?: number | null;
    seats_booked?: number | null;
    total_revenue?: number | null;
  };
  trip_staff_assignments: Array<{
    staff_id: string | null;
    staff_type: 'Driver' | 'Helper';
    slot_number: number;
  }>;
  trip_events: Array<{
    event_type: 'Cancellation' | 'Breakdown';
    reason: string;
    notes: string | null;
    payment_decision: 'NO_PAYMENT' | 'ONLY_HALT_BATTA' | 'FULL_PAYMENT';
    event_timestamp?: string;
    created_by_admin_id?: string | null;
  }>;
};
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, ChevronsUpDown, Loader2, Users } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useFieldArray } from "react-hook-form";
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { format } from 'date-fns';
import { useEnums } from '@/contexts/EnumContext';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';

type Service = Tables<'services'> & { max_helpers?: number };
type Vehicle = Tables<'vehicles'>;
type Driver = Tables<'drivers'>;
type Helper = {
  helper_id: string;
  full_name: string;
  status: string;
};

const formSchema = z.object({
  service_id: z.string().min(1, 'Service is required'),
  vehicle_number: z.string().min(1, 'Vehicle is required'),
  departure_datetime: z.date({ required_error: "Departure date is required." }),
  trip_status: z.enum(["Scheduled", "In-Progress", "Completed", "Cancelled", "Breakdown"]),
  driver_slots: z.array(z.object({
    driver_id: z.string().nullable().optional()
  })),
  helper_slots: z.array(z.object({
    helper_id: z.string().nullable().optional()
  })),

  // Post-trip fields
  arrival_datetime: z.date().optional().nullable(),
  start_odometer: z.coerce.number().int().gte(0).optional().nullable(),
  end_odometer: z.coerce.number().int().gte(0).optional().nullable(),
  seats_booked: z.coerce.number().int().gte(0).optional().nullable(),
  total_revenue: z.coerce.number().gte(0).optional().nullable(),

  // Exception fields (saved to trip_events only)
  exception_reason: z.string().optional().nullable(),
  payment_decision: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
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
    return !!data.exception_reason && !!data.payment_decision && !!data.notes && (data.notes as string).trim().length > 0;
  }
  return true;
}, {
  message: "Reason, payment decision and notes are required for exceptions.",
  path: ["payment_decision"],
});

const fetchFormData = async () => {
  const servicesPromise = supabase.from('services').select('service_id, service_name, max_drivers, max_helpers').eq('status', 'Active').order('service_id');
  const vehiclesPromise = supabase.from('vehicles').select('vehicle_number, make_model, status').in('status', ['Active', 'Accident']);
  const driversPromise = supabase.from('drivers').select('driver_id, full_name').eq('status', 'Active');
  const helpersPromise = supabase.from('helpers').select('helper_id, full_name').eq('status', 'Active');

  const [servicesRes, vehiclesRes, driversRes, helpersRes] = await Promise.all([servicesPromise, vehiclesPromise, driversPromise, helpersPromise]);

  if (servicesRes.error) throw new Error(servicesRes.error.message);
  if (vehiclesRes.error) throw new Error(vehiclesRes.error.message);
  if (driversRes.error) throw new Error(driversRes.error.message);
  if (helpersRes.error) throw new Error(helpersRes.error.message);

  return {
    services: servicesRes.data,
    vehicles: vehiclesRes.data,
    drivers: driversRes.data,
    helpers: helpersRes.data
  };
};

const fetchCancellationRule = async (reason: string) => {
  if (!reason) return null;
  const { data, error } = await (supabase as any)
    .from('dpay_cancellation_rules' as any)
    .select('default_payment_decision')
    .eq('reason', reason)
    .single();
  if (error) return null;
  return data as { default_payment_decision: string } | null;
};

const fetchBreakdownRule = async (reason: string) => {
  if (!reason) return null;
  const { data, error } = await (supabase as any)
    .from('dpay_breakdown_rules' as any)
    .select('default_payment_decision')
    .eq('reason', reason)
    .single();
  if (error) return null;
  return data as { default_payment_decision: string } | null;
};

interface TripFormProps {
  onCancel: () => void;
  onSuccess: () => void;
  tripToEdit: any | null;
}

// Normalization function for trip_staff_assignments 
function normalizeTripStaff(trip_staff_assignments: any[] = []) {
  const normalizedDrivers = trip_staff_assignments
    .filter(assignment => assignment.staff_type === 'Driver')
    .map(assignment => {
      return {
        driver_id: assignment.staff_id,
        slot_number: assignment.slot_number || 1
      };
    });

  const normalizedHelpers = trip_staff_assignments
    .filter(assignment => assignment.staff_type === 'Helper')
    .map(assignment => {
      return {
        helper_id: assignment.staff_id,
        slot_number: assignment.slot_number || 1
      };
    });

  return { normalizedDrivers, normalizedHelpers };
}

const TripForm = ({ onCancel, onSuccess, tripToEdit }: TripFormProps) => {
  const queryClient = useQueryClient();
  const { enums } = useEnums();
  const { user } = useAuth();
  const { data: formData, isLoading: isFormDataLoading } = useQuery({ queryKey: ['tripFormData'], queryFn: fetchFormData });

  // Fetch exception details for trips with Cancellation/Breakdown status
  const { data: exceptionDetails, isLoading: isLoadingExceptionDetails } = useQuery({
    queryKey: ['tripExceptionDetails', tripToEdit?.trip_id],
    queryFn: async () => {
      if (!tripToEdit?.trip_id || (tripToEdit?.trip_status !== 'Cancelled' && tripToEdit?.trip_status !== 'Breakdown')) {
        return null;
      }
      
      const { data, error } = await (supabase as any)
        .from('trip_events')
        .select('event_type, reason, payment_decision, notes, event_timestamp')
        .eq('trip_id', tripToEdit.trip_id)
        .in('event_type', ['Cancellation', 'Breakdown'])
        .order('event_timestamp', { ascending: false })
        .limit(1)
        .single();
      
      if (error && error.code !== 'PGRST116') { // PGRST116 is "not found" error
        console.error('Error fetching exception details:', error);
        return null;
      }
      
      return data;
    },
    enabled: !!tripToEdit?.trip_id && (tripToEdit?.trip_status === 'Cancelled' || tripToEdit?.trip_status === 'Breakdown')
  });

  const [originalDriverSlots, setOriginalDriverSlots] = React.useState<any[]>([]);
  const [originalHelperSlots, setOriginalHelperSlots] = React.useState<any[]>([]);

  const [servicePopoverOpen, setServicePopoverOpen] = React.useState(false);
  const [vehiclePopoverOpen, setVehiclePopoverOpen] = React.useState(false);
  const [driverPopoverOpen, setDriverPopoverOpen] = React.useState<boolean[]>([]);
  const [helperPopoverOpen, setHelperPopoverOpen] = React.useState<boolean[]>([]);

  React.useEffect(() => {
    if (tripToEdit) {
      const trip_staff_assignments = tripToEdit.trip_staff_assignments || [];

      const { normalizedDrivers, normalizedHelpers } = normalizeTripStaff(trip_staff_assignments);
      setOriginalDriverSlots(normalizedDrivers);
      setOriginalHelperSlots(normalizedHelpers);
    } else {
      setOriginalDriverSlots([]);
      setOriginalHelperSlots([]);
    }
  }, [tripToEdit]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      service_id: tripToEdit?.service_id || '',
      vehicle_number: tripToEdit?.vehicle_number || '',
      departure_datetime: tripToEdit ? new Date(tripToEdit.departure_datetime) : new Date(),
      trip_status: tripToEdit?.trip_status || 'Scheduled',
      driver_slots: [],
      helper_slots: [],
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

  // Update form with exception details when they are loaded
  React.useEffect(() => {
    if (exceptionDetails && (tripToEdit?.trip_status === 'Cancelled' || tripToEdit?.trip_status === 'Breakdown')) {
      form.setValue('exception_reason', (exceptionDetails as any).reason || '');
      form.setValue('payment_decision', (exceptionDetails as any).payment_decision || '');
      form.setValue('notes', (exceptionDetails as any).notes || '');
    }
  }, [exceptionDetails, tripToEdit?.trip_status, form]);

  const { fields: driverFields, replace: replaceDrivers } = useFieldArray({ control: form.control, name: "driver_slots" });
  const { fields: helperFields, replace: replaceHelpers } = useFieldArray({ control: form.control, name: "helper_slots" });

  const selectedServiceId = form.watch('service_id');
  const watchedTripStatus = form.watch('trip_status');
  const watchedExceptionReason = form.watch('exception_reason');

  // Set initial slots when original slots are ready
  React.useEffect(() => {
    if (originalDriverSlots.length > 0) {
      form.setValue('driver_slots', originalDriverSlots);
    }
    if (originalHelperSlots.length > 0) {
      form.setValue('helper_slots', originalHelperSlots);
    }
  }, [originalDriverSlots, originalHelperSlots, form]);

  // Initialize popover state arrays when fields change
  React.useEffect(() => {
    setDriverPopoverOpen(new Array(driverFields.length).fill(false));
  }, [driverFields.length]);

  React.useEffect(() => {
    setHelperPopoverOpen(new Array(helperFields.length).fill(false));
  }, [helperFields.length]);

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

  // Handle driver and helper slots based on service selection
  React.useEffect(() => {
    if (!selectedServiceId || !formData?.services) {
      return;
    }

    const service = formData.services.find((s: Service) => s.service_id === selectedServiceId);
    const maxDrivers = service?.max_drivers || 0;
    const maxHelpers = service?.max_helpers || 0;

    const currentDrivers = form.getValues('driver_slots');
    const currentHelpers = form.getValues('helper_slots');

    // Initialize drivers
    if (originalDriverSlots.length > 0 && currentDrivers.length === 0) {
      const initialDriverSlots = originalDriverSlots.slice(0, maxDrivers);
      if (initialDriverSlots.length < maxDrivers) {
        const additionalSlots = Array.from(
          { length: maxDrivers - initialDriverSlots.length },
          () => ({ driver_id: '' })
        );
        replaceDrivers([...initialDriverSlots, ...additionalSlots]);
      } else {
        replaceDrivers(initialDriverSlots);
      }
    } else if (maxDrivers !== currentDrivers.length) {
      const newDriverFields = Array.from({ length: maxDrivers }, (_, i) => {
        return currentDrivers[i] || { driver_id: '' };
      });
      replaceDrivers(newDriverFields);
    }

    // Initialize helpers
    if (originalHelperSlots.length > 0 && currentHelpers.length === 0) {
      const initialHelperSlots = originalHelperSlots.slice(0, maxHelpers);
      if (initialHelperSlots.length < maxHelpers) {
        const additionalSlots = Array.from(
          { length: maxHelpers - initialHelperSlots.length },
          () => ({ helper_id: '' })
        );
        replaceHelpers([...initialHelperSlots, ...additionalSlots]);
      } else {
        replaceHelpers(initialHelperSlots);
      }
    } else if (maxHelpers !== currentHelpers.length) {
      const newHelperFields = Array.from({ length: maxHelpers }, (_, i) => {
        return currentHelpers[i] || { helper_id: '' };
      });
      replaceHelpers(newHelperFields);
    }
  }, [selectedServiceId, formData?.services, replaceDrivers, replaceHelpers, form, originalDriverSlots, originalHelperSlots]);

  const mutation = useMutation({
    mutationFn: async (values: z.infer<typeof formSchema>) => {
      const driverSlots = values.driver_slots;
      const helperSlots = values.helper_slots;
      type trip_event_type_enum = 'Cancellation' | 'Breakdown';

             // For Cancelled/Breakdown trips, we need to handle the race condition with the trigger
       // The trigger fires when trip_status changes, but it needs the trip_events row to exist first
       const hasExceptionDetails = (values.trip_status === 'Cancelled' || values.trip_status === 'Breakdown')
         && values.exception_reason && values.payment_decision && values.notes;

       // Build payload for RPC - handles both drivers and helpers via trip_staff_assignments
       const payload: UpsertTripPayload = {
         trip: {
           trip_id: tripToEdit ? tripToEdit.trip_id : `${values.service_id}_${format(values.departure_datetime, 'yyyyMMdd')}`,
           service_id: values.service_id,
           vehicle_number: values.vehicle_number,
                       departure_datetime: values.departure_datetime.toISOString().slice(0, 19),
            trip_status: values.trip_status,
            arrival_datetime: values.arrival_datetime ? values.arrival_datetime.toISOString().slice(0, 19) : null,
           start_odometer: values.start_odometer ?? null,
           end_odometer: values.end_odometer ?? null,
           seats_booked: values.seats_booked ?? null,
           total_revenue: values.total_revenue ?? null,
         },
         trip_staff_assignments: [
           // Add drivers as staff assignments
           ...driverSlots.map((slot, idx) => ({
             staff_id: slot.driver_id ?? null,
             staff_type: 'Driver' as const,
             slot_number: idx + 1
           })).filter(assignment => assignment.staff_id),
           // Add helpers as staff assignments
           ...helperSlots.map((slot, idx) => ({
             staff_id: slot.helper_id ?? null,
             staff_type: 'Helper' as const,
             slot_number: idx + 1
           })).filter(slot => slot.staff_id)
         ],
         trip_events: hasExceptionDetails
           ? [{
             event_type: (values.trip_status === 'Cancelled' ? 'Cancellation' : 'Breakdown'),
             reason: values.exception_reason as string,
             notes: values.notes as string,
             payment_decision: values.payment_decision as 'NO_PAYMENT' | 'ONLY_HALT_BATTA' | 'FULL_PAYMENT',
              created_by_admin_id: user?.id || null,
           }]
           : [],
       };

                           // Handle race condition for Cancelled/Breakdown trips
              if (hasExceptionDetails && (values.trip_status === 'Cancelled' || values.trip_status === 'Breakdown')) {
                console.log('Handling Cancelled/Breakdown trip with exception details...');
                
                // Step 1: Create trip with original status (so trigger doesn't fire)
                const originalStatus = tripToEdit?.trip_status || 'Scheduled';
                const tripWithOriginalStatus = {
                  ...payload.trip,
                  trip_status: originalStatus
                };
                
                                 // Step 2: Insert trip with original status
                 const { data: tripData, error: tripError } = await supabase
                   .from('trips')
                   .upsert({
                     ...tripWithOriginalStatus,
                     departure_datetime: values.departure_datetime.toISOString().slice(0, 19),
                     service_id: values.service_id,
                     vehicle_number: values.vehicle_number,
                   })
                   .select()
                   .single();
                
                if (tripError) throw tripError;
                
                // Step 3: Insert staff assignments
                if (payload.trip_staff_assignments.length > 0) {
                  const staffAssignmentsWithTripId = payload.trip_staff_assignments.map(assignment => ({
                    ...assignment,
                    trip_id: payload.trip.trip_id
                  }));
                  
                  const { error: staffError } = await supabase
                    .from('trip_staff_assignments')
                    .upsert(staffAssignmentsWithTripId);
                  
                  if (staffError) throw staffError;
                }
                
                // Step 4: Insert trip_events BEFORE changing status (so trigger sees correct payment decision)
                if (payload.trip_events.length > 0) {
                  const eventsWithTripId = payload.trip_events.map(event => ({
                    ...event,
                    trip_id: payload.trip.trip_id
                  }));
                  
                  const { error: eventsError } = await supabase
                    .from('trip_events')
                    .insert(eventsWithTripId);
                  
                  if (eventsError) throw eventsError;
                }
                
                // Step 5: Update trip status to Cancelled/Breakdown (trigger fires and sees correct payment decision)
                const { error: statusUpdateError } = await supabase
                  .from('trips')
                  .update({ trip_status: values.trip_status })
                  .eq('trip_id', payload.trip.trip_id);
                
                if (statusUpdateError) throw statusUpdateError;
                
                return tripData;
              } else {
                // Normal flow for other trip statuses
                try {
                  const { data, error } = await (supabase as any).rpc('upsert_trip_with_staff', {
                    p_trip: payload.trip,
                    p_trip_staff_assignments: payload.trip_staff_assignments,
                    p_trip_events: payload.trip_events.map(event => ({
                      ...event,
                      event_type: event.event_type as any,
                    })),
                  });

                  if (error) {
                    // If it's a foreign key constraint violation, try manual insertion
                    if (error.message && error.message.includes('trip_drivers_trip_id_fkey')) {
                      console.warn('Foreign key constraint violation, trying manual insertion...');
                      
                                             // Manual fallback: Insert trip first, then staff assignments
                       const { data: tripData, error: tripError } = await supabase
                         .from('trips')
                         .upsert({
                           ...payload.trip,
                           departure_datetime: values.departure_datetime.toISOString().slice(0, 19),
                           service_id: values.service_id,
                           vehicle_number: values.vehicle_number,
                         })
                         .select()
                         .single();
                      
                      if (tripError) throw tripError;
                      
                      // Insert staff assignments
                      if (payload.trip_staff_assignments.length > 0) {
                        const staffAssignmentsWithTripId = payload.trip_staff_assignments.map(assignment => ({
                          ...assignment,
                          trip_id: payload.trip.trip_id
                        }));
                        
                        const { error: staffError } = await supabase
                          .from('trip_staff_assignments')
                          .upsert(staffAssignmentsWithTripId);
                        
                        if (staffError) throw staffError;
                      }
                      
                      // Insert trip events if any
                      if (payload.trip_events.length > 0) {
                        const eventsWithTripId = payload.trip_events.map(event => ({
                          ...event,
                          trip_id: payload.trip.trip_id
                        }));
                        
                        const { error: eventsError } = await supabase
                          .from('trip_events')
                          .insert(eventsWithTripId);
                        
                        if (eventsError) throw eventsError;
                      }
                      
                      return tripData;
                    }
                    throw error;
                  }
                  
                  if (!data) throw new Error('No data returned from upsert_trip_with_staff');
                  return data;
                } catch (err: any) {
                  throw err;
                }
              }
    },
    onSuccess: () => {
      toast.success(tripToEdit ? 'Trip updated successfully!' : 'Trip created successfully!');
      queryClient.invalidateQueries({ queryKey: ['trips'] });
      onSuccess();
    },
    onError: (error: any) => {
      toast.error(`Error: ${error?.message || error}`);
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    mutation.mutate(values);
  };

  if (isFormDataLoading) {
    return <div className="flex justify-center items-center h-full"><Loader2 className="h-8 w-8 animate-spin" /></div>
  }

  const selectedService = formData?.services.find(s => s.service_id === selectedServiceId);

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
                     <FormLabel>Service / Route *</FormLabel>
                     {tripToEdit ? (
                       <div className="flex items-center justify-between w-full px-3 py-2 text-sm border border-input bg-muted rounded-md">
                         <span className="truncate">
                           {field.value
                             ? formData?.services.find((s: Service) => s.service_id === field.value)?.service_name
                             : "No service selected"}
                         </span>
                         {/* <Badge variant="secondary" className="text-xs">Read Only</Badge> */}
                       </div>
                     ) : (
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
                                   ? formData?.services.find((s: Service) => s.service_id === field.value)?.service_name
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
                             <CommandList 
                               className="max-h-[200px] overflow-y-auto command-list-scrollable"
                               onWheel={(e) => {
                                 e.currentTarget.scrollTop += e.deltaY;
                                 e.preventDefault();
                               }}
                             >
                               <CommandGroup>
                                 {formData?.services.map((service: Service) => (
                                   <CommandItem
                                     value={`${service.service_id} ${service.service_name}`}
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
                                   <div className="flex flex-col">
                                     <span>{service.service_name}</span>
                                     <div className="flex gap-2 text-xs text-muted-foreground">
                                       <span>Max Drivers: {service.max_drivers}</span>
                                       <span>Max Helpers: {service.max_helpers || 0}</span>
                                     </div>
                                   </div>
                                 </CommandItem>
                               ))}
                             </CommandGroup>
                           </CommandList>
                           </Command>
                         </PopoverContent>
                       </Popover>
                     )}
                     <FormMessage />
                   </FormItem>
                 )}
               />

              <FormField
                control={form.control}
                name="vehicle_number"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Vehicle *</FormLabel>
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
                                ? `${field.value}${formData?.vehicles?.find(v => v.vehicle_number === field.value)?.status === 'Accident' ? ' (Accident)' : ''}`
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
                          <CommandList 
                            className="max-h-[200px] overflow-y-auto command-list-scrollable"
                            onWheel={(e) => {
                              e.currentTarget.scrollTop += e.deltaY;
                              e.preventDefault();
                            }}
                          >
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
                                  {vehicle.vehicle_number}{vehicle.status === 'Accident' ? ' (Accident)' : ''}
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

              {/* Staff Assignment Section */}
              {selectedService && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    <h3 className="text-lg font-medium">Staff Assignment</h3>
                    <Badge variant="outline">
                      {selectedService.max_drivers} Drivers + {selectedService.max_helpers || 0} Helpers
                    </Badge>
                  </div>

                  {/* Driver Selection */}
                  <div className="space-y-2">
                    {driverFields.map((item, index) => (
                      <FormField
                        key={item.id}
                        control={form.control}
                        name={`driver_slots.${index}.driver_id`}
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Driver {index + 1}</FormLabel>
                            <Popover open={driverPopoverOpen[index]} onOpenChange={(open) => {
                              const newOpen = [...driverPopoverOpen];
                              newOpen[index] = open;
                              setDriverPopoverOpen(newOpen);
                            }}>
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
                                                                    <CommandList 
                                    className="max-h-[200px] overflow-y-auto command-list-scrollable"
                                    onWheel={(e) => {
                                      e.currentTarget.scrollTop += e.deltaY;
                                      e.preventDefault();
                                    }}
                                  >
                                    <CommandGroup>
                                      <CommandItem
                                        value="none"
                                        onSelect={() => { 
                                          field.onChange('');
                                          const newOpen = [...driverPopoverOpen];
                                          newOpen[index] = false;
                                          setDriverPopoverOpen(newOpen);
                                        }}
                                      >
                                        <Check
                                          className={cn(
                                            "mr-2 h-4 w-4",
                                            !field.value || field.value === ''
                                              ? "opacity-100"
                                              : "opacity-0"
                                          )}
                                        />
                                        None
                                      </CommandItem>
                                      {(formData?.drivers || []).map((driver: Driver) => (
                                        <CommandItem
                                          value={driver.full_name}
                                          key={driver.driver_id}
                                          onSelect={() => { 
                                            field.onChange(driver.driver_id);
                                            const newOpen = [...driverPopoverOpen];
                                            newOpen[index] = false;
                                            setDriverPopoverOpen(newOpen);
                                          }}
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
                  </div>

                  {/* Helper Selection */}
                  {selectedService.max_helpers && selectedService.max_helpers > 0 && (
                    <div className="space-y-2">
                      {helperFields.map((item, index) => (
                        <FormField
                          key={item.id}
                          control={form.control}
                          name={`helper_slots.${index}.helper_id`}
                          render={({ field }) => (
                            <FormItem className="flex flex-col">
                              <FormLabel>Helper {index + 1}</FormLabel>
                              <Popover open={helperPopoverOpen[index]} onOpenChange={(open) => {
                                const newOpen = [...helperPopoverOpen];
                                newOpen[index] = open;
                                setHelperPopoverOpen(newOpen);
                              }}>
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
                                          ? formData?.helpers.find(h => h.helper_id === field.value)?.full_name
                                          : `Select Helper ${index + 1}`}
                                      </span>
                                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                  </FormControl>
                                </PopoverTrigger>
                                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                  <Command>
                                    <CommandInput placeholder="Search helper..." />
                                    <CommandEmpty>No helper found.</CommandEmpty>
                                    <CommandList 
                                      className="max-h-[200px] overflow-y-auto command-list-scrollable"
                                      onWheel={(e) => {
                                        e.currentTarget.scrollTop += e.deltaY;
                                        e.preventDefault();
                                      }}
                                    >
                                      <CommandGroup>
                                        <CommandItem
                                          value="none"
                                          onSelect={() => { 
                                            field.onChange('');
                                            const newOpen = [...helperPopoverOpen];
                                            newOpen[index] = false;
                                            setHelperPopoverOpen(newOpen);
                                          }}
                                        >
                                          <Check
                                            className={cn(
                                              "mr-2 h-4 w-4",
                                              !field.value || field.value === ''
                                                ? "opacity-100"
                                                : "opacity-0"
                                              )}
                                            />
                                            None
                                          </CommandItem>
                                          {(formData?.helpers || []).map((helper: Helper) => (
                                            <CommandItem
                                              value={helper.full_name}
                                              key={helper.helper_id}
                                              onSelect={() => { 
                                                field.onChange(helper.helper_id);
                                                const newOpen = [...helperPopoverOpen];
                                                newOpen[index] = false;
                                                setHelperPopoverOpen(newOpen);
                                              }}
                                            >
                                              <Check
                                                className={cn(
                                                  "mr-2 h-4 w-4",
                                                  field.value === helper.helper_id
                                                    ? "opacity-100"
                                                    : "opacity-0"
                                                )}
                                              />
                                              {helper.full_name}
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
                    </div>
                  )}
                </div>
              )}

                             <FormField
                 control={form.control}
                 name="departure_datetime"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Departure Date & Time</FormLabel>
                     {tripToEdit ? (
                       <div className="flex items-center justify-between w-full px-3 py-2 text-sm border border-input bg-muted rounded-md">
                         <span className="truncate">
                           {field.value ? format(field.value, 'PPP p') : "No date selected"}
                         </span>
                         {/* <Badge variant="secondary" className="text-xs">Read Only</Badge> */}
                       </div>
                     ) : (
                                               <DatePicker 
                          date={field.value} 
                          setDate={field.onChange} 
                          showTime={true}
                          placeholderText="Select departure date & time" 
                        />
                     )}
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
                    {tripToEdit ? (
                      <Select onValueChange={field.onChange} value={String(field.value)}>
                        <FormControl>
                          <SelectTrigger><SelectValue placeholder="Select a status" /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {["Scheduled", "In-Progress", "Completed", "Cancelled", "Breakdown"].map(status => (
                            <SelectItem key={status} value={status}>{status}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <div className="flex items-center justify-between w-full px-3 py-2 text-sm border border-input bg-muted rounded-md">
                        <span className="truncate">Scheduled</span>
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Exception Details (for Cancelled or Breakdown) */}
              {(watchedTripStatus === 'Cancelled' || watchedTripStatus === 'Breakdown') && (
                <div className="space-y-4 p-4 border rounded-lg bg-red-50/30">
                  <h3 className="text-lg font-medium text-red-900">Exception Details</h3>

                  <FormField
                    control={form.control}
                    name="exception_reason"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reason</FormLabel>
                        <Select onValueChange={(v) => field.onChange(v)} value={String(field.value || '')}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={watchedTripStatus === 'Cancelled' ? 'Select cancellation reason' : 'Select breakdown reason'} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(watchedTripStatus === 'Cancelled'
                              ? (enums?.trip_cancellation_reason_enum || [])
                              : (enums?.trip_breakdown_reason_enum || ['ACCIDENT', 'MECHANICAL_FAILURE', 'OTHERS'])
                            ).map((reason: string) => (
                              <SelectItem key={reason} value={reason}>{reason}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="payment_decision"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Payment Decision</FormLabel>
                        <Select onValueChange={(v) => field.onChange(v)} value={String(field.value || '')}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select payment decision" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(enums?.dpay_payment_decision_enum || ['NO_PAYMENT', 'ONLY_HALT_BATTA', 'FULL_PAYMENT']).map((opt: string) => (
                              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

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
                        <DatePicker 
                          date={field.value ?? undefined} 
                          setDate={field.onChange} 
                          showTime={true}
                          placeholderText="Select arrival date & time" 
                        />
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

