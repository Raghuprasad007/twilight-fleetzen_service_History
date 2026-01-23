
import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Plus, LayoutGrid, List, Columns3, AlertCircle, Edit } from 'lucide-react';
import { cn } from '@/lib/utils';

import { Database, Tables } from '@/integrations/supabase/types';
import FuelEntryCard from '@/components/fuel/FuelEntryCard';
import FuelColumnChooser from '@/components/fuel/FuelColumnChooser';
import FuelEntryForm from '@/components/fuel/FuelEntryForm';
import { getStatusBadgeClassName } from '@/components/fuel/utils';

type FuelEntry = Tables<'fuel_entries'>;
type Vehicle = Tables<'vehicles'>;

export type FuelEntryWithVehicle = FuelEntry & {
  vehicles: Pick<Vehicle, 'vehicle_number'> | null;
};

const fetchFuelEntries = async (): Promise<FuelEntryWithVehicle[]> => {
  const { data, error } = await supabase
    .from('fuel_entries')
    .select(`
      entry_id,
      vehicle_number,
      entry_datetime,
      odometer_reading,
      liters_filled,
      price_per_litre,
      fuel_source,
      is_full_tank,
      status,
      created_at,
      vehicles (vehicle_number)
    `)
    .order('entry_datetime', { ascending: false });

  if (error) throw new Error(error.message);
  return data as FuelEntryWithVehicle[];
};

const allColumns = [
  { key: 'vehicle_number', label: 'Vehicle Number' },
  { key: 'entry_datetime', label: 'Entry Date & Time' },
  { key: 'liters_filled', label: 'Liters Filled' },
  { key: 'price_per_litre', label: 'Price per Litre' },
  { key: 'fuel_source', label: 'Source' },
  { key: 'is_full_tank', label: 'Was Full Tank?' },
  { key: 'status', label: 'Status' },
  { key: 'odometer_reading', label: 'Odometer Reading' },
  { key: 'created_at', label: 'Created At' },
];

const defaultVisibleColumns: string[] = ['vehicle_number', 'entry_datetime', 'liters_filled', 'price_per_litre', 'fuel_source', 'is_full_tank', 'status'];

const FuelPage = () => {
  const [view, setView] = useState<'table' | 'card'>('table');
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [entryToEdit, setEntryToEdit] = useState<FuelEntryWithVehicle | null>(null);
  const [isColumnChooserOpen, setIsColumnChooserOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const { data: fuelEntries, isLoading, error } = useQuery({
    queryKey: ['fuel_entries'],
    queryFn: fetchFuelEntries
  });

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(
    allColumns.reduce((acc, col) => ({ ...acc, [col.key]: defaultVisibleColumns.includes(col.key) }), {})
  );

  const filteredEntries = useMemo(() => {
    if (!fuelEntries) return [];
    return fuelEntries.filter(entry => {
      const searchMatch =
        searchTerm.trim() === '' ||
        entry.vehicles?.vehicle_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        entry.entry_id.toLowerCase().includes(searchTerm.toLowerCase());

      const dateMatch = !dateRange || !dateRange.from || (
        new Date(entry.entry_datetime) >= dateRange.from &&
        (!dateRange.to || new Date(entry.entry_datetime) <= dateRange.to)
      );

      const statusMatch = statusFilter === 'All' || entry.status === statusFilter;

      return searchMatch && dateMatch && statusMatch;
    });
  }, [fuelEntries, searchTerm, dateRange, statusFilter]);

  const handleSuccess = () => {
    setIsSheetOpen(false);
    setEntryToEdit(null);
  };

  const handleOpenAdd = () => {
    setEntryToEdit(null);
    setIsSheetOpen(true);
  };

  const handleOpenEdit = (entry: FuelEntryWithVehicle) => {
    setEntryToEdit(entry);
    setIsSheetOpen(true);
  };

  const renderCell = (entry: FuelEntryWithVehicle, columnKey: string) => {
    switch (columnKey) {
      case 'vehicle_number':
        return entry.vehicles?.vehicle_number || 'N/A';
      case 'entry_datetime':
        return format(new Date(entry.entry_datetime), 'dd/MM/yyyy HH:mm', { locale: enUS });
      case 'liters_filled':
        return `${entry.liters_filled} L`;
      case 'price_per_litre':
        return `₹${entry.price_per_litre}`;
      case 'fuel_source':
        return (entry as any).fuel_source;
      case 'is_full_tank':
        return entry.is_full_tank ? 'Yes' : 'No';
      case 'status':
        return <Badge className={cn("text-xs", getStatusBadgeClassName(entry.status))}>{entry.status}</Badge>;
      case 'odometer_reading':
        return entry.odometer_reading ? `${entry.odometer_reading} km` : '-';
      case 'created_at':
        return entry.created_at ? format(new Date(entry.created_at), 'dd/MM/yyyy HH:mm', { locale: enUS }) : '-';
      default:
        return '-';
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Fuel Entries</h1>
        <Button onClick={handleOpenAdd} size="sm"><Plus className="mr-2 h-4 w-4" /> Add Fuel Entry</Button>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
          <div className="relative w-full md:w-auto md:grow">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input placeholder="Search by vehicle no..." className="pl-10 w-full sm:w-64" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <DatePickerWithRange date={dateRange} setDate={setDateRange} placeholderText="Filter by entry date" className="w-full sm:w-auto" />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[120px] h-9">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Status</SelectItem>
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="Processed">Processed</SelectItem>
              <SelectItem value="Error">Error</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            {view === 'table' && (
              <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setIsColumnChooserOpen(true)}>
                <Columns3 className="h-4 w-4" />
              </Button>
            )}
            <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as 'table' | 'card')} className="rounded-md bg-muted p-1">
              <ToggleGroupItem value="card" aria-label="Card view" className="h-8 w-8 p-0"><LayoutGrid className="h-4 w-4" /></ToggleGroupItem>
              <ToggleGroupItem value="table" aria-label="Table view" className="h-8 w-8 p-0"><List className="h-4 w-4" /></ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>
      </div>

      {isLoading && <Skeleton className="h-96 w-full" />}
      {error && <div className="text-red-500 bg-red-50 p-4 rounded-md flex items-center gap-2"><AlertCircle /> Error: {error.message}</div>}

      {!isLoading && !error && (
        filteredEntries.length > 0 ? (
          view === 'table' ? (
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {allColumns.filter(c => visibleColumns[c.key]).map(col => <TableHead key={col.key}>{col.label}</TableHead>)}
                      <TableHead className="text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEntries.map(entry => (
                      <TableRow key={entry.entry_id}>
                        {allColumns.filter(c => visibleColumns[c.key]).map(col => <TableCell key={col.key}>{renderCell(entry, col.key)}</TableCell>)}
                        <TableCell><Button variant="ghost" size="icon" onClick={() => handleOpenEdit(entry)}><Edit className="h-4 w-4" /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredEntries.map(entry => (
                <div key={entry.entry_id}>
                  <FuelEntryCard entry={entry} onEdit={handleOpenEdit} />
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="text-center py-16 bg-muted/20 rounded-lg border border-dashed"><p className="text-lg font-medium text-muted-foreground">No fuel entries found.</p></div>
        )
      )}

      <FuelColumnChooser isOpen={isColumnChooserOpen} onOpenChange={setIsColumnChooserOpen} visibleColumns={visibleColumns} setVisibleColumns={setVisibleColumns} allColumns={allColumns} />

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col">
          <FuelEntryForm onCancel={() => setIsSheetOpen(false)} onSuccess={handleSuccess} entryToEdit={entryToEdit} />
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default FuelPage;
