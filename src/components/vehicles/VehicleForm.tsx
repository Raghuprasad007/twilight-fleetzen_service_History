import React from 'react';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetFooter, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { DatePicker } from '@/components/ui/date-picker';
import { toast } from "sonner";
import { useQuery } from '@tanstack/react-query';
import type { Vehicle } from './VehicleCard';

type VehicleInsert = Database['public']['Tables']['vehicles']['Insert'];

const fetchTeamMembers = async () => {
    const { data, error } = await supabase.from('ops_team').select('id, name');
    if (error) {
        toast.error("Failed to fetch team members", { description: error.message });
        return [];
    }
    return data;
};

const vehicleSchema = z.object({
  vehicle_number: z.string().min(1, "Vehicle number is required."),
  make_model: z.enum(["Ashok Leyland", "Bharat Benz", "Tata 40S"], { required_error: "Make/Model is required." }),
  chassis_number: z.string().min(1, "Chassis number is required."),
  type: z.enum(["Bus", "Pickup Van"], { required_error: "Type is required." }),
  ownership: z.enum(["Owned", "Leased"], { required_error: "Ownership is required." }),
  product_type: z.enum(["Sleeper with Washroom (34)", "Seater/Sleeper with Washroom (46)", "Seater/Sleeper without Washroom (48)"], { required_error: "Product type is required." }),
  body_type: z.enum(["Prakash", "MG", "Tata Starbus"], { required_error: "Body type is required." }),
  current_odometer: z.coerce.number().min(0, "Odometer reading must be positive."),
  status: z.enum(["Active", "Maintenance", "Docs Pending", "Accident", "Sold"], { required_error: "Status is required." }),
  registration_date: z.date().optional().nullable(),
  engine_number: z.string().optional().nullable(),
  gps_id: z.string().optional().nullable(),
  owner_name: z.string().optional().nullable(),
  seat_capacity: z.coerce.number().optional().nullable(),
  fuel_tank_capacity: z.coerce.number().optional().nullable(),
  fuel_card_number: z.string().optional().nullable(),
  fleet_manager_id: z.string().optional().nullable(),
});

type VehicleFormValues = z.infer<typeof vehicleSchema>;

interface VehicleFormProps {
  onCancel: () => void;
  onSuccess: () => void;
  vehicleToEdit?: Vehicle | null;
}

const VehicleForm: React.FC<VehicleFormProps> = ({ onCancel, onSuccess, vehicleToEdit }) => {
  const isEditMode = !!vehicleToEdit;
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const { data: teamMembers, isLoading: isLoadingMembers } = useQuery({ 
    queryKey: ['teamMembers'], 
    queryFn: fetchTeamMembers 
  });
  
  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: isEditMode ? {
      ...vehicleToEdit,
      status: ((vehicleToEdit.status as string) === 'Breakdown' ? 'Accident' : vehicleToEdit.status) as VehicleFormValues['status'],
      registration_date: vehicleToEdit.registration_date ? new Date(vehicleToEdit.registration_date) : null,
      fleet_manager_id: vehicleToEdit.fleet_manager_id ?? undefined,
    } : {
      current_odometer: 0,
    },
  });

  const handleFormSubmit = async (data: VehicleFormValues) => {
    setIsSubmitting(true);
    
    const vehicleData = {
      vehicle_number: data.vehicle_number,
      make_model: data.make_model,
      chassis_number: data.chassis_number,
      type: data.type,
      ownership: data.ownership,
      product_type: data.product_type,
      body_type: data.body_type,
      current_odometer: data.current_odometer,
      status: data.status,
      registration_date: data.registration_date ? data.registration_date.toISOString().split('T')[0] : null,
      engine_number: data.engine_number || null,
      gps_id: data.gps_id || null,
      owner_name: data.owner_name || null,
      seat_capacity: data.seat_capacity ?? null,
      fuel_tank_capacity: data.fuel_tank_capacity ?? null,
      fuel_card_number: data.fuel_card_number || null,
      fleet_manager_id: data.fleet_manager_id || null,
    };
    
    let error;

    if (isEditMode) {
      // Check if status is being changed to "Accident"
      // Handle old "Breakdown" status (will be renamed to "Accident" in DB)
      const oldStatusStr = vehicleToEdit.status as string;
      const oldStatus = (oldStatusStr === 'Breakdown' || oldStatusStr === 'Accident') ? 'Accident' : vehicleToEdit.status;
      const isChangingToAccident = data.status === 'Accident' && (oldStatus as string) !== 'Accident';
      
      const { error: updateError } = await supabase
        .from('vehicles')
        .update(vehicleData as any) // Type cast needed until database types are regenerated
        .eq('vehicle_number', vehicleToEdit.vehicle_number);
      error = updateError;

      // If status changed to Accident, cancel all related trips
      if (!error && isChangingToAccident) {
        await cancelTripsForAccidentVehicle(vehicleToEdit.vehicle_number);
      }
    } else {
      const { error: insertError } = await supabase.from('vehicles').insert([vehicleData as VehicleInsert]);
      error = insertError;

      // If new vehicle is created with Accident status, cancel all related trips
      if (!error && data.status === 'Accident') {
        await cancelTripsForAccidentVehicle(data.vehicle_number);
      }
    }

    if (error) {
      toast.error(`Failed to ${isEditMode ? 'update' : 'add'} vehicle`, { description: error.message });
      console.error(error);
    } else {
      toast.success(`Vehicle ${isEditMode ? 'updated' : 'added'} successfully!`);
      onSuccess();
    }
    setIsSubmitting(false);
  };

  // Function to cancel all trips for a vehicle marked as Accident
  const cancelTripsForAccidentVehicle = async (vehicleNumber: string) => {
    try {
      // Get all future/scheduled trips for this vehicle
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const { data: trips, error: tripsError } = await supabase
        .from('trips')
        .select('trip_id')
        .eq('vehicle_number', vehicleNumber)
        .gte('departure_datetime', today.toISOString())
        .in('trip_status', ['Scheduled', 'In-Progress']);

      if (tripsError) {
        console.error('Error fetching trips for accident vehicle:', tripsError);
        return;
      }

      if (!trips || trips.length === 0) {
        return; // No trips to cancel
      }

      // Cancel each trip with the specified exception details
      for (const trip of trips) {
        const { error: tripError } = await (supabase as any).rpc('upsert_trip_with_staff', {
          p_trip: {
            trip_id: trip.trip_id,
            trip_status: 'Cancelled',
          },
          p_trip_staff_assignments: [],
          p_trip_events: [{
            event_type: 'Cancellation',
            reason: 'CANCELLED_BY_TWILIGHT_FOR_MAINTENANCE',
            notes: 'This vehicle is being marked as accident',
            payment_decision: 'NO_PAYMENT',
            created_by_admin_id: null,
          }],
        });

        if (tripError) {
          console.error(`Error cancelling trip ${trip.trip_id}:`, tripError);
        }
      }

      if (trips.length > 0) {
        toast.success(`Cancelled ${trips.length} trip(s) for vehicle ${vehicleNumber} due to accident status.`);
      }
    } catch (error) {
      console.error('Error cancelling trips for accident vehicle:', error);
      toast.error('Failed to cancel some trips. Please check manually.');
    }
  };

  const numberInputClassName = "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleFormSubmit)} className="flex flex-col h-full">
        <SheetHeader className="p-6 pb-4">
          <SheetTitle>{isEditMode ? 'Edit Vehicle' : 'Add New Vehicle'}</SheetTitle>
          <SheetDescription>
            {isEditMode 
              ? "Update the details of the vehicle below." 
              : "Fill in the details below to add a new vehicle to the fleet."} Fields with <span className="text-blue-500 font-bold">*</span> are required.
          </SheetDescription>
        </SheetHeader>
        <ScrollArea className="flex-1">
          <div className="space-y-6 p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField name="vehicle_number" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Vehicle Number <span className="text-blue-500">*</span></FormLabel><FormControl><Input {...field} disabled={isEditMode} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="make_model" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Make & Model <span className="text-blue-500">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select make/model" /></SelectTrigger></FormControl><SelectContent>{["Ashok Leyland", "Bharat Benz", "Tata 40S"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
              )} />
              <FormField name="chassis_number" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Chassis Number <span className="text-blue-500">*</span></FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="type" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Type <span className="text-blue-500">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl><SelectContent>{["Bus", "Pickup Van"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
              )} />
              <FormField name="ownership" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Ownership <span className="text-blue-500">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select ownership" /></SelectTrigger></FormControl><SelectContent>{["Owned", "Leased"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
              )} />
              <FormField name="product_type" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Product Type <span className="text-blue-500">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select product type" /></SelectTrigger></FormControl><SelectContent>{["Sleeper with Washroom (34)", "Seater/Sleeper with Washroom (46)", "Seater/Sleeper without Washroom (48)"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
              )} />
              <FormField name="body_type" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Body Type <span className="text-blue-500">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select body type" /></SelectTrigger></FormControl><SelectContent>{["Prakash", "MG", "Tata Starbus"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
              )} />
              <FormField name="fleet_manager_id" control={form.control} render={({ field }) => (
                <FormItem>
                    <FormLabel>Fleet Manager</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl>
                            <SelectTrigger disabled={isLoadingMembers}>
                                <SelectValue placeholder={isLoadingMembers ? "Loading..." : "Select a manager"} />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            {teamMembers?.map(member => (
                                <SelectItem key={member.id} value={member.id}>{member.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <FormMessage />
                </FormItem>
              )} />
              <FormField name="current_odometer" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Current Odometer (km) <span className="text-blue-500">*</span></FormLabel><FormControl><Input type="number" {...field} className={numberInputClassName} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="status" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Status <span className="text-blue-500">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger></FormControl><SelectContent>{["Active", "Maintenance", "Docs Pending", "Accident", "Sold"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
              )} />
              <FormField name="registration_date" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Registration Date</FormLabel><FormControl><DatePicker date={field.value || undefined} setDate={field.onChange} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="engine_number" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Engine Number</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="gps_id" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>GPS ID</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="owner_name" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Owner Name</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="seat_capacity" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Seat Capacity</FormLabel><FormControl><Input type="number" {...field} value={field.value || ''} className={numberInputClassName} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="fuel_tank_capacity" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Fuel Tank Capacity (L)</FormLabel><FormControl><Input type="number" {...field} value={field.value || ''} className={numberInputClassName} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField name="fuel_card_number" control={form.control} render={({ field }) => (
                <FormItem><FormLabel>Fuel Card Number</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
          </div>
        </ScrollArea>
        <SheetFooter className="p-6 border-t bg-background">
          <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : (isEditMode ? 'Save Changes' : 'Save Vehicle')}</Button>
        </SheetFooter>
      </form>
    </Form>
  );
};

export default VehicleForm;