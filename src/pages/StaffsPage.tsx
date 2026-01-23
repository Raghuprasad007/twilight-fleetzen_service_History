import React, { useState, useMemo } from 'react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, LayoutGrid, List, AlertCircle, Columns3, Plus, Edit, ArrowUp, ArrowDown, Users } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';
import DriverCard from '@/components/drivers/DriverCard';
import ColumnChooser from '@/components/drivers/ColumnChooser';
import { getStatusBadgeClassName } from '@/components/drivers/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import StaffForm from '@/components/staff/StaffForm';

type Driver = Database['public']['Tables']['drivers']['Row'] & { staff_type: 'Driver' };
type Helper = {
  helper_id: string;
  full_name: string;
  phone_number: string;
  status: 'Active' | 'Fired' | 'Inactive' | 'Resigned';
  date_of_joining?: string;
  date_of_birth?: string;
  permanent_address?: string;
  photo_url?: string;
  bank_name?: string;
  bank_account_number?: string;
  ifsc_code?: string;
  created_at: string;
  staff_type: 'Helper';
  payment_option: string;
  aadhar_card_number: string;
  aadhar_scan_url?: string;
};

type Staff = Driver | Helper;

const fetchDrivers = async (): Promise<Driver[]> => {
  const { data, error } = await supabase.from('drivers').select('*');
  if (error) throw new Error(error.message);
  return data.map(driver => ({ ...driver, staff_type: 'Driver' as const }));
};

const fetchHelpers = async (): Promise<Helper[]> => {
  const { data, error } = await supabase.from('helpers').select('*');
  if (error) throw new Error(error.message);
  return data.map(helper => ({ ...helper, staff_type: 'Helper' as const }));
};

const allDriverColumns: { key: keyof Driver; label: string }[] = [
    { key: 'driver_id', label: 'Driver ID' },
    { key: 'full_name', label: 'Full Name' },
    { key: 'phone_number', label: 'Phone Number' },
    { key: 'status', label: 'Status' },
    { key: 'license_number', label: 'License Number' },
    { key: 'license_expiry_date', label: 'License Expiry' },
    { key: 'date_of_joining', label: 'Date of Joining' },
    { key: 'date_of_birth', label: 'Date of Birth' },
    { key: 'permanent_address', label: 'Address' },
    { key: 'license_class', label: 'License Class' },
    { key: 'bank_name', label: 'Bank Name' },
    { key: 'bank_account_number', label: 'Bank Account' },
    { key: 'ifsc_code', label: 'IFSC Code' },
    { key: 'created_at', label: 'Created At' },
];

const allHelperColumns: { key: keyof Helper; label: string }[] = [
    { key: 'helper_id', label: 'Helper ID' },
    { key: 'full_name', label: 'Full Name' },
    { key: 'phone_number', label: 'Phone Number' },
    { key: 'status', label: 'Status' },
    { key: 'aadhar_card_number', label: 'Aadhar Number' },
    { key: 'date_of_joining', label: 'Date of Joining' },
    { key: 'date_of_birth', label: 'Date of Birth' },
    { key: 'permanent_address', label: 'Address' },
    { key: 'bank_name', label: 'Bank Name' },
    { key: 'bank_account_number', label: 'Bank Account' },
    { key: 'ifsc_code', label: 'IFSC Code' },
    { key: 'created_at', label: 'Created At' },
];

const defaultDriverColumns: (keyof Driver)[] = ['full_name', 'phone_number', 'status', 'license_number', 'license_expiry_date'];
const defaultHelperColumns: (keyof Helper)[] = ['full_name', 'phone_number', 'status', 'aadhar_card_number'];

const StaffsPage = () => {
  const [activeTab, setActiveTab] = useState<'drivers' | 'helpers'>('drivers');
  const [view, setView] = useState<'table' | 'card'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Active' | 'Inactive' | 'On Leave' | 'Resigned' | 'all'>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null);
  const [isColumnChooserOpen, setIsColumnChooserOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);

  const { data: drivers, isLoading: driversLoading, error: driversError } = useQuery({ 
    queryKey: ['drivers'], 
    queryFn: fetchDrivers 
  });

  const { data: helpers, isLoading: helpersLoading, error: helpersError } = useQuery({ 
    queryKey: ['helpers'], 
    queryFn: fetchHelpers 
  });

  const [driverVisibleColumns, setDriverVisibleColumns] = useState<Record<string, boolean>>(
    allDriverColumns.reduce((acc, col) => {
        acc[col.key] = defaultDriverColumns.includes(col.key);
        return acc;
    }, {} as Record<string, boolean>)
  );

  const [helperVisibleColumns, setHelperVisibleColumns] = useState<Record<string, boolean>>(
    allHelperColumns.reduce((acc, col) => {
        acc[col.key] = defaultHelperColumns.includes(col.key);
        return acc;
    }, {} as Record<string, boolean>)
  );

  const currentData = activeTab === 'drivers' ? drivers : helpers;
  const currentLoading = activeTab === 'drivers' ? driversLoading : helpersLoading;
  const currentError = activeTab === 'drivers' ? driversError : helpersError;
  const currentColumns = activeTab === 'drivers' ? allDriverColumns : allHelperColumns;
  const currentVisibleColumns = activeTab === 'drivers' ? driverVisibleColumns : helperVisibleColumns;
  const setCurrentVisibleColumns = activeTab === 'drivers' ? setDriverVisibleColumns : setHelperVisibleColumns;

  const filteredData = useMemo(() => {
    if (!currentData) return [];
    
    let filtered = currentData.filter(staff => {
      const searchLower = searchTerm.toLowerCase();
      const searchMatch = searchTerm.trim() === '' ||
        staff.full_name.toLowerCase().includes(searchLower) ||
        (staff.staff_type === 'Driver' ? staff.driver_id : staff.helper_id).toLowerCase().includes(searchLower) ||
        staff.phone_number.includes(searchTerm);

      const statusMatch = filterStatus === 'all' || staff.status === filterStatus;
      
      return searchMatch && statusMatch;
    });

    if (sortOrder && activeTab === 'drivers') {
        filtered.sort((a, b) => {
            const driverA = a as Driver;
            const driverB = b as Driver;
            const dateA = driverA.license_expiry_date ? new Date(driverA.license_expiry_date).getTime() : 0;
            const dateB = driverB.license_expiry_date ? new Date(driverB.license_expiry_date).getTime() : 0;
            
            if (!dateA) return 1;
            if (!dateB) return -1;

            if (sortOrder === 'asc') {
                return dateA - dateB;
            } else {
                return dateB - dateA;
            }
        });
    }

    return filtered;
  }, [currentData, searchTerm, filterStatus, sortOrder, activeTab]);
  
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  const handleEdit = (staff: Staff) => {
    setSelectedStaff(staff);
    setIsSheetOpen(true);
  };

  const handleAdd = () => {
    setSelectedStaff(null);
    setIsSheetOpen(true);
  };

  const handleSort = () => {
    if (activeTab !== 'drivers') return; // Only drivers have license expiry
    
    if (sortOrder === null) {
        setSortOrder('asc');
    } else if (sortOrder === 'asc') {
        setSortOrder('desc');
    } else {
        setSortOrder(null);
    }
  };

  const renderCell = (staff: Staff, columnKey: string) => {
    const value = staff[columnKey as keyof Staff];
    const staffDetailLink = <Link
      to={`/staff/${staff.staff_type === 'Driver' ? staff.driver_id : staff.helper_id}?staffType=${staff.staff_type}`}
      className="font-medium text-primary hover:underline"
    >
      {value}
    </Link>;
    
    switch (columnKey) {
        case 'status':
            return <Badge variant="outline" className={getStatusBadgeClassName(value as Staff['status'])}>{value}</Badge>;
        case 'driver_id':
        case 'helper_id':
            return staffDetailLink;
        case 'full_name':
            return staffDetailLink;
        case 'license_number':
            // Make license number a hyperlink if license_scan_url exists
            if (staff.staff_type === 'Driver' && (staff as Driver).license_scan_url) {
                return (
                    <a 
                        href={(staff as Driver).license_scan_url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 underline hover:no-underline"
                    >
                        {value}
                    </a>
                );
            }
            return value?.toString() ?? '-';
        case 'license_scan_url':
            return value ? <a href={value as string} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">View</a> : '-';
        case 'aadhar_scan_url':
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
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Staff Management</h1>
        <p className="text-muted-foreground">Manage your drivers and helpers in their respective sections below</p>
      </div>
      
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'drivers' | 'helpers')} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 bg-muted">
          <TabsTrigger value="drivers" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Drivers
          </TabsTrigger>
          <TabsTrigger value="helpers" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Helpers
          </TabsTrigger>
        </TabsList>

        <TabsContent value="drivers" className="space-y-6">
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
            <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
              <div className="relative w-full sm:w-auto">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input placeholder="Search by name, ID, phone..." className="pl-10 w-full sm:w-64" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
              <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value as typeof filterStatus)}>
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
                License Expiry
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
          
          {driversLoading && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-44 w-full" />)}
              </div>
            </div>
          )}

          {driversError && (
            <div className="text-red-500 flex items-center gap-2 bg-red-50 p-4 rounded-md">
              <AlertCircle className="h-5 w-5" />
              <span>Error fetching drivers: {driversError.message}</span>
            </div>
          )}

          {!driversLoading && !driversError && (
            filteredData.length > 0 ? (
              view === 'table' ? (
                <div className="border rounded-lg">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {allDriverColumns.map(col => driverVisibleColumns[col.key] && (
                            <TableHead key={col.key}>{col.label}</TableHead>
                          ))}
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredData.map((staff) => (
                          <TableRow key={(staff as any).driver_id || (staff as any).helper_id}>
                            {allDriverColumns.map(col => driverVisibleColumns[col.key] && (
                              <TableCell key={col.key}>
                                {renderCell(staff, col.key)}
                              </TableCell>
                            ))}
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" onClick={() => handleEdit(staff)}>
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
                  {filteredData.map((staff) => (
                    <DriverCard key={(staff as any).driver_id || (staff as any).helper_id} driver={staff as Driver} onEdit={() => handleEdit(staff)} />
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
        </TabsContent>

        <TabsContent value="helpers" className="space-y-6">
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
            <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
              <div className="relative w-full sm:w-auto">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input placeholder="Search by name, ID, phone..." className="pl-10 w-full sm:w-64" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
              <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value as typeof filterStatus)}>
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
              <Button onClick={handleAdd}><Plus className="mr-2 h-4 w-4" /> Add Helper</Button>
            </div>
          </div>
          
          {helpersLoading && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-44 w-full" />)}
              </div>
            </div>
          )}

          {helpersError && (
            <div className="text-red-500 flex items-center gap-2 bg-red-50 p-4 rounded-md">
              <AlertCircle className="h-5 w-5" />
              <span>Error fetching helpers: {helpersError.message}</span>
            </div>
          )}

          {!helpersLoading && !helpersError && (
            filteredData.length > 0 ? (
              view === 'table' ? (
                <div className="border rounded-lg">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {allHelperColumns.map(col => helperVisibleColumns[col.key] && (
                            <TableHead key={col.key}>{col.label}</TableHead>
                          ))}
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredData.map((staff) => (
                          <TableRow key={(staff as any).driver_id || (staff as any).helper_id}>
                            {allHelperColumns.map(col => helperVisibleColumns[col.key] && (
                              <TableCell key={col.key}>
                                {renderCell(staff, col.key)}
                              </TableCell>
                            ))}
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" onClick={() => handleEdit(staff)}>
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
                  {filteredData.map((staff) => (
                    <div key={(staff as any).driver_id || (staff as any).helper_id} className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-start gap-3">
                        <Avatar className="h-12 w-12">
                          <AvatarImage src={staff.photo_url} alt={staff.full_name} />
                          <AvatarFallback>{getInitials(staff.full_name)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <Link to={`/staff/${(staff as any).helper_id}?staffType=Helper`} className="font-medium text-primary hover:underline">
                            {staff.full_name}
                          </Link>
                          <p className="text-sm text-muted-foreground">{(staff as any).helper_id}</p>
                          <Badge variant="outline" className={getStatusBadgeClassName(staff.status)}>
                            {staff.status}
                          </Badge>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(staff)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="text-center py-16 bg-muted/20 rounded-lg border border-dashed">
                <p className="text-lg font-medium text-muted-foreground">No helpers match your criteria.</p>
                <p className="text-sm text-muted-foreground mt-1">Try a different search term or filter.</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={handleResetFilters}>
                  Clear All Filters
                </Button>
              </div>
            )
          )}
        </TabsContent>
      </Tabs>

      <ColumnChooser 
        isOpen={isColumnChooserOpen}
        onOpenChange={setIsColumnChooserOpen}
        visibleColumns={currentVisibleColumns}
        setVisibleColumns={setCurrentVisibleColumns}
        allColumns={currentColumns.map(c => ({ key: c.key, label: c.label }))}
      />
      
      <StaffForm
        isOpen={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        staff={selectedStaff}
        staffType={activeTab === 'drivers' ? 'Driver' : 'Helper'}
      />
    </div>
  );
};

export default StaffsPage;
