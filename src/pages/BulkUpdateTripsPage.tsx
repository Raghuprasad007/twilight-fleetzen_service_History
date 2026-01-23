import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useEnums } from '@/contexts/EnumContext';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, Calendar, AlertCircle, RefreshCw, Edit, ChevronsUpDown, Check, LayoutGrid, List, CalendarIcon, Info } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { TripStatus } from '@/components/trips/utils';
import { format } from 'date-fns';
import TripExceptionDialog, { TripExceptionDetails } from '@/components/trips/TripExceptionDialog';
import { useAuth } from '@/contexts/AuthContext';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import StaffForm from '@/components/staff/StaffForm';
import VehicleForm from '@/components/vehicles/VehicleForm';
import { Plus } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import BulkUpdateTripCard from '@/components/trips/BulkUpdateTripCard';
import { Calendar as CalenderShadCN } from "@/components/ui/calendar"

type Vehicle = {
  vehicle_number: string;
  make_model: string;
  status?: string;
};

type Driver = {
  driver_id: string;
  full_name: string;
};

type Helper = {
  helper_id: string;
  full_name: string;
};

type AssignedDriver = {
  slot_number: number;
  driver_id: string | null;
};

type AssignedHelper = {
  slot_number: number;
  helper_id: string | null;
};

type Trip = {
  trip_id: string;
  service_id: string;
  service_name: string;
  vehicle_number: string;
  departure_datetime: string;
  trip_status: TripStatus;
  max_drivers: number;
  max_helpers: number;
  assigned_drivers: AssignedDriver[] | null;
  assigned_helpers: AssignedHelper[] | null;
  pending_exception?: TripExceptionDetails | null;
  intrcity_vehicle_no?: string | null;
  intrcity_trip_status?: string | null;
};

// Custom service sorting configuration for ops team priority order
// Now using route names to dynamically find services
// Zing and Flix are at the end but still prioritized (checked by service_id)
const ROUTE_PRIORITY_ORDER = [
  'Tirupathi',  // Fixed spelling to match database
  'Bangalore',
  'Pune',
  'Guntur',
  'Eluru',
  'Bhimavaram',
  'Vijayawada',
  'Goa',
  'Nagpur',
  'Zing',  // Checked by service_id - shown at end
  'Flix'   // Checked by service_id - shown at end
];

// Helper function to check if a trip matches a route
// For Zing and Flix, check service_id; for others, check service_name
// Zing and Flix take priority - if service_id matches, ignore service_name matches
const tripMatchesRoute = (trip: Trip, routeName: string): boolean => {
  const routeLower = routeName.toLowerCase();
  
  // For Zing and Flix, check service_id (these take priority)
  if (routeLower === 'zing' || routeLower === 'flix') {
    return trip.service_id.toLowerCase().includes(routeLower);
  }
  
  // For other routes, check service_name
  // BUT exclude if service_id matches Zing or Flix (to prevent conflicts)
  const serviceIdLower = trip.service_id.toLowerCase();
  if (serviceIdLower.includes('zing') || serviceIdLower.includes('flix')) {
    return false; // Don't match other routes if it's a Zing/Flix service
  }
  
  return trip.service_name.toLowerCase().includes(routeLower);
};

// Custom sorting function for services based on ops team priority
const sortServicesByPriority = (trips: Trip[]): Trip[] => {
  const sortedTrips: Trip[] = [];

  // First, add trips in the specified priority order based on route names
  ROUTE_PRIORITY_ORDER.forEach(routeName => {
    // Find all trips that match this route
    const matchingTrips = trips.filter(trip =>
      tripMatchesRoute(trip, routeName)
    );
    sortedTrips.push(...matchingTrips);
  });

  // Then add any remaining trips that weren't matched by route names (sorted by service_id)
  const remainingTrips = trips.filter(trip =>
    !ROUTE_PRIORITY_ORDER.some(routeName =>
      tripMatchesRoute(trip, routeName)
    )
  ).sort((a, b) => a.service_id.localeCompare(b.service_id));

  sortedTrips.push(...remainingTrips);

  return sortedTrips;
};

type ViewType = 'table' | 'card';

// Enhanced Select components with search functionality
type VehicleSelectProps = {
  value: string;
  onChange: (value: string) => void;
  vehicles: Vehicle[];
};

const VehicleSelect: React.FC<VehicleSelectProps> = ({ value, onChange, vehicles }) => {
  const safeVehicles = Array.isArray(vehicles) ? vehicles : [];
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className={cn(
            "w-[240px] justify-between",
            !value && "text-muted-foreground"
          )}
        >
          <span className="truncate">
            {value
              ? `${value}${vehicles.find(v => v.vehicle_number === value)?.status === 'Accident' ? ' (Accident)' : ''}`
              : "Select vehicle"}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0">
        <Command>
          <CommandInput placeholder="Search vehicle..." />
          <CommandEmpty>No vehicle found.</CommandEmpty>
          <CommandList>
            <CommandGroup>
              <CommandItem value="__none__" onSelect={() => { onChange(""); setOpen(false); }}>
                <span className="italic text-muted-foreground">Select vehicle</span>
              </CommandItem>
              {safeVehicles.map(vehicle => (
                <CommandItem
                  value={vehicle.vehicle_number}
                  key={vehicle.vehicle_number}
                  onSelect={() => {
                    onChange(vehicle.vehicle_number);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === vehicle.vehicle_number ? "opacity-100" : "opacity-0"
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
  );
};

type DriverSelectProps = {
  value: string | null;
  onChange: (value: string | null) => void;
  drivers: Driver[];
  placeholder?: string;
  onAddDriver?: () => void;
};

const DriverSelect: React.FC<DriverSelectProps> = ({ value, onChange, drivers, placeholder, onAddDriver }) => {
  const safeDrivers = Array.isArray(drivers) ? drivers : [];
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className={cn(
            "w-[240px] justify-between",
            !value && "text-muted-foreground"
          )}
        >
          <span className="truncate">
            {value
              ? safeDrivers.find(d => d.driver_id === value)?.full_name
              : placeholder || 'Select driver'}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0">
        {/* Always visible Add Driver button - outside Command to avoid filtering */}
        <Command>
          <CommandInput placeholder="Search driver..." />
          <CommandList>
            <CommandGroup>
              <CommandItem value="__none__" onSelect={() => { onChange(null); setOpen(false); }}>
                <span className="italic text-muted-foreground">{placeholder || 'Select driver'}</span>
              </CommandItem>
              {safeDrivers.map((driver) => (
                <CommandItem
                  value={driver.full_name}
                  key={driver.driver_id}
                  onSelect={() => {
                    onChange(driver.driver_id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === driver.driver_id ? "opacity-100" : "opacity-0"
                    )}
                    />
                  {driver.full_name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
              {onAddDriver && (
                <div className="border-b">
                  <button
                    onClick={() => {
                      onAddDriver();
                      setOpen(false);
                    }}
                    className="flex w-full items-center px-2 py-1.5 text-sm text-blue-600 font-medium hover:bg-accent hover:text-accent-foreground"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Driver
                  </button>
                </div>
              )}
        </Command>
      </PopoverContent>
    </Popover>
  );
};

type HelperSelectProps = {
  value: string | null;
  onChange: (value: string | null) => void;
  helpers: Helper[];
  placeholder?: string;
  onAddHelper?: () => void;
};

const HelperSelect: React.FC<HelperSelectProps> = ({ value, onChange, helpers, placeholder, onAddHelper }) => {
  const safeHelpers = Array.isArray(helpers) ? helpers : [];
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className={cn(
            "w-[240px] justify-between",
            !value && "text-muted-foreground"
          )}
        >
          <span className="truncate">
            {value
              ? safeHelpers.find(h => h.helper_id === value)?.full_name
              : placeholder || 'Select helper'}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0">
        {/* Always visible Add Helper button - outside Command to avoid filtering */}
        <Command>
          <CommandInput placeholder="Search helper..." />
          <CommandList>
            <CommandGroup>
              <CommandItem value="__none__" onSelect={() => { onChange(null); setOpen(false); }}>
                <span className="italic text-muted-foreground">{placeholder || 'Select helper'}</span>
              </CommandItem>
              {safeHelpers.map((helper) => (
                <CommandItem
                  value={helper.full_name}
                  key={helper.helper_id}
                  onSelect={() => {
                    onChange(helper.helper_id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === helper.helper_id ? "opacity-100" : "opacity-0"
                    )}
                    />
                  {helper.full_name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
              {onAddHelper && (
                <div className="border-b">
                  <button
                    onClick={() => {
                      onAddHelper();
                      setOpen(false);
                    }}
                    className="flex w-full items-center px-2 py-1.5 text-sm text-blue-600 font-medium hover:bg-accent hover:text-accent-foreground"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Helper
                  </button>
                </div>
              )}
        </Command>
      </PopoverContent>
    </Popover>
  );
};

// Component for conditional exception fields
interface ExceptionFieldsProps {
  trip: Trip;
  onReasonChange: (reason: string) => void;
  onPaymentDecisionChange: (decision: string) => void;
  onNotesChange: (notes: string) => void;
}

const ExceptionFields: React.FC<ExceptionFieldsProps> = ({
  trip,
  onReasonChange,
  onPaymentDecisionChange,
  onNotesChange
}) => {
  const { enums } = useEnums();

  const eventType = trip.trip_status === 'Cancelled' ? 'Cancellation' : 'Breakdown';
  const reasonOptions = eventType === 'Cancellation'
    ? (enums.trip_cancellation_reason_enum || [])
    : (enums.trip_breakdown_reason_enum || ['ACCIDENT', 'MECHANICAL_FAILURE', 'OTHERS']);

  const paymentOptions = enums.dpay_payment_decision_enum || [
    'NO_PAYMENT',
    'ONLY_HALT_BATTA',
    'FULL_PAYMENT',
  ];

  return (
    <div className="mt-3 p-4 bg-gray-50 rounded-lg border shadow-sm space-y-4">
      {/* Reason */}
      <div className="flex flex-col space-y-1">
        <Label htmlFor={`reason-${trip.trip_id}`} className="text-sm font-medium">
          Reason
        </Label>
        <Select value={trip.pending_exception?.reason || ''} onValueChange={onReasonChange}>
          <SelectTrigger id={`reason-${trip.trip_id}`} className="h-10 text-sm rounded-md w-full">
            <SelectValue placeholder="Select reason" />
          </SelectTrigger>
          <SelectContent>
            {reasonOptions.map((reason: string) => (
              <SelectItem key={reason} value={reason} className="text-sm">
                {reason}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Payment Decision */}
      <div className="flex flex-col space-y-1">
        <Label htmlFor={`payment-${trip.trip_id}`} className="text-sm font-medium">
          Payment Decision
        </Label>
        <Select
          value={trip.pending_exception?.payment_decision || ''}
          onValueChange={onPaymentDecisionChange}
        >
          <SelectTrigger id={`payment-${trip.trip_id}`} className="h-10 text-sm rounded-md w-full">
            <SelectValue placeholder="Select payment" />
          </SelectTrigger>
          <SelectContent>
            {paymentOptions.map((payment: string) => (
              <SelectItem key={payment} value={payment} className="text-sm">
                {payment}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Notes */}
      <div className="flex flex-col space-y-1">
        <Label htmlFor={`notes-${trip.trip_id}`} className="text-sm font-medium">
          Notes
        </Label>
        <Textarea
          id={`notes-${trip.trip_id}`}
          value={trip.pending_exception?.notes || ''}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Enter notes..."
          className="h-10 text-sm resize-none rounded-md w-full"
        />
      </div>
    </div>
  );
};

const BulkUpdateTripsPage = () => {
  // useToast provides the toast function for showing notifications to the user (e.g., success/error messages)
  const { toast } = useToast();
  // useEnums provides access to enumerated values (like status, reasons, etc.) used throughout the page
  const { enums } = useEnums();
  // useAuth provides the current user and opsTeamId for permission checks and filtering data
  const { user, opsTeamId } = useAuth();

  // Single state for trips data
  const [trips, setTrips] = useState<Trip[]>([]);
  const [originalTrips, setOriginalTrips] = useState<Trip[]>([]);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [helpers, setHelpers] = useState<Helper[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [markingCompleted, setMarkingCompleted] = useState(false);

  const [customDate, setCustomDate] = useState<Date>();
  const [viewType, setViewType] = useState<ViewType>('table');

  // Exception dialog state
  const [exceptionDialogOpen, setExceptionDialogOpen] = useState(false);
  const [exceptionTripId, setExceptionTripId] = useState<string | null>(null);
  const [exceptionEventType, setExceptionEventType] = useState<'Cancellation' | 'Breakdown'>('Cancellation');

  // Staff form dialog state
  const [staffFormOpen, setStaffFormOpen] = useState(false);
  const [staffFormType, setStaffFormType] = useState<'Driver' | 'Helper'>('Driver');

  // Vehicle form dialog state
  const [vehicleFormOpen, setVehicleFormOpen] = useState(false);

  // Duplicate vehicle warning dialog state
  const [duplicateVehicleDialog, setDuplicateVehicleDialog] = useState<{
    open: boolean;
    vehicleNumber: string;
    existingTripId: string;
    existingServiceId: string;
    currentTripId: string;
    onConfirm: () => void;
  }>({
    open: false,
    vehicleNumber: '',
    existingTripId: '',
    existingServiceId: '',
    currentTripId: '',
    onConfirm: () => {},
  });


  // Static data loading state
  const [staticDataLoading, setStaticDataLoading] = useState(false);
  const [dateSelectorOpen, setDateSelectorOpen] = useState(false);
  
  // Discrepancy tracking state
  const [discrepancies, setDiscrepancies] = useState<Map<string, string[]>>(new Map());
  const [vehicleDiscrepancies, setVehicleDiscrepancies] = useState<Map<string, string>>(new Map());
  const [statusDiscrepancies, setStatusDiscrepancies] = useState<Map<string, string>>(new Map());
  const [openDiscrepancyPopover, setOpenDiscrepancyPopover] = useState<string | null>(null);

  // Vehicle uniqueness validation state
  const [vehicleUniquenessAlert, setVehicleUniquenessAlert] = useState<{
    show: boolean;
    tripCount: number;
    uniqueVehicleCount: number;
  }>({
    show: false,
    tripCount: 0,
    uniqueVehicleCount: 0
  });

  // Get today and yesterday dates
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  // Get the current date based on custom date selection
  const getCurrentDate = () => {
    try {
      const date = customDate ? format(customDate, 'yyyy-MM-dd') : today;
      // Ensure we always return a valid date string
      return date || new Date().toISOString().split('T')[0];
    } catch (error) {
      console.error('Error getting current date:', error);
      return new Date().toISOString().split('T')[0];
    }
  };

  // Check if vehicle is already assigned to another trip on the same date
  const checkVehicleDuplicate = (vehicleNumber: string, currentTripId: string): { isDuplicate: boolean; existingTrip?: Trip } => {
    if (!vehicleNumber || !trips || trips.length === 0) {
      return { isDuplicate: false };
    }

    const currentDate = getCurrentDate();
    
    // Normalize current date to ensure consistent format
    const normalizedCurrentDate = format(new Date(currentDate + 'T00:00:00'), 'yyyy-MM-dd');
    
    const existingTrip = trips.find(
      trip => trip.vehicle_number === vehicleNumber 
        && trip.trip_id !== currentTripId
        && format(new Date(trip.departure_datetime), 'yyyy-MM-dd') === currentDate
    );

    return {
      isDuplicate: !!existingTrip,
      existingTrip: existingTrip || undefined,
    };
  };

  // Validate vehicle uniqueness - check if number of trips equals number of unique vehicles
  const validateVehicleUniqueness = (tripsData: Trip[]) => {
    if (tripsData.length === 0) {
      setVehicleUniquenessAlert({ show: false, tripCount: 0, uniqueVehicleCount: 0 });
      return;
    }

    // Get unique vehicles from trips
    const uniqueVehicles = new Set(tripsData.map(trip => trip.vehicle_number).filter(Boolean));
    const tripCount = tripsData.length;
    const uniqueVehicleCount = uniqueVehicles.size;

    // Check if they match
    if (tripCount !== uniqueVehicleCount) {
      setVehicleUniquenessAlert({
        show: true,
        tripCount,
        uniqueVehicleCount
      });
    } else {
      setVehicleUniquenessAlert({ show: false, tripCount, uniqueVehicleCount });
    }
  };

  // Fetch vehicles and drivers
  useEffect(() => {
    const fetchStaticData = async () => {
      setStaticDataLoading(true);
      try {
        const [driversRes, helpersRes] = await Promise.all([
          supabase.from('drivers').select('driver_id, full_name').eq('status', 'Active'),
          supabase.from('helpers').select('helper_id, full_name').eq('status', 'Active')
        ]);

        if (driversRes.error) throw driversRes.error;
        if (helpersRes.error) throw helpersRes.error;

        setDrivers(driversRes.data || []);
        setHelpers(helpersRes.data || []);
        // ENHANCED VEHICLE FETCHING: Try multiple approaches

        // Approach 1: Get Active and Accident vehicles
        let vehiclesRes = await supabase
          .from('vehicles')
          .select('vehicle_number, make_model, status')
          .in('status', ['Active', 'Accident'])
          .order('vehicle_number');


        // Approach 2: If that fails, try all common status values
        if (!vehiclesRes.data || vehiclesRes.data.length === 0) {
          const statusValues = ['Active', 'ACTIVE', 'active', 'Running'];

          for (const status of statusValues) {
            vehiclesRes = await supabase
              .from('vehicles')
              .select('vehicle_number, make_model, status')
              .eq('status', status as any)
              .order('vehicle_number');

            if (vehiclesRes.data && vehiclesRes.data.length > 0) {
              break;
            }
          }
        }

        // Approach 3: Last resort - get all vehicles regardless of status
        if (!vehiclesRes.data || vehiclesRes.data.length === 0) {
          vehiclesRes = await supabase
            .from('vehicles')
            .select('vehicle_number, make_model, status')
            .order('vehicle_number');
        }

        // Debug check
        if (vehiclesRes.data && vehiclesRes.data.length > 0) {
        }

        if (vehiclesRes.error) {
          console.error('Vehicles fetch error:', vehiclesRes.error);
          setVehicles([]);
        } else {
          setVehicles(vehiclesRes.data || []);
        }

      } catch (error) {
        console.error('Error fetching static data:', error);
        toast({
          title: 'Error',
          description: 'Failed to load drivers and helpers data',
          variant: 'destructive',
        });
      } finally {
        setStaticDataLoading(false);
      }
    };

    fetchStaticData();
  }, [toast]);

  // Fetch trips for a specific date
  const fetchTripsForDate = async (date: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('trips')
        .select(`
          *,
          service:services(service_name, max_drivers, max_helpers),
          trip_staff_assignments(staff_id, slot_number, staff_type),
          trip_events(event_type, reason, payment_decision, notes, event_timestamp)
        `)
        .gte('departure_datetime', `${date}T00:00:00`)
        .lt('departure_datetime', `${date}T23:59:59`)
        .order('service_id');

      if (error) throw error;

      // Transform data to match expected format
      const transformedData: Trip[] = (data || []).map(trip => {
        const exceptionEvents = Array.isArray(trip.trip_events)
          ? trip.trip_events.filter(
            (event: any) =>
              event.event_type === 'Cancellation' || event.event_type === 'Breakdown'
          )
          : [];

        // Sort by event_timestamp to get the latest event
        const latestExceptionEvent = exceptionEvents.length > 0
          ? exceptionEvents.sort(
            (a: any, b: any) => {
              const timestampA = a.event_timestamp || a.created_at || '';
              const timestampB = b.event_timestamp || b.created_at || '';
              return new Date(timestampB).getTime() - new Date(timestampA).getTime();
            }
          )[0]
          : null;

        return {
          trip_id: trip.trip_id,
          service_id: trip.service_id,
          service_name: trip.service?.service_name || '',
          vehicle_number: trip.vehicle_number || '',
          departure_datetime: trip.departure_datetime,
          trip_status: trip.trip_status as TripStatus,
          max_drivers: trip.service?.max_drivers || 1,
          max_helpers: trip.service?.max_helpers || 0,
          assigned_drivers: trip.trip_staff_assignments
            ?.filter((tsa: any) => tsa.staff_type === 'Driver')
            ?.map((tsa: any) => ({
              slot_number: tsa.slot_number,
              driver_id: tsa.staff_id
            })) || null,
          assigned_helpers: trip.trip_staff_assignments
            ?.filter((tsa: any) => tsa.staff_type === 'Helper')
            ?.map((tsa: any) => ({
              slot_number: tsa.slot_number,
              helper_id: tsa.staff_id
            })) || null,
          pending_exception: latestExceptionEvent ? {
            reason: latestExceptionEvent.reason,
            payment_decision: latestExceptionEvent.payment_decision,
            notes: latestExceptionEvent.notes
          } : null,
          intrcity_vehicle_no: (trip as any).intrcity_vehicle_no || null,
          intrcity_trip_status: (trip as any).intrcity_trip_status || null,
        };
      });

      // Sort by custom priority order for ops team
      const sortedData = sortServicesByPriority(transformedData);

      setTrips(sortedData);
      setOriginalTrips(JSON.parse(JSON.stringify(sortedData))); // Deep copy

      // Fetch discrepancies for this date
      await fetchDiscrepancies(date);

      return sortedData;
    } catch (error: any) {
      console.error('Error fetching trips:', error);
      const errorMessage = error?.message || error?.error_description || 'Unknown error occurred';
      toast({
        title: 'Error',
        description: `Failed to load trips for ${date}: ${errorMessage}`,
        variant: 'destructive',
      });
      setTrips([]);
      setOriginalTrips([]);
      return [];
    } finally {
      setLoading(false);
    }
  };

  // Load trips when custom date changes
  useEffect(() => {
    if (customDate) {
      const date = getCurrentDate();
      fetchTripsForDate(date);
      fetchDiscrepancies(date);
    } else {
      // Clear trips when no date is selected
      setTrips([]);
      setOriginalTrips([]);
      setDiscrepancies(new Map());
      setVehicleDiscrepancies(new Map());
      setStatusDiscrepancies(new Map());
    }
  }, [customDate]);

  // Fetch discrepancies directly from trips table for the selected date
  const fetchDiscrepancies = async (date: string) => {
    try {
      // Fetch trips for the selected date that have IntrCity data
      const { data: tripsData, error } = await (supabase.from('trips') as any)
        .select('trip_id, service_id, vehicle_number, intrcity_vehicle_no, trip_status, intrcity_trip_status')
        .gte('departure_datetime', `${date}T00:00:00`)
        .lt('departure_datetime', `${date}T23:59:59`)
        .or('intrcity_vehicle_no.not.is.null,intrcity_trip_status.not.is.null');

      if (error) {
        console.error('Error fetching trips for discrepancies:', error);
        return;
      }

      // Parse discrepancies and group by service_id and type
      const discrepancyMap = new Map<string, string[]>();
      const vehicleDiscrepancyMap = new Map<string, string>();
      const statusDiscrepancyMap = new Map<string, string>();
      
      // Helper function to normalize vehicle numbers (remove hyphens, spaces, convert to uppercase)
      const normalizeVehicle = (vehicle: string | null): string => {
        if (!vehicle) return '';
        return vehicle.replace(/[- ]/g, '').toUpperCase();
      };
      
      ((tripsData || []) as any[]).forEach((trip: any) => {
        const serviceId = String(trip.service_id);
        let hasDiscrepancy = false;
        
        // Check vehicle number mismatch
        if (trip.intrcity_vehicle_no && trip.vehicle_number) {
          const normalizedDb = normalizeVehicle(trip.vehicle_number);
          const normalizedIntrcity = normalizeVehicle(trip.intrcity_vehicle_no);
          
          if (normalizedDb !== normalizedIntrcity) {
            hasDiscrepancy = true;
            // Remove hyphens from IntrCity vehicle number for display
            const intrcityVehicleDisplay = trip.intrcity_vehicle_no.replace(/-/g, '');
            const formattedVehicleMsg = `Intrcity vehicle no.: '${intrcityVehicleDisplay}'`;
            vehicleDiscrepancyMap.set(serviceId, formattedVehicleMsg);
            
            // Add to general discrepancy list
            if (!discrepancyMap.has(serviceId)) {
              discrepancyMap.set(serviceId, []);
            }
            discrepancyMap.get(serviceId)!.push(`Vehicle Mismatch - Your DB: ${trip.vehicle_number}, IntrCity: ${trip.intrcity_vehicle_no}`);
          }
        }
        
        // Check trip status mismatch
        // IntrCity uses: RUN, NOT RUN
        // Your DB uses: Completed, Cancelled, Breakdown, Scheduled, In-Progress
        // Only show discrepancy for Completed and Cancelled statuses
        // Don't show for Scheduled, In-Progress, or Breakdown
        if (trip.intrcity_trip_status && (trip.trip_status === 'Completed' || trip.trip_status === 'Cancelled')) {
          let statusMismatch = false;
          let intrcityStatus = trip.intrcity_trip_status;
          
          if (trip.intrcity_trip_status === 'RUN' && trip.trip_status !== 'Completed') {
            statusMismatch = true;
          } else if (trip.intrcity_trip_status === 'NOT RUN' && trip.trip_status !== 'Cancelled') {
            statusMismatch = true;
          }
          
          if (statusMismatch) {
            hasDiscrepancy = true;
            const formattedStatusMsg = `intrcity status: '${intrcityStatus}'`;
            statusDiscrepancyMap.set(serviceId, formattedStatusMsg);
            
            // Add to general discrepancy list
            if (!discrepancyMap.has(serviceId)) {
              discrepancyMap.set(serviceId, []);
            }
            discrepancyMap.get(serviceId)!.push(`Status Mismatch - Your DB: ${trip.trip_status}, IntrCity: ${intrcityStatus}`);
          }
        }
      });

      setDiscrepancies(discrepancyMap);
      setVehicleDiscrepancies(vehicleDiscrepancyMap);
      setStatusDiscrepancies(statusDiscrepancyMap);
    } catch (error) {
      console.error('Error fetching discrepancies:', error);
    }
  };

  // Check if there are changes
  const hasChanges = useMemo(() => {
    return JSON.stringify(trips) !== JSON.stringify(originalTrips);
  }, [trips, originalTrips]);

  // Helper function to check discrepancy for a single trip (real-time)
  const checkTripDiscrepancy = (trip: Trip, intrcityVehicleNo: string | null, intrcityTripStatus: string | null) => {
    const serviceId = trip.service_id;
    
    // Create new maps from existing ones to preserve other service IDs' discrepancies
    const vehicleDiscrepancyMap = new Map(vehicleDiscrepancies);
    const statusDiscrepancyMap = new Map(statusDiscrepancies);
    
    // Helper function to normalize vehicle numbers
    const normalizeVehicle = (vehicle: string | null): string => {
      if (!vehicle) return '';
      return vehicle.replace(/[- ]/g, '').toUpperCase();
    };
    
    // Check vehicle number mismatch
    if (intrcityVehicleNo && trip.vehicle_number) {
      const normalizedDb = normalizeVehicle(trip.vehicle_number);
      const normalizedIntrcity = normalizeVehicle(intrcityVehicleNo);
      
          if (normalizedDb !== normalizedIntrcity) {
            // Mismatch exists - add/update discrepancy
            // Remove hyphens from IntrCity vehicle number for display
            const intrcityVehicleDisplay = intrcityVehicleNo.replace(/-/g, '');
            const formattedVehicleMsg = `Intrcity vehicle no.: '${intrcityVehicleDisplay}'`;
            vehicleDiscrepancyMap.set(serviceId, formattedVehicleMsg);
      } else {
        // They match now - remove the discrepancy
        vehicleDiscrepancyMap.delete(serviceId);
      }
    } else {
      // If no IntrCity vehicle data, remove discrepancy
      vehicleDiscrepancyMap.delete(serviceId);
    }
    
    // Check trip status mismatch
    // Only show discrepancy for Completed and Cancelled statuses
    // Don't show for Scheduled, In-Progress, or Breakdown
    if (intrcityTripStatus && (trip.trip_status === 'Completed' || trip.trip_status === 'Cancelled')) {
      let statusMismatch = false;
      
      if (intrcityTripStatus === 'RUN' && trip.trip_status !== 'Completed') {
        statusMismatch = true;
      } else if (intrcityTripStatus === 'NOT RUN' && trip.trip_status !== 'Cancelled') {
        statusMismatch = true;
      }
      
          if (statusMismatch) {
            // Mismatch exists - add/update discrepancy
            const formattedStatusMsg = `Intrcity status: '${intrcityTripStatus}'`;
            statusDiscrepancyMap.set(serviceId, formattedStatusMsg);
      } else {
        // They match now - remove the discrepancy
        statusDiscrepancyMap.delete(serviceId);
      }
    } else {
      // If trip status is Scheduled, In-Progress, or Breakdown, or no IntrCity status data - remove discrepancy
      statusDiscrepancyMap.delete(serviceId);
    }
    
    // Update state with new maps (preserving other service IDs' discrepancies)
    setVehicleDiscrepancies(vehicleDiscrepancyMap);
    setStatusDiscrepancies(statusDiscrepancyMap);
  };

  // Update trip field
  const updateTrip = (tripId: string, field: keyof Trip, value: any) => {
    setTrips(prev => {
      const updatedTrips = prev.map(trip => {
        if (trip.trip_id === tripId) {
          const updatedTrip = { ...trip, [field]: value };
          
          // If vehicle_number or trip_status changed, check discrepancy in real-time
          if (field === 'vehicle_number' || field === 'trip_status') {
            // Use the IntrCity data from the trip itself (already loaded)
            checkTripDiscrepancy(updatedTrip, trip.intrcity_vehicle_no || null, trip.intrcity_trip_status || null);
          }
          
          return updatedTrip;
        }
        return trip;
      });
      return updatedTrips;
    });
  };

  // Update driver assignment
  const updateDriverAssignment = (tripId: string, slotNumber: number, driverId: string | null) => {
    setTrips(prev => prev.map(trip => {
      if (trip.trip_id === tripId) {
        const newAssignedDrivers = trip.assigned_drivers || [];
        const existingSlotIndex = newAssignedDrivers.findIndex(d => d.slot_number === slotNumber);

        if (existingSlotIndex >= 0) {
          newAssignedDrivers[existingSlotIndex] = { slot_number: slotNumber, driver_id: driverId };
        } else {
          newAssignedDrivers.push({ slot_number: slotNumber, driver_id: driverId });
        }

        return { ...trip, assigned_drivers: newAssignedDrivers };
      }
      return trip;
    }));
  };

  // Update helper assignment
  const updateHelperAssignment = (tripId: string, slotNumber: number, helperId: string | null) => {
    setTrips(prev => prev.map(trip => {
      if (trip.trip_id === tripId) {
        const newAssignedHelpers = trip.assigned_helpers || [];
        const existingSlotIndex = newAssignedHelpers.findIndex(h => h.slot_number === slotNumber);

        if (existingSlotIndex >= 0) {
          newAssignedHelpers[existingSlotIndex] = { slot_number: slotNumber, helper_id: helperId };
        } else {
          newAssignedHelpers.push({ slot_number: slotNumber, helper_id: helperId });
        }

        return { ...trip, assigned_helpers: newAssignedHelpers };
      }
      return trip;
    }));
  };

  // Validate exception details are complete
  const validateExceptionDetails = (trip: Trip): { isValid: boolean; missingFields: string[] } => {
    const missingFields: string[] = [];
    
    if (!trip.pending_exception) {
      return { isValid: false, missingFields: ['Reason', 'Payment Decision', 'Notes'] };
    }

    if (!trip.pending_exception.reason || trip.pending_exception.reason.trim() === '') {
      missingFields.push('Reason');
    }

    if (!trip.pending_exception.payment_decision || trip.pending_exception.payment_decision.trim() === '') {
      missingFields.push('Payment Decision');
    }

    if (!trip.pending_exception.notes || trip.pending_exception.notes.trim() === '') {
      missingFields.push('Notes');
    }

    return {
      isValid: missingFields.length === 0,
      missingFields,
    };
  };

  // Handle status change with inline fields
  const handleStatusChange = (trip: Trip, newStatus: TripStatus) => {
    const isExceptional = newStatus === 'Cancelled' || newStatus === 'Breakdown';

    // If changing to Cancelled or Breakdown, open dialog and require all fields
    if (isExceptional) {
      // Update status first (temporarily, will be validated on save)
      updateTrip(trip.trip_id, 'trip_status', newStatus);
      
      // Initialize empty exception details if not already present
      if (!trip.pending_exception) {
        updateTrip(trip.trip_id, 'pending_exception', {
          reason: '',
          payment_decision: 'NO_PAYMENT' as const,
          notes: ''
        });
      }
      // Open dialog - user must fill all fields before closing
      setExceptionTripId(trip.trip_id);
      setExceptionEventType(newStatus === 'Cancelled' ? 'Cancellation' : 'Breakdown');
      setExceptionDialogOpen(true);
    } else {
      // Clear any pending exception if status moves away
      updateTrip(trip.trip_id, 'pending_exception', null);
      updateTrip(trip.trip_id, 'trip_status', newStatus);
    }
  };

  // Exception field handlers
  const handleExceptionReasonChange = (tripId: string, reason: string) => {
    setTrips(prev => prev.map(trip => {
      if (trip.trip_id === tripId) {
        return {
          ...trip,
          pending_exception: {
            ...trip.pending_exception,
            reason: reason,
            payment_decision: trip.pending_exception?.payment_decision || 'NO_PAYMENT' as const,
            notes: trip.pending_exception?.notes || ''
          }
        };
      }
      return trip;
    }));
  };

  const handleExceptionPaymentDecisionChange = (tripId: string, payment_decision: string) => {
    setTrips(prev => prev.map(trip => {
      if (trip.trip_id === tripId) {
        return {
          ...trip,
          pending_exception: {
            ...trip.pending_exception,
            reason: trip.pending_exception?.reason || '',
            payment_decision: payment_decision as 'NO_PAYMENT' | 'ONLY_HALT_BATTA' | 'FULL_PAYMENT',
            notes: trip.pending_exception?.notes || ''
          }
        };
      }
      return trip;
    }));
  };

  const handleExceptionNotesChange = (tripId: string, notes: string) => {
    setTrips(prev => prev.map(trip => {
      if (trip.trip_id === tripId) {
        return {
          ...trip,
          pending_exception: {
            ...trip.pending_exception,
            reason: trip.pending_exception?.reason || '',
            payment_decision: trip.pending_exception?.payment_decision || 'NO_PAYMENT' as const,
            notes: notes
          }
        };
      }
      return trip;
    }));
  };

  // Save all changes
  const saveAllChanges = async () => {
    setSaving(true);
    try {
      // Find changed trips
      const changedTrips = trips.filter((trip, index) => {
        return JSON.stringify(trip) !== JSON.stringify(originalTrips[index]);
      });

      if (changedTrips.length === 0) {
        toast({
          title: 'No Changes',
          description: 'No changes to save.',
        });
        return;
      }

      // Validate all Cancelled/Breakdown trips have complete exception details
      const incompleteTrips = changedTrips.filter(trip => {
        const isExceptional = trip.trip_status === 'Cancelled' || trip.trip_status === 'Breakdown';
        if (isExceptional) {
          const validation = validateExceptionDetails(trip);
          return !validation.isValid;
        }
        return false;
      });

      if (incompleteTrips.length > 0) {
        const firstIncomplete = incompleteTrips[0];
        toast({
          title: 'Cannot Save',
          description: `Trip ${firstIncomplete.service_id} is missing required exception details. Please fill all fields (Reason, Payment Decision, Notes) before saving.`,
          variant: 'destructive',
        });
        setSaving(false);
        return;
      }

      for (const trip of changedTrips) {
        // Build payload for RPC
        const payload = {
          trip: {
            trip_id: trip.trip_id,
            service_id: trip.service_id,
            vehicle_number: trip.vehicle_number,
            departure_datetime: trip.departure_datetime,
            trip_status: trip.trip_status,
          },
          trip_staff_assignments: [
            ...(trip.assigned_drivers || []).map(ad => ({
              staff_id: ad.driver_id,
              staff_type: 'Driver' as const,
              slot_number: ad.slot_number
            })),
            ...(trip.assigned_helpers || []).map(ah => ({
              staff_id: ah.helper_id,
              staff_type: 'Helper' as const,
              slot_number: ah.slot_number
            }))
          ],
          trip_events: (trip.trip_status === 'Cancelled' || trip.trip_status === 'Breakdown') && trip.pending_exception
            ? [{
              event_type: (trip.trip_status === 'Cancelled' ? 'Cancellation' : 'Breakdown') as 'Cancellation' | 'Breakdown',
              reason: trip.pending_exception.reason as string,
              notes: trip.pending_exception.notes,
              payment_decision: trip.pending_exception.payment_decision,
              created_by_admin_id: opsTeamId || null,
            }]
            : [],
        };
        const { error } = await (supabase as any).rpc('upsert_trip_with_staff', {
          p_trip: payload.trip,
          p_trip_staff_assignments: payload.trip_staff_assignments,
          p_trip_events: payload.trip_events,
        });
        if (error) throw error;
      }

      toast({
        title: 'Success',
        description: `Successfully updated ${changedTrips.length} trip(s)`,
      });

      // Refetch the latest data from the database
      const date = getCurrentDate();
      const updatedTrips = await fetchTripsForDate(date);
      
      // Also refresh discrepancies
      await fetchDiscrepancies(date);

      // Update the trips state with the fresh data from database
      setTrips(updatedTrips);
      setOriginalTrips(JSON.parse(JSON.stringify(updatedTrips))); // Deep copy for comparison

      // Validate vehicle uniqueness after saving
      validateVehicleUniqueness(updatedTrips);
    } catch (error: any) {
      console.error('Error saving changes:', error);
      toast({
        title: 'Error',
        description: error?.message || 'Failed to save changes',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  // Mark all trips as completed
  const markAllCompleted = () => {
    setMarkingCompleted(true);
    try {
      setTrips(prev => prev.map(trip => ({ ...trip, trip_status: 'Completed' as TripStatus })));

      toast({
        title: 'Success',
        description: `Marked all trips as completed`,
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to mark trips as completed',
        variant: 'destructive',
      });
    } finally {
      setMarkingCompleted(false);
    }
  };

  // Retry loading vehicles function
  const retryLoadingVehicles = async () => {
    setStaticDataLoading(true);
    try {
      const vehiclesRes = await supabase
        .from('vehicles')
        .select('vehicle_number, make_model')
        .order('vehicle_number');

      if (vehiclesRes.data) {
        setVehicles(vehiclesRes.data);
        toast({
          title: 'Success',
          description: `Loaded ${vehiclesRes.data.length} vehicles`,
        });
      }
    } catch (error) {
      console.error('Error retrying vehicle fetch:', error);
      toast({
        title: 'Error',
        description: 'Failed to load vehicles',
        variant: 'destructive',
      });
    } finally {
      setStaticDataLoading(false);
    }
  };

  // Refresh drivers and helpers lists
  const refreshStaffLists = async () => {
    try {
      const [driversRes, helpersRes] = await Promise.all([
        supabase.from('drivers').select('driver_id, full_name').eq('status', 'Active'),
        supabase.from('helpers').select('helper_id, full_name').eq('status', 'Active')
      ]);

      if (driversRes.error) throw driversRes.error;
      if (helpersRes.error) throw helpersRes.error;

      setDrivers(driversRes.data || []);
      setHelpers(helpersRes.data || []);
    } catch (error) {
      console.error('Error refreshing staff lists:', error);
      toast({
        title: 'Error',
        description: 'Failed to refresh staff lists',
        variant: 'destructive',
      });
    }
  };


  // Handle opening staff form
  const handleAddDriver = () => {
    setStaffFormType('Driver');
    setStaffFormOpen(true);
  };

  const handleAddHelper = () => {
    setStaffFormType('Helper');
    setStaffFormOpen(true);
  };

  const handleAddVehicle = () => {
    setVehicleFormOpen(true);
  };

  // Refresh vehicle list function
  const refreshVehicleList = async () => {
    try {
      const vehiclesRes = await supabase
        .from('vehicles')
        .select('vehicle_number, make_model')
        .eq('status', 'Active')
        .order('vehicle_number');

      if (vehiclesRes.data) {
        setVehicles(vehiclesRes.data);
        toast({
          title: 'Success',
          description: `Refreshed vehicle list with ${vehiclesRes.data.length} vehicles`,
        });
      }
    } catch (error) {
      console.error('Error refreshing vehicle list:', error);
      toast({
        title: 'Error',
        description: 'Failed to refresh vehicle list',
        variant: 'destructive',
      });
    }
  };

  // Render driver assignment dropdowns
  const renderDriverAssignments = (trip: Trip) => {
    const assignments = trip.assigned_drivers || [];
    const driverSlots = [];

    for (let slotNumber = 1; slotNumber <= trip.max_drivers; slotNumber++) {
      const assignment = assignments.find(a => a.slot_number === slotNumber);
      const currentDriverId = assignment?.driver_id || null;

      driverSlots.push(
        <div key={slotNumber} className="min-w-[160px]">
          <DriverSelect
            value={currentDriverId}
            onChange={(driverId) => updateDriverAssignment(trip.trip_id, slotNumber, driverId)}
            drivers={drivers}
            placeholder={`Select Driver ${slotNumber}`}
            onAddDriver={handleAddDriver}
          />
        </div>
      );
    }

    return <div className="flex gap-2 flex-wrap">{driverSlots}</div>;
  };

  // Render helper assignment dropdowns
  const renderHelperAssignments = (trip: Trip) => {
    const assignments = trip.assigned_helpers || [];
    const helperSlots = [];

    for (let slotNumber = 1; slotNumber <= trip.max_helpers; slotNumber++) {
      const assignment = assignments.find(a => a.slot_number === slotNumber);
      const currentHelperId = assignment?.helper_id || null;

      helperSlots.push(
        <div key={slotNumber} className="min-w-[160px]">
          <HelperSelect
            value={currentHelperId}
            onChange={(helperId) => updateHelperAssignment(trip.trip_id, slotNumber, helperId)}
            helpers={helpers}
            placeholder={`Select Helper ${slotNumber}`}
            onAddHelper={handleAddHelper}
          />
        </div>
      );
    }

    return <div className="flex gap-2 flex-wrap">{helperSlots}</div>;
  };

  // Render trips table
  // Get card color based on trip status
  const getCardColor = (status: TripStatus) => {
    switch (status) {
      case 'Scheduled':
      case 'In-Progress':
        return 'border-blue-00 bg-blue-200 ';  // darker blue
      case 'Cancelled':
        return 'border-red-600 bg-red-200 ';    // darker red
      case 'Breakdown':
        return 'border-yellow-600 bg-yellow-200'; // stronger yellow
      case 'Completed':
        return 'border-green-600 bg-green-200 '; // darker green
      default:
        return 'border-gray-600 bg-gray-200'; // neutral gray
    }
  };



  // Get status text color
  const getStatusTextColor = (status: TripStatus) => {
    switch (status) {
      case 'Scheduled':
      case 'In-Progress':
        return 'text-blue-700';
      case 'Cancelled':
        return 'text-red-700';
      case 'Breakdown':
        return 'text-yellow-700';
      case 'Completed':
        return 'text-green-700';
      default:
        return 'text-gray-700';
    }
  };

  // Handle trip updates from TripCard component
  const handleTripUpdate = (tripId: string, field: string, value: any) => {
    if (field === 'vehicle_number') {
      updateTrip(tripId, 'vehicle_number', value);
    } else if (field === 'trip_status') {
      const trip = trips.find(t => t.trip_id === tripId);
      if (trip) {
        handleStatusChange(trip, value as TripStatus);
      }
    } else if (field === 'driver_assignment') {
      updateDriverAssignment(tripId, value.slotNumber, value.driverId);
    } else if (field === 'helper_assignment') {
      updateHelperAssignment(tripId, value.slotNumber, value.helperId);
    } else if (field === 'exception_reason') {
      setTrips(prev => prev.map(t =>
        t.trip_id === tripId
          ? { ...t, pending_exception: { ...t.pending_exception, reason: value } }
          : t
      ));
    } else if (field === 'exception_payment') {
      setTrips(prev => prev.map(t =>
        t.trip_id === tripId
          ? { ...t, pending_exception: { ...t.pending_exception, payment_decision: value } }
          : t
      ));
    } else if (field === 'exception_notes') {
      setTrips(prev => prev.map(t =>
        t.trip_id === tripId
          ? { ...t, pending_exception: { ...t.pending_exception, notes: value } }
          : t
      ));
    } else if (field === 'pending_exception') {
      updateTrip(tripId, 'pending_exception', value);
    }
  };

  // Handle exception save from TripCard dialog
  const handleSaveException = async (tripId: string, exceptionDetails: TripExceptionDetails) => {
    updateTrip(tripId, 'pending_exception', exceptionDetails);
  };

  const renderTripsCards = () => {
    if (loading) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      );
    }

    if (trips.length === 0) {
      return (
        <div className="text-center py-8 text-muted-foreground">
          No trips scheduled for this date
        </div>
      );
    }

    const sortedTrips = sortServicesByPriority(trips);

    return (
      <div className="space-y-6">
        {ROUTE_PRIORITY_ORDER.map((routeName, routeIndex) => {
          const routeTrips = sortedTrips.filter(trip =>
            tripMatchesRoute(trip, routeName)
          );

          if (routeTrips.length === 0) return null;

          // Determine color based on route group index for alternating colors (same as normal view)
          const isEvenIndex = routeIndex % 2 === 0;
          const headerColor = isEvenIndex ? 'bg-orange-100 border-orange-200' : 'bg-blue-100 border-blue-200';
          const textColor = isEvenIndex ? 'text-orange-800' : 'text-yellow-800';

          return (
            <div key={routeName} className="space-y-3">
              <div className={`${headerColor} border-l-4 rounded-r-lg px-4 py-3`}>
                <h3 className={`text-lg font-semibold ${textColor}`}>
                  {routeName} Route
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {routeTrips.map((trip) => (
                  <BulkUpdateTripCard
                    key={trip.trip_id}
                    trip={trip}
                    trips={trips}
                    vehicles={vehicles}
                    drivers={drivers}
                    helpers={helpers}
                    onUpdate={handleTripUpdate}
                    onAddDriver={handleAddDriver}
                    onAddHelper={handleAddHelper}
                    onAddVehicle={handleAddVehicle}
                    onSaveException={handleSaveException}
                    discrepancies={discrepancies.get(trip.service_id) || []}
                    vehicleDiscrepancy={vehicleDiscrepancies.get(trip.service_id)}
                    statusDiscrepancy={statusDiscrepancies.get(trip.service_id)}
                  />
                ))}
              </div>
            </div>
          );
        })}

        {/* Show any remaining trips that don't match the priority routes */}
        {(() => {
          const remainingTrips = sortedTrips.filter(trip =>
            !ROUTE_PRIORITY_ORDER.some(routeName =>
              tripMatchesRoute(trip, routeName)
            )
          );

          if (remainingTrips.length === 0) return null;

          return (
            <div className="space-y-3">
              <div className="bg-gray-100 border-gray-200 border-l-4 rounded-r-lg px-4 py-3">
                <h3 className="text-lg font-semibold text-gray-800">
                  Other Routes
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {remainingTrips.map((trip) => (
                  <BulkUpdateTripCard
                    key={trip.trip_id}
                    trip={trip}
                    trips={trips}
                    vehicles={vehicles}
                    drivers={drivers}
                    helpers={helpers}
                    onUpdate={handleTripUpdate}
                    onAddDriver={handleAddDriver}
                    onAddHelper={handleAddHelper}
                    onAddVehicle={handleAddVehicle}
                    onSaveException={handleSaveException}
                    discrepancies={discrepancies.get(trip.service_id) || []}
                    vehicleDiscrepancy={vehicleDiscrepancies.get(trip.service_id)}
                    statusDiscrepancy={statusDiscrepancies.get(trip.service_id)}
                  />
                ))}
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  const renderTripsTable = () => {
    if (loading) {
      return (
        <div className="space-y-4">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      );
    }

    if (trips.length === 0) {
      return (
        <div className="text-center py-8 text-muted-foreground">
          No trips scheduled for this date
        </div>
      );
    }

    return (
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service ID</TableHead>
              <TableHead>Service Name</TableHead>
              <TableHead>Vehicle Number</TableHead>
              <TableHead>Driver(s)</TableHead>
              <TableHead>Helper(s)</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>

            {(() => {
              const renderedRows: React.ReactNode[] = [];
              let currentRouteGroup = '';

              trips.forEach((trip, index) => {
                // Find which route group this trip belongs to
                // Use the first matching route from priority order to ensure consistent grouping
                const routeGroup = ROUTE_PRIORITY_ORDER.find(routeName =>
                  tripMatchesRoute(trip, routeName)
                );

                // Add route group header if it's a new group
                if (routeGroup && routeGroup !== currentRouteGroup) {
                  currentRouteGroup = routeGroup;
                  // Determine color based on route group index for alternating colors
                  const routeGroupIndex = ROUTE_PRIORITY_ORDER.findIndex(route => route === routeGroup);
                  const isEvenIndex = routeGroupIndex % 2 === 0;
                  const headerColor = isEvenIndex ? 'bg-orange-100 border-orange-200' : 'bg-blue-100 border-blue-200';
                  const textColor = isEvenIndex ? 'text-orange-800' : 'text-yellow-800';

                  renderedRows.push(
                    <TableRow key={`header-${routeGroup}`} className={`${headerColor} border-l-4`}>
                      <TableCell colSpan={6} className={`font-semibold text-left py-3 ${textColor} pl-4`}>
                        {routeGroup} Route
                      </TableCell>
                    </TableRow>
                  );
                }

                // Check if this trip's vehicle is duplicated
                const { isDuplicate, existingTrip } = trip.vehicle_number 
                  ? checkVehicleDuplicate(trip.vehicle_number, trip.trip_id)
                  : { isDuplicate: false, existingTrip: undefined };
                
                // Debug logging for production debugging
                if (isDuplicate) {
                  console.log('Duplicate detected:', {
                    tripId: trip.trip_id,
                    vehicle: trip.vehicle_number,
                    existingTripId: existingTrip?.trip_id,
                    existingServiceId: existingTrip?.service_id,
                    isDuplicate: isDuplicate,
                    hasExistingTrip: !!existingTrip
                  });
                }

                // Add the trip row
                const tripDiscrepancies = discrepancies.get(trip.service_id) || [];
                const isPopoverOpen = openDiscrepancyPopover === trip.service_id;
                renderedRows.push(
                  <TableRow key={trip.trip_id}>
                    <TableCell className="font-mono text-sm">
                      <div className="flex items-center gap-2 relative">
                        <span>{trip.service_id}</span>
                        {tripDiscrepancies.length > 0 && (
                          <Popover open={isPopoverOpen} onOpenChange={(open) => setOpenDiscrepancyPopover(open ? trip.service_id : null)}>
                            <PopoverTrigger asChild>
                              <button
                                type="button"
                                className="focus:outline-none"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenDiscrepancyPopover(isPopoverOpen ? null : trip.service_id);
                                }}
                              >
                                <Info className={`h-4 w-4 ${isPopoverOpen ? 'text-red-700' : 'text-red-500'} cursor-pointer hover:text-red-700 transition-colors`} />
                              </button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80 p-3" align="start">
                              <div className="space-y-2">
                                <div className="font-semibold text-red-600 text-sm mb-2">Discrepancies Found:</div>
                                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                                  {tripDiscrepancies.map((msg, idx) => (
                                    <div key={idx} className="text-xs text-gray-700 bg-red-50 p-2 rounded border border-red-100">
                                      {msg}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </PopoverContent>
                          </Popover>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{trip.service_name}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <VehicleSelect
                          value={trip.vehicle_number}
                          onChange={(vehicleNumber) => updateTrip(trip.trip_id, 'vehicle_number', vehicleNumber)}
                          vehicles={vehicles}
                        />
                        {isDuplicate && existingTrip && (
                          <div className="text-xs text-red-600 bg-red-50 p-1.5 rounded border border-red-200 mt-1">
                            <div className="flex items-start gap-1">
                              <Info className="h-3 w-3 text-red-500 mt-0.5 flex-shrink-0" />
                              <span className="font-bold">
                                Vehicle already assigned to Service {existingTrip.service_id}
                              </span>
                            </div>
                          </div>
                        )}
                        {vehicleDiscrepancies.has(trip.service_id) && (
                          <div className="text-xs text-red-600 bg-red-50 p-1.5 rounded border border-red-200 mt-1">
                            <div className="flex items-start gap-1">
                              <Info className="h-3 w-3 text-red-500 mt-0.5 flex-shrink-0" />
                              <span className="font-bold">{vehicleDiscrepancies.get(trip.service_id)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{renderDriverAssignments(trip)}</TableCell>
                    <TableCell>{renderHelperAssignments(trip)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Select
                          value={trip.trip_status}
                          onValueChange={(status) => handleStatusChange(trip, status as TripStatus)}
                        >
                          <SelectTrigger className="w-[180px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(enums.trip_status_enum || []).map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {statusDiscrepancies.has(trip.service_id) && (
                          <div className="text-xs text-red-600 bg-red-50 p-1.5 rounded border border-red-200 mt-1">
                            <div className="flex items-start gap-1">
                              <Info className="h-3 w-3 text-red-500 mt-0.5 flex-shrink-0" />
                              <span className="font-bold">{statusDiscrepancies.get(trip.service_id)}</span>
                            </div>
                          </div>
                        )}
                        {(trip.trip_status === 'Cancelled' || trip.trip_status === 'Breakdown') && (
                          <>
                            {trip.pending_exception && (trip.pending_exception.reason || trip.pending_exception.payment_decision || trip.pending_exception.notes) && (
                              <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs space-y-1 relative">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleEditExceptionDetails(trip)}
                                  className="absolute top-1 right-1 h-6 w-6 p-0 hover:bg-blue-100"
                                  title="Edit exception details"
                                >
                                  <Edit className="h-3 w-3 text-blue-600" />
                                </Button>
                                {trip.pending_exception.reason && (
                                  <div><strong>Reason:</strong> {trip.pending_exception.reason}</div>
                                )}
                                {trip.pending_exception.payment_decision && (
                                  <div><strong>Payment Decision:</strong> {trip.pending_exception.payment_decision}</div>
                                )}
                                {trip.pending_exception.notes && (
                                  <div><strong>Notes:</strong> {trip.pending_exception.notes}</div>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              });

              return renderedRows;
            })()}
          </TableBody>
        </Table>
      </div>
    );
  };

  

  const hasTrips = trips.length > 0;

  // On exception dialog confirm, persist the details in trip state and set status
  const handleExceptionDialogSubmit = (details: TripExceptionDetails) => {
    if (!exceptionTripId) return;

    // Form validation is handled by zod schema in TripExceptionDialog
    // If we reach here, all fields are valid
    setTrips(prev => prev.map(t => t.trip_id === exceptionTripId ? ({
      ...t,
      trip_status: exceptionEventType === 'Cancellation' ? 'Cancelled' : 'Breakdown',
      pending_exception: details
    }) : t));
    setExceptionDialogOpen(false);
    setExceptionTripId(null);
  };

  // Handle edit of existing exception details
  const handleEditExceptionDetails = (trip: Trip) => {
    setExceptionTripId(trip.trip_id);
    setExceptionEventType(trip.trip_status === 'Cancelled' ? 'Cancellation' : 'Breakdown');
    setExceptionDialogOpen(true);
  };


  // <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 p-2 md:hidden">
  // <div className="flex gap-2">
  return (
      <div className="min-h-screen flex flex-col">
        {/* Sticky Header with Tabs and Date Selector */}
        <div className="sticky top-0 left-0 right-0 z-30 w-full bg-white border-b shadow-sm">
          <div className="p-6 pb-4">
            {staticDataLoading && (
              <Alert className="border-blue-200 bg-blue-50 text-blue-800 mb-4">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <AlertDescription>
                  Loading drivers, helpers, and vehicles...
                </AlertDescription>
              </Alert>
            )}

            {!staticDataLoading && vehicles.length === 0 && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="flex items-center justify-between">
                  <span>Warning: No vehicles loaded! This may cause issues with the vehicle dropdown.</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={retryLoadingVehicles}
                    className="ml-4"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Retry
                  </Button>
                </AlertDescription>
              </Alert>
            )}

          </div>

          {/* Header with Action Buttons - Desktop Only */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-end gap-4 mb-5">
            {/* Action Buttons - Desktop Only */}
            <div className="hidden md:flex flex-row gap-2">
              <Button
                onClick={markAllCompleted}
                disabled={markingCompleted || !hasTrips}
                variant="outline"
                size="lg"
                className="flex items-center gap-2"
              >
                <CheckCircle2 className="h-4 w-4" />
                {markingCompleted ? 'Marking...' : 'Mark All Completed'}
              </Button>
              <Button
                onClick={saveAllChanges}
                disabled={!hasChanges || saving}
                size="lg"
                className="min-w-[120px]"
              >
                {saving ? 'Saving...' : 'Save All Changes'}
              </Button>
            </div>
          </div>

          {/* Date Selector - Always visible and sticky */}
          <div className="sticky top-[calc(whatever your header height is)] z-20 flex flex-row items-center justify-between gap-3 md:gap-4 p-3 md:p-4 border rounded-lg bg-muted/50">

            {/* Date Information */}
            <div className="flex-1 max-w-[210px]">
              <Popover open={dateSelectorOpen} onOpenChange={setDateSelectorOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    data-empty={!customDate}
                    className="data-[empty=true]:text-muted-foreground w-[210px] justify-start text-left font-normal px-3 py-2"
                  >
                    <CalendarIcon className="mr-2 h-5 w-5" />
                    {customDate ? (
                      <span className="text-xl sm:text-2xl font-bold text-green-600">
                        {format(customDate, 'dd MMM yyyy')}
                      </span>
                    ) : (
                      <span>Pick a date</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <CalenderShadCN
                    mode="single"
                    selected={customDate}
                    onSelect={(date) => {
                      if (date) setCustomDate(date);
                      setDateSelectorOpen(false);
                    }}
                    captionLayout="dropdown"
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* View Toggle - Right of Date Selector */}
            <ToggleGroup
              type="single"
              value={viewType}
              onValueChange={(value) => {
                if (value) setViewType(value as ViewType);
              }}
              className="rounded-md bg-muted p-1 flex-shrink-0 ml-2"
            >
              <ToggleGroupItem value="table" aria-label="Table view" className="h-8 w-8 p-0">
                <List className="h-4 w-4" />
              </ToggleGroupItem>
              <ToggleGroupItem value="card" aria-label="Card view" className="h-8 w-8 p-0">
                <LayoutGrid className="h-4 w-4" />
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          
        </div>


      {/* Main Content Area - Unified Scroll */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6">
          <div className="space-y-4">
            {customDate ? (
              viewType === 'table' ? renderTripsTable() : renderTripsCards()
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">Select a Date</h3>
                <p className="text-sm">Choose a date above to view and manage trips</p>
              </div>
            )}
          </div>
        </div>
      </div>


      <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 px-1 py-1 md:hidden w-full max-w-full">
        <div className="flex gap-1 w-full max-w-full">
          <Button
            onClick={markAllCompleted}
            disabled={markingCompleted || !hasTrips}
            variant="outline"
            size="sm"
            className="flex-1 flex items-center justify-center gap-1 min-w-0 px-2 py-2 text-sm"
          >
            <CheckCircle2 className="h-5 w-5" />
            {markingCompleted ? 'Marking...' : 'Mark All Completed'}
          </Button>
          <Button
            onClick={saveAllChanges}
            disabled={!hasChanges || saving}
            size="sm"
            className="flex-1 min-w-0 px-2 py-2 text-sm"
          >
            {saving ? 'Saving...' : 'Save All Changes'}
          </Button>
        </div>
      </div>

      {/* Add bottom padding on mobile to prevent content from being hidden behind sticky footer */}
      <div className="h-20 md:hidden"></div>


      <TripExceptionDialog
        open={exceptionDialogOpen}
        onOpenChange={(open) => {
          // Allow closing - form validation will prevent submission if fields are incomplete
          setExceptionDialogOpen(open);
          if (!open) {
            setExceptionTripId(null);
          }
        }}
        eventType={exceptionEventType}
        initialReason={trips.find(trip => trip.trip_id === exceptionTripId)?.pending_exception?.reason}
        initialNotes={trips.find(trip => trip.trip_id === exceptionTripId)?.pending_exception?.notes}
        initialPaymentDecision={trips.find(trip => trip.trip_id === exceptionTripId)?.pending_exception?.payment_decision as 'NO_PAYMENT' | 'ONLY_HALT_BATTA' | 'FULL_PAYMENT'}
        onSubmit={handleExceptionDialogSubmit}
        />

      <StaffForm
        isOpen={staffFormOpen}
        onOpenChange={(open) => {
          setStaffFormOpen(open);
          if (!open) {
            // Refresh staff lists when form is closed (after successful creation)
            refreshStaffLists();
          }
        }}
        staff={null}
        staffType={staffFormType}
        />

      <Sheet open={vehicleFormOpen} onOpenChange={setVehicleFormOpen}>
        <SheetContent className="w-full sm:max-w-3xl p-0 flex flex-col">
          <VehicleForm
            onCancel={() => setVehicleFormOpen(false)}
            onSuccess={() => {
              setVehicleFormOpen(false);
              // Refresh vehicle list when form is closed (after successful creation)
              refreshVehicleList();
            }}
            vehicleToEdit={null}
          />
        </SheetContent>
      </Sheet>

      {/* Duplicate Vehicle Warning Dialog */}
      <AlertDialog open={duplicateVehicleDialog.open} onOpenChange={(open) => 
        setDuplicateVehicleDialog(prev => ({ ...prev, open }))
      }>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-600" />
              Vehicle Already Assigned
            </AlertDialogTitle>
            <AlertDialogDescription>
              <div className="space-y-2">
                <p>
                  Vehicle <strong>{duplicateVehicleDialog.vehicleNumber}</strong> is already assigned to another trip on this date.
                </p>
                <p>
                  <strong>Existing Trip:</strong> {duplicateVehicleDialog.existingServiceId} ({duplicateVehicleDialog.existingTripId})
                </p>
                <p className="text-sm text-amber-600 font-medium">
                  Every trip should be assigned a unique vehicle. Are you sure you want to proceed with this assignment?
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDuplicateVehicleDialog(prev => ({ ...prev, open: false }))}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={duplicateVehicleDialog.onConfirm}
              className="bg-red-600 hover:bg-red-700"
            >
              Assign Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

        </div>

  );
};


export default BulkUpdateTripsPage;