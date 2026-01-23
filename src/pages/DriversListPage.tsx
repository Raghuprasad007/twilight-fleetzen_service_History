import React, { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from '@/components/ui/badge';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Search, LayoutGrid, List, AlertCircle, Columns3, Plus, Edit, ArrowUp, ArrowDown } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';
import DriverCard from '@/components/drivers/DriverCard';
import ColumnChooser from '@/components/drivers/ColumnChooser';
import { getStatusBadgeClassName } from '@/components/drivers/utils';
import DriverForm from '@/components/drivers/DriverForm';

type Driver = Database['public']['Tables']['drivers']['Row'];
type DriverStatus = Database['public']['Enums']['driver_status_enum'];

const fetchDrivers = async () => {
  const { data, error } = await supabase.from('drivers').select('*');
  if (error) throw new Error(error.message);
  return data as Driver[];
};

const allColumns: { key: keyof Driver; label: string }[] = [
    { key: 'driver_id', label: 'Driver ID' },
    { key: 'full_name', label: 'Full Name' },
    { key: 'phone_number', label: 'Phone Number' },
    { key: 'status', label: 'Status' },
    { key: 'payment_option', label: 'Payment Option' },
    { key: 'license_number', label: 'License Number' },
    { key: 'license_expiry_date', label: 'License Expiry' },
    { key: 'date_of_joining', label: 'Date of Joining' },
    { key: 'date_of_birth', label: 'Date of Birth' },
    { key: 'permanent_address', label: 'Address' },
    { key: 'license_class', label: 'License Class' },
    { key: 'license_scan_url', label: 'License Scan' },
    { key: 'bank_name', label: 'Bank Name' },
    { key: 'bank_account_number', label: 'Bank Account' },
    { key: 'ifsc_code', label: 'IFSC Code' },
    { key: 'created_at', label: 'Created At' },
];

const defaultVisibleColumns: (keyof Driver)[] = ['full_name', 'phone_number', 'status','payment_option', 'license_number', 'license_expiry_date'];

const DriversListPage = () => {
  const [view, setView] = useState<'table' | 'card'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<DriverStatus | 'all'>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null);
  const [isColumnChooserOpen, setIsColumnChooserOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);

  const { data: drivers, isLoading, error } = useQuery({ queryKey: ['drivers'], queryFn: fetchDrivers });

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const initialColumns: Record<string, boolean> = {};
    allColumns.forEach(col => {
      initialColumns[col.key] = defaultVisibleColumns.includes(col.key);
    });
    return initialColumns;
  });

  // Ensure all columns are properly initialized (including newly added ones)
  React.useEffect(() => {
    setVisibleColumns(prevColumns => {
      const updatedColumns = { ...prevColumns };
      allColumns.forEach(col => {
        if (!(col.key in updatedColumns)) {
          updatedColumns[col.key] = defaultVisibleColumns.includes(col.key);
        }
      });
      return updatedColumns;
    });
  }, []);

  const filteredDrivers = useMemo(() => {
    if (!drivers) return [];
    
    let filtered = drivers.filter(driver => {
      const searchLower = searchTerm.toLowerCase();
      const searchMatch = searchTerm.trim() === '' ||
        driver.full_name.toLowerCase().includes(searchLower) ||
        driver.driver_id.toLowerCase().includes(searchLower) ||
        driver.phone_number.includes(searchTerm);

      const statusMatch = filterStatus === 'all' || driver.status === filterStatus;
      
      return searchMatch && statusMatch;
    });

    if (sortOrder) {
        filtered.sort((a, b) => {
            const dateA = a.license_expiry_date ? new Date(a.license_expiry_date).getTime() : 0;
            const dateB = b.license_expiry_date ? new Date(b.license_expiry_date).getTime() : 0;
            
            if (!dateA) return 1; // Pushes null/invalid dates to the end
            if (!dateB) return -1;

            if (sortOrder === 'asc') {
                return dateA - dateB;
            } else {
                return dateB - dateA;
            }
        });
    }

    return filtered;

  }, [drivers, searchTerm, filterStatus, sortOrder]);
  
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  const handleEdit = (driver: Driver) => {
    setSelectedDriver(driver);
    setIsSheetOpen(true);
  };

  const handleAdd = () => {
    setSelectedDriver(null);
    setIsSheetOpen(true);
  };

  const handleSort = () => {
    if (sortOrder === null) {
        setSortOrder('asc');
    } else if (sortOrder === 'asc') {
        setSortOrder('desc');
    } else {
        setSortOrder(null);
    }
  };

  const renderCell = (driver: Driver, columnKey: keyof Driver) => {
    const value = driver[columnKey];
    const link = <Link to={`/drivers/${driver.driver_id}?tab=payments`} className="font-medium text-primary hover:underline">{value}</Link>;
    
    switch (columnKey) {
        case 'status':
            return <Badge variant="outline" className={getStatusBadgeClassName(value as Driver['status'])}>{value}</Badge>;
        case 'payment_option':
            return <Badge variant="outline">{value || '-'}</Badge>;
        case 'driver_id':
            return link;
        case 'full_name':
            return link;
        case 'license_scan_url':
            return value ? <a href={value as string} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">View</a> : '-';
        default:
            return value?.toString() ?? '-';
    }
  };
  
  const handleResetFilters = () => {
    setSearchTerm('');
    setFilterStatus('all');
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <h1 className="text-3xl font-bold">Drivers</h1>
      
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input placeholder="Search by name, ID, phone..." className="pl-10 w-full sm:w-64" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
          <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value as DriverStatus | 'all')}>
            <SelectTrigger className="w-full sm:w-[150px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Active">Active</SelectItem>
              <SelectItem value="Fired">Fired</SelectItem>
              <SelectItem value="Inactive">Inactive</SelectItem>
              <SelectItem value="Resigned">Resigned</SelectItem>
            </SelectContent>
          </Select>
           <Button variant="outline" onClick={handleSort}>
                {sortOrder === 'asc' && <ArrowUp className="mr-2 h-4 w-4" />}
                {sortOrder === 'desc' && <ArrowDown className="mr-2 h-4 w-4" />}
                Expiry
            </Button>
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
          <Button onClick={handleAdd}><Plus className="mr-2 h-4 w-4" /> Add Driver</Button>
        </div>
      </div>
      
      {isLoading && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-44 w-full" />)}
            </div>
          </div>
      )}

      {error && (
        <div className="text-red-500 flex items-center gap-2 bg-red-50 p-4 rounded-md">
            <AlertCircle className="h-5 w-5" />
            <span>Error fetching drivers: {error.message}</span>
        </div>
      )}

      {!isLoading && !error && (
        filteredDrivers.length > 0 ? (
            view === 'table' ? (
                <div className="border rounded-lg">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {allColumns.map(col => visibleColumns[col.key] && (
                            <TableHead key={col.key}>{col.label}</TableHead>
                          ))}
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredDrivers.map((driver) => (
                          <TableRow key={driver.driver_id}>
                            {allColumns.map(col => visibleColumns[col.key] && (
                              <TableCell key={col.key}>
                                  {renderCell(driver, col.key)}
                              </TableCell>
                            ))}
                            <TableCell className="text-right">
                                <Button variant="ghost" size="icon" onClick={() => handleEdit(driver)}>
                                    <Edit className="h-4 w-4" />
                                </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filteredDrivers.map((driver) => (
                    <DriverCard key={driver.driver_id} driver={driver} onEdit={() => handleEdit(driver)} />
                  ))}
                </div>
              )
        ) : (
            <div className="text-center py-16 bg-muted/20 rounded-lg border border-dashed">
                <p className="text-lg font-medium text-muted-foreground">No drivers match your criteria.</p>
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
      <DriverForm
        isOpen={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        driver={selectedDriver}
      />
    </div>
  );
};

export default DriversListPage;
