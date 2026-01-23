import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { ChevronsUpDown, Check, Plus, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useEnums } from '@/contexts/EnumContext';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

// Types
type TripStatus = 'Scheduled' | 'In-Progress' | 'Cancelled' | 'Breakdown' | 'Completed';
type TripExceptionDetails = {
  reason: string;
  payment_decision: string;
  notes?: string;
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
};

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

type BulkUpdateTripCardProps = {
  trip: Trip;
  trips: Trip[]; // All trips to check for duplicates
  vehicles: Vehicle[];
  drivers: Driver[];
  helpers: Helper[];
  onUpdate: (tripId: string, field: string, value: any) => void;
  onAddDriver?: () => void;
  onAddHelper?: () => void;
  onAddVehicle?: () => void;
  onSaveException?: (tripId: string, exceptionDetails: TripExceptionDetails) => Promise<void> | void;
  discrepancies?: string[];
  vehicleDiscrepancy?: string;
  statusDiscrepancy?: string;
};

// Vehicle Select Component
type VehicleSelectProps = {
  value: string;
  onChange: (value: string) => void;
  vehicles: Vehicle[];
  onAddVehicle?: () => void;
};

const VehicleSelect: React.FC<VehicleSelectProps> = ({ value, onChange, vehicles, onAddVehicle }) => {
  const safeVehicles = Array.isArray(vehicles) ? vehicles : [];
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className={cn(
            "w-full justify-between",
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
          <CommandList>
            <CommandGroup>
              {safeVehicles.map((vehicle) => (
                <CommandItem
                  key={vehicle.vehicle_number}
                  value={vehicle.vehicle_number}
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
                  {vehicle.vehicle_number}{vehicle.status === 'Accident' ? ' (Accident)' : ''} - {vehicle.make_model}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
          
        </Command>
      </PopoverContent>
    </Popover>
  );
};

// Driver Select Component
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
            "w-full justify-between",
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

// Helper Select Component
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
            "w-full justify-between",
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

// Main BulkUpdateTripCard Component
const BulkUpdateTripCard: React.FC<BulkUpdateTripCardProps> = ({
  trip,
  trips,
  vehicles,
  drivers,
  helpers,
  onUpdate,
  onAddDriver,
  onAddHelper,
  onAddVehicle,
  onSaveException,
  discrepancies = [],
  vehicleDiscrepancy,
  statusDiscrepancy
}) => {
  const { enums } = useEnums();
  const [showExceptionDetails, setShowExceptionDetails] = useState(
    trip.trip_status === 'Cancelled' || trip.trip_status === 'Breakdown'
  );
  const [exceptionDialogOpen, setExceptionDialogOpen] = useState(false);
  const [discrepancyPopoverOpen, setDiscrepancyPopoverOpen] = useState(false);

  // Get status color for the color bar
  const getStatusColor = (status: TripStatus): string => {
    switch (status) {
      case 'Scheduled':
      case 'In-Progress':
        return 'bg-blue-500';
      case 'Cancelled':
        return 'bg-red-500';
      case 'Breakdown':
        return 'bg-yellow-500';
      case 'Completed':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  // Handle status change
  const handleStatusChange = (newStatus: TripStatus) => {
    onUpdate(trip.trip_id, 'trip_status', newStatus);

    // Show/hide exception details based on status
    const shouldShowException = newStatus === 'Cancelled' || newStatus === 'Breakdown';
    setShowExceptionDetails(shouldShowException);
  };

  // Handle driver assignment update
  const updateDriverAssignment = (slotNumber: number, driverId: string | null) => {
    onUpdate(trip.trip_id, 'driver_assignment', { slotNumber, driverId });
  };

  // Handle helper assignment update
  const updateHelperAssignment = (slotNumber: number, helperId: string | null) => {
    onUpdate(trip.trip_id, 'helper_assignment', { slotNumber, helperId });
  };

  // Handle edit exception details
  const handleEditException = () => {
    setExceptionDialogOpen(true);
  };

  const handleExceptionDialogSubmit = async (details: TripExceptionDetails) => {
    if (onSaveException) {
      await onSaveException(trip.trip_id, details);
    }
    setExceptionDialogOpen(false);
  };

  return (
    <Card className="w-full max-w-md mx-auto bg-white">
      {/* Status Color Bar */}
      <div className={cn("h-2 w-full rounded-t-lg", getStatusColor(trip.trip_status))} />

      <CardContent className="p-3 sm:p-4">
        {/* Service ID and Route */}
        <div className="mb-3 sm:mb-4">
          <div className="flex items-center gap-2 relative">
            <div className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">
              {trip.service_id}
            </div>
            {discrepancies.length > 0 && (
              <Popover open={discrepancyPopoverOpen} onOpenChange={setDiscrepancyPopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="focus:outline-none flex-shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDiscrepancyPopoverOpen(!discrepancyPopoverOpen);
                    }}
                  >
                    <Info className={`h-4 w-4 ${discrepancyPopoverOpen ? 'text-red-700' : 'text-red-500'} cursor-pointer hover:text-red-700 transition-colors`} />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-3" align="start">
                  <div className="space-y-2">
                    <div className="font-semibold text-red-600 text-sm mb-2">Discrepancies Found:</div>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto">
                      {discrepancies.map((msg, idx) => (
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
          <div className="text-xs sm:text-sm text-gray-600">
            {trip.service_name.replace(trip.service_id, '').trim()}
          </div>
        </div>

        {/* Main Form Fields */}
        <div className="space-y-2 sm:space-y-3">
          {/* Vehicle */}
          <div>
            <Label className="text-xs sm:text-sm font-medium text-gray-700 mb-1 block">Vehicle</Label>
            <VehicleSelect
              value={trip.vehicle_number}
              onChange={(value) => onUpdate(trip.trip_id, 'vehicle_number', value)}
              vehicles={vehicles}
              onAddVehicle={onAddVehicle}
            />
            {vehicleDiscrepancy && (
              <div className="text-xs text-red-600 bg-red-50 p-1.5 rounded border border-red-200 mt-1">
                <div className="flex items-start gap-1">
                  <Info className="h-3 w-3 text-red-500 mt-0.5 flex-shrink-0" />
                  <span className="font-bold">{vehicleDiscrepancy}</span>
                </div>
              </div>
            )}
          </div>

          {/* Drivers */}
          {Array.from({ length: trip.max_drivers }, (_, i) => {
            const slotNumber = i + 1;
            const assignment = trip.assigned_drivers?.find(a => a.slot_number === slotNumber);
            const currentDriverId = assignment?.driver_id || null;

            const driver = trip.assigned_drivers?.[i];
            const driverId = driver?.driver_id || null;

            return (
              <div key={i}>
                <Label className="text-xs sm:text-sm font-medium text-gray-700 mb-1 block">
                  Driver {slotNumber}
                </Label>
                <DriverSelect
                  value={driverId}
                  onChange={(driverId) => updateDriverAssignment(slotNumber, driverId)}
                  drivers={drivers}
                  placeholder={`Select Driver ${slotNumber}`}
                  onAddDriver={onAddDriver}
                />
              </div>
            );
          })}

          {/* Helpers */}
          {Array.from({ length: trip.max_helpers }, (_, i) => {
            const slotNumber = i + 1;
            const assignment = trip.assigned_helpers?.find(a => a.slot_number === slotNumber);
            const currentHelperId = assignment?.helper_id || null;
            const helper = trip.assigned_helpers?.[i];
            const helperId = helper?.helper_id || null;

            return (
              <div key={i}>
                <Label className="text-xs sm:text-sm font-medium text-gray-700 mb-1 block">
                  Helper {slotNumber}
                </Label>
                <HelperSelect
                  value={helperId}
                  onChange={(helperId) => updateHelperAssignment(slotNumber, helperId)}
                  helpers={helpers}
                  placeholder={`Select Helper ${slotNumber}`}
                  onAddHelper={onAddHelper}
                />
              </div>
            );
          })}

          {/* Status */}
          <div>
            <Label className="text-xs sm:text-sm font-medium text-gray-700 mb-1 block">Status</Label>
            <Select
              value={trip.trip_status}
              onValueChange={handleStatusChange}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Scheduled">Scheduled</SelectItem>
                <SelectItem value="In-Progress">In-Progress</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
                <SelectItem value="Breakdown">Breakdown</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
              </SelectContent>
            </Select>
            {statusDiscrepancy && (
              <div className="text-xs text-red-600 bg-red-50 p-1.5 rounded border border-red-200 mt-1">
                <div className="flex items-start gap-1">
                  <Info className="h-3 w-3 text-red-500 mt-0.5 flex-shrink-0" />
                  <span className="font-bold">{statusDiscrepancy}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Exception Details */}
        {showExceptionDetails && (
          <div className="mt-4 pt-4 border-t border-red-200 bg-red-50 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium text-red-800">Exception Details</h4>
              <Button
                variant="outline"
                size="sm"
                onClick={handleEditException}
                className="text-red-700 border-red-300 hover:bg-red-100"
              >
                Edit
              </Button>
            </div>
            {trip.pending_exception ? (
              <div className="space-y-1 text-xs text-red-700">
                <div><strong>Reason:</strong> {trip.pending_exception.reason || 'Not specified'}</div>
                <div><strong>Payment:</strong> {trip.pending_exception.payment_decision || 'Not specified'}</div>
                {trip.pending_exception.notes && (
                  <div><strong>Notes:</strong> {trip.pending_exception.notes}</div>
                )}
              </div>
            ) : (
              <p className="text-xs text-red-600">No details provided yet. Click Edit to add details.</p>
            )}
          </div>
        )}

        {/* Exception Dialog */}
        <Dialog open={exceptionDialogOpen} onOpenChange={setExceptionDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Exception Details</DialogTitle>
            </DialogHeader>
            <ExceptionForm
              initialData={trip.pending_exception}
              onSubmit={handleExceptionDialogSubmit}
              onCancel={() => setExceptionDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

// Exception Form Component
type ExceptionFormProps = {
  initialData?: TripExceptionDetails | null;
  onSubmit: (data: TripExceptionDetails) => void;
  onCancel: () => void;
};

const ExceptionForm: React.FC<ExceptionFormProps> = ({ initialData, onSubmit, onCancel }) => {
  const [reason, setReason] = useState(initialData?.reason || '');
  const [paymentDecision, setPaymentDecision] = useState(initialData?.payment_decision || 'NO_PAYMENT');
  const [notes, setNotes] = useState(initialData?.notes || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      reason,
      payment_decision: paymentDecision,
      notes: notes || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="reason">Reason</Label>
        <Textarea
          id="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Enter reason for cancellation/breakdown"
          required
        />
      </div>
      
      <div>
        <Label htmlFor="payment">Payment Decision</Label>
        <Select value={paymentDecision} onValueChange={setPaymentDecision}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="NO_PAYMENT">No Payment</SelectItem>
            <SelectItem value="FULL_PAYMENT">Full Payment</SelectItem>
            <SelectItem value="PARTIAL_PAYMENT">Partial Payment</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      <div>
        <Label htmlFor="notes">Notes (Optional)</Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Additional notes"
        />
      </div>
      
      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          Save
        </Button>
      </div>
    </form>
  );
};

export default BulkUpdateTripCard;