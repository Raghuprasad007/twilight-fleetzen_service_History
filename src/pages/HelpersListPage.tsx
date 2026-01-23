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
import { Search, LayoutGrid, List, AlertCircle, Columns3, Plus, Edit } from 'lucide-react';
import ColumnChooser from '@/components/drivers/ColumnChooser';
import { getStatusBadgeClassName } from '@/components/drivers/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import StaffForm from '@/components/staff/StaffForm';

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

const fetchHelpers = async (): Promise<Helper[]> => {
  const { data, error } = await supabase.from('helpers').select('*');
  if (error) throw new Error(error.message);
  return data.map(helper => ({ ...helper, staff_type: 'Helper' as const }));
};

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
    { key: 'payment_option', label: 'Payment Option' },
];

const defaultHelperColumns: (keyof Helper)[] = ['full_name', 'phone_number', 'payment_option','status', 'aadhar_card_number'];

const HelpersListPage = () => {
  const [view, setView] = useState<'table' | 'card'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Active' | 'Inactive' | 'Fired' | 'Resigned' | 'all'>('all');
  const [isColumnChooserOpen, setIsColumnChooserOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [selectedHelper, setSelectedHelper] = useState<Helper | null>(null);

  const { data: helpers, isLoading, error } = useQuery({ 
    queryKey: ['helpers'], 
    queryFn: fetchHelpers 
  });

  const [helperVisibleColumns, setHelperVisibleColumns] = useState<Record<string, boolean>>(
    allHelperColumns.reduce((acc, col) => {
        acc[col.key] = defaultHelperColumns.includes(col.key);
        return acc;
    }, {} as Record<string, boolean>)
  );

  const filteredHelpers = useMemo(() => {
    if (!helpers) return [];
    
    let filtered = helpers.filter(helper => {
      const searchLower = searchTerm.toLowerCase();
      const searchMatch = searchTerm.trim() === '' ||
        helper.full_name.toLowerCase().includes(searchLower) ||
        helper.helper_id.toLowerCase().includes(searchLower) ||
        helper.phone_number.includes(searchTerm);

      const statusMatch = filterStatus === 'all' || helper.status === filterStatus;
      
      return searchMatch && statusMatch;
    });

    return filtered;
  }, [helpers, searchTerm, filterStatus]);
  
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  const handleEdit = (helper: Helper) => {
    setSelectedHelper(helper);
    setIsSheetOpen(true);
  };

  const handleAdd = () => {
    setSelectedHelper(null);
    setIsSheetOpen(true);
  };

  const renderCell = (helper: Helper, columnKey: keyof Helper) => {
    const value = helper[columnKey];
    const helperDetailLink = <Link
      to={`/staff/${helper.helper_id}?staffType=Helper&tab=payments`}
      className="font-medium text-primary hover:underline"
    >
      {value}
    </Link>;
    
    switch (columnKey) {
        case 'status':
            return <Badge variant="outline" className={getStatusBadgeClassName(value as Helper['status'])}>{value}</Badge>;
        case 'payment_option':
            return <Badge variant="outline">{value || '-'}</Badge>;
        case 'helper_id':
            return helperDetailLink;
        case 'full_name':
            return helperDetailLink;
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
      <h1 className="text-3xl font-bold">Helpers</h1>
      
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
          <span>Error fetching helpers: {error.message}</span>
        </div>
      )}

      {!isLoading && !error && (
        filteredHelpers.length > 0 ? (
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
                    {filteredHelpers.map((helper) => (
                      <TableRow key={helper.helper_id}>
                        {allHelperColumns.map(col => helperVisibleColumns[col.key] && (
                          <TableCell key={col.key}>
                            {renderCell(helper, col.key)}
                          </TableCell>
                        ))}
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(helper)}>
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
              {filteredHelpers.map((helper) => (
                <div key={helper.helper_id} className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-start gap-3">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={helper.photo_url} alt={helper.full_name} />
                      <AvatarFallback>{getInitials(helper.full_name)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <Link to={`/staff/${helper.helper_id}?staffType=Helper&tab=payments`} className="font-medium text-primary hover:underline">
                        {helper.full_name}
                      </Link>
                      <p className="text-sm text-muted-foreground">{helper.helper_id}</p>
                      <Badge variant="outline" className={getStatusBadgeClassName(helper.status)}>
                        {helper.status}
                      </Badge>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(helper)}>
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

      <ColumnChooser 
        isOpen={isColumnChooserOpen}
        onOpenChange={setIsColumnChooserOpen}
        visibleColumns={helperVisibleColumns}
        setVisibleColumns={setHelperVisibleColumns}
        allColumns={allHelperColumns.map(c => ({ key: c.key as any, label: c.label }))}
      />
      
      <StaffForm
        isOpen={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        staff={selectedHelper}
        staffType="Helper"
      />
    </div>
  );
};

export default HelpersListPage;
