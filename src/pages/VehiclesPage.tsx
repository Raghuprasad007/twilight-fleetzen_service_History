import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from '@/components/ui/badge';

import { Search, Plus, LayoutGrid, List, Columns3, AlertCircle, Edit } from 'lucide-react';
import VehicleForm from '@/components/vehicles/VehicleForm';
import VehicleCard, { Vehicle } from '@/components/vehicles/VehicleCard';
import ColumnChooser from '@/components/vehicles/ColumnChooser';
import { getStatusBadgeClassName } from '@/components/vehicles/utils';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAuth } from '@/contexts/AuthContext';
import VehicleStatusBadge from '@/components/vehicles/VehicleStatusBadge';

const fetchVehicles = async (): Promise<Vehicle[]> => {
  const { data, error } = await supabase
    .from('vehicles')
    .select('*, ops_team(name)');

  if (error) {
    console.error('fetchVehicles error:', error);
    throw new Error(error.message || 'Failed to fetch vehicles');
  }

  // ensure we never return null to callers
  return (data ?? []) as Vehicle[];
};

const allColumns: { key: string; label: string }[] = [
    { key: 'vehicle_number', label: 'License Plate' },
    { key: 'make_model', label: 'Make & Model' },
    { key: 'fleet_manager', label: 'Fleet Manager' },
    { key: 'body_type', label: 'Body Type' },
    { key: 'type', label: 'Type' },
    { key: 'chassis_number', label: 'Chassis Number' },
    { key: 'current_odometer', label: 'Odometer' },
    { key: 'ownership', label: 'Ownership' },
    { key: 'product_type', label: 'Product Type' },
    { key: 'registration_date', label: 'Registration Date' },
    { key: 'engine_number', label: 'Engine Number' },
    { key: 'gps_id', label: 'GPS ID' },
    { key: 'owner_name', label: 'Owner Name' },
    { key: 'seat_capacity', label: 'Seat Capacity' },
    { key: 'fuel_tank_capacity', label: 'Fuel Tank Capacity' },
    { key: 'fuel_card_number', label: 'Fuel Card Number' },
    { key: 'parking_location_id', label: 'Parking Location' },
    { key: 'status', label: 'Status' },
];

const defaultVisibleColumns: string[] = ['vehicle_number', 'make_model', 'fleet_manager', 'body_type', 'type', 'chassis_number', 'status'];

const VehiclesPage = () => {
  const queryClient = useQueryClient();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [vehicleToEdit, setVehicleToEdit] = useState<Vehicle | null>(null);
  const [view, setView] = useState<'table' | 'card'>('table');
  const [isColumnChooserOpen, setIsColumnChooserOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMakeModel, setFilterMakeModel] = useState('all');
  const { role } = useAuth();

  const { data: vehicles, isLoading, error } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(
    allColumns.reduce((acc, col) => {
        acc[col.key] = defaultVisibleColumns.includes(col.key);
        return acc;
    }, {} as Record<string, boolean>)
  );

  const filteredVehicles = useMemo(() => {
    if (!vehicles) return [];
    
    return vehicles.filter(vehicle => {
      const searchMatch = searchTerm.trim() === '' ||
        allColumns.some(col => {
          if (visibleColumns[col.key]) {
            let value;
            if (col.key === 'fleet_manager') {
              value = vehicle.ops_team?.name;
            } else {
              value = vehicle[col.key as keyof Vehicle];
            }
            return value?.toString().toLowerCase().includes(searchTerm.toLowerCase());
          }
          return false;
        });

      const filterMatch = filterMakeModel === 'all' || vehicle.make_model === filterMakeModel;
      
      return searchMatch && filterMatch;
    });
  }, [vehicles, searchTerm, filterMakeModel, visibleColumns]);
  
  const makeModelOptions = useMemo(() => {
    if (!vehicles) return [];
    return [...new Set(vehicles.map(v => v.make_model))];
  }, [vehicles]);

  const renderCell = (vehicle: Vehicle, columnKey: string) => {
    if (columnKey === 'fleet_manager') {
      return vehicle.ops_team?.name ?? '-';
    }
    const value = vehicle[columnKey as keyof Omit<Vehicle, 'ops_team'>];
    switch (columnKey) {
        case 'parking_location_id': {
            const parkingLocation = value as string | null;
            if (!parkingLocation) return '-';
            const locationNames: Record<string, string> = {
              'Mehd_Hyd': 'Mehdipatnam, Hyderabad',
              'Miyapur_Hyd': 'Miyapur, Hyderabad',
            };
            return (
              <Badge variant="secondary" className="text-xs">
                {locationNames[parkingLocation] || parkingLocation}
              </Badge>
            );
        }
        case 'status':
            return <VehicleStatusBadge status={value as Vehicle['status']} />;
        case 'chassis_number':
            return value ? `...${String(value).slice(-5)}` : '-';
        case 'current_odometer':
            return value ? `${(value as number).toLocaleString()} km` : '-';
        case 'vehicle_number':
            return <Link to={`/vehicles/${value}?tab=documents`} className="font-medium text-primary hover:underline">{value}</Link>;
        default:
            return value?.toString() ?? '-';
    }
  };

  const handleSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    setIsSheetOpen(false);
    setVehicleToEdit(null);
  }

  const handleOpenAdd = () => {
    setVehicleToEdit(null);
    setIsSheetOpen(true);
  };

  const handleOpenEdit = (vehicle: Vehicle) => {
    setVehicleToEdit(vehicle);
    setIsSheetOpen(true);
  };
  
  const handleSheetChange = (open: boolean) => {
    setIsSheetOpen(open);
    if (!open) {
      setVehicleToEdit(null);
    }
  };
  
  const handleResetFilters = () => {
    setSearchTerm('');
    setFilterMakeModel('all');
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <h1 className="text-3xl font-bold">Vehicles</h1>
      
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input placeholder="Search..." className="pl-10 w-full sm:w-64" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
          <Select value={filterMakeModel} onValueChange={setFilterMakeModel}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="Filter by Make/Model" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Makes/Models</SelectItem>
              {makeModelOptions.map(make => <SelectItem key={make} value={make}>{make}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-4 justify-end w-full md:w-auto">
           {view === 'table' && (
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setIsColumnChooserOpen(true)}>
              <Columns3 className="h-4 w-4" />
            </Button>
          )}
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(value) => {
              if (value) setView(value as 'table' | 'card');
            }}
            className="rounded-md bg-muted p-1"
          >
            <ToggleGroupItem value="card" aria-label="Card view" className="h-8 w-8 p-0">
                <LayoutGrid className="h-4 w-4" />
            </ToggleGroupItem>
            <ToggleGroupItem value="table" aria-label="Table view" className="h-8 w-8 p-0">
                <List className="h-4 w-4" />
            </ToggleGroupItem>
          </ToggleGroup>
            <Button onClick={handleOpenAdd} className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" /> Add Vehicle
            </Button>
          
        </div>
      </div>
      
      {isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-12 w-full" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-48 w-full" />)}
            </div>
          </div>
      )}

      {error && (
        <div className="text-red-500 flex items-center gap-2 bg-red-50 p-4 rounded-md">
            <AlertCircle className="h-5 w-5" />
            <span>Error fetching vehicles: {error.message}</span>
        </div>
      )}

      {!isLoading && !error && (
        filteredVehicles.length > 0 ? (
            view === 'table' ? (
                <div className="border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {allColumns.map(col => visibleColumns[col.key] && (
                            <TableHead key={col.key}>{col.label}</TableHead>
                          ))}
                          <TableHead className="text-center">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredVehicles.map((vehicle) => (
                          <TableRow key={vehicle.vehicle_number}>
                            {allColumns.map(col => visibleColumns[col.key] && (
                              <TableCell key={col.key}>
                                  {renderCell(vehicle, col.key)}
                              </TableCell>
                            ))}
                            <TableCell>
                              <div className="flex items-center justify-center gap-1">
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenEdit(vehicle)}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filteredVehicles.map((vehicle) => (
                    <VehicleCard key={vehicle.vehicle_number} vehicle={vehicle} onEdit={handleOpenEdit} />
                  ))}
                </div>
              )
        ) : (
            <div className="text-center py-16 bg-muted/20 rounded-lg border border-dashed">
                <p className="text-lg font-medium text-muted-foreground">No vehicles match your criteria.</p>
                <p className="text-sm text-muted-foreground mt-1">Try a different search term or filter.</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={handleResetFilters}>
                    Clear All Filters
                </Button>
            </div>
        )
      )}

      <ColumnChooser 
        isOpen={isColumnChooserOpen}
        onOpenChange={setIsColumnChooserOpen}
        visibleColumns={visibleColumns}
        setVisibleColumns={setVisibleColumns}
        allColumns={allColumns}
      />

      <Sheet open={isSheetOpen} onOpenChange={handleSheetChange}>
        <SheetContent className="w-full sm:max-w-3xl p-0 flex flex-col">
          <VehicleForm 
            onCancel={() => handleSheetChange(false)} 
            onSuccess={handleSuccess} 
            vehicleToEdit={vehicleToEdit}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default VehiclesPage;
