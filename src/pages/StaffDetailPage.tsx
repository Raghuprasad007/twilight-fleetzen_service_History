import React, { useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { ArrowLeft, Plus, Columns3, Users } from 'lucide-react';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { getTransactionAmountFormat, getTransactionTypeBadgeColor } from '@/utils/transaction-utils';
import DriverColumnChooser from '@/components/drivers/DriverColumnChooser';
import ManualTransactionForm from '@/components/drivers/ManualTransactionForm';

type StaffType = 'Driver' | 'Helper';

type Driver = {
  driver_id: string;
  full_name: string;
  phone_number: string;
  status: 'Active' | 'Fired' | 'Inactive' | 'Resigned';
  license_number: string;
  license_class?: string;
  license_expiry_date: string;
  date_of_joining?: string;
  date_of_birth?: string;
  permanent_address?: string;
  photo_url?: string;
  bank_name?: string;
  bank_account_number?: string;
  ifsc_code?: string;
  license_scan_url?: string;
  staff_type: 'Driver';
};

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
  aadhar_card_number?: string;
  aadhar_scan_url?: string;
  staff_type: 'Helper';
};

type Staff = Driver | Helper;

type Trip = {
  trip_id: string;
  departure_datetime: string;
  service_id: string;
  vehicle_number: string;
  calculated_mileage?: number;
  services?: {
    service_name: string;
  };
};

type Transaction = {
  transaction_id: string;
  transaction_date: string;
  transaction_type: string;
  amount: number;
  status: string;
  trip_id?: string;
  notes?: string;
};

const fetchStaffDetails = async (staffId: string, staffType: StaffType): Promise<Staff> => {
  if (staffType === 'Driver') {
    const { data, error } = await supabase
      .from('drivers')
      .select('*')
      .eq('driver_id', staffId)
      .single();

    if (error) throw new Error(error.message);
    return { ...data, staff_type: 'Driver' as const };
  } else {
    const { data, error } = await supabase
      .from('helpers')
      .select('*')
      .eq('helper_id', staffId)
      .single();

    if (error) throw new Error(error.message);
    return { ...data, staff_type: 'Helper' as const };
  }
};

const fetchStaffTrips = async (staffId: string, staffType: StaffType): Promise<Trip[]> => {
  if (staffType === 'Driver') {
    const { data, error } = await supabase
      .from('trip_staff_assignments')
      .select(`
        trips!inner (
          trip_id,
          departure_datetime,
          service_id,
          vehicle_number,
          calculated_mileage,
          services (service_name)
        )
      `)
      .eq('staff_id', staffId)
      .eq('staff_type', 'Driver')
      .order('trips(departure_datetime)', { ascending: false });

    if (error) throw new Error(error.message);
    return data.map(item => item.trips).filter(Boolean);
  } else {
    // For helpers, we'll need to query trip_staff_assignments table when it exists
    // For now, return empty array
    return [];
  }
};

const fetchStaffTransactions = async (staffId: string, staffType: StaffType): Promise<Transaction[]> => {
  const { data, error } = await supabase
    .from('dpay_transactions')
    .select('*')
    .eq('staff_id', staffId)
    .eq('staff_type', staffType)
    .order('transaction_date', { ascending: false });

  if (error) throw new Error(error.message);
  return data;
};

const tripColumns = [
  { key: 'departure_datetime', label: 'Date' },
  { key: 'service_name', label: 'Route Name' },
  { key: 'vehicle_number', label: 'Vehicle' },
  { key: 'calculated_mileage', label: 'Calculated Mileage' },
  { key: 'trip_id', label: 'Trip ID' },
];

const defaultTripColumns = ['departure_datetime', 'service_name', 'vehicle_number', 'calculated_mileage'];

const getStatusBadgeClassName = (status: Staff['status']) => {
  switch (status) {
    case 'Active':
      return 'bg-green-100 text-green-800 hover:bg-green-200';
    case 'Inactive':
      return 'bg-red-100 text-red-800 hover:bg-red-200';
    case 'Fired':
      return 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200';
    case 'Resigned':
      return 'bg-gray-100 text-gray-800 hover:bg-gray-200';
    default:
      return 'bg-gray-100 text-gray-800 hover:bg-gray-200';
  }
};

const StaffDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const staffType = (searchParams.get('staffType') || 'Driver') as StaffType;
  const navigate = useNavigate();
  const [isColumnChooserOpen, setIsColumnChooserOpen] = useState(false);
  const [isTransactionFormOpen, setIsTransactionFormOpen] = useState(false);
  const [visibleTripColumns, setVisibleTripColumns] = useState<Record<string, boolean>>(
    tripColumns.reduce((acc, col) => ({ ...acc, [col.key]: defaultTripColumns.includes(col.key) }), {})
  );
  const [activeTab, setActiveTab] = useState(() => {
    // Check URL parameter for initial tab
    const tabParam = searchParams.get('tab');
    return tabParam === 'payments' ? 'payments' : 'profile';
  });

  const { data: staff, isLoading: staffLoading } = useQuery({
    queryKey: ['staff', id, staffType],
    queryFn: () => fetchStaffDetails(id!, staffType),
    enabled: !!id,
  });

  const { data: trips = [], isLoading: tripsLoading } = useQuery({
    queryKey: ['staff_trips', id, staffType],
    queryFn: () => fetchStaffTrips(id!, staffType),
    enabled: !!id && staffType === 'Driver', // Only fetch trips for drivers for now
  });

  const { data: transactions = [], isLoading: transactionsLoading } = useQuery({
    queryKey: ['staff_transactions', id, staffType],
    queryFn: () => fetchStaffTransactions(id!, staffType),
    enabled: !!id,
  });

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  const renderTripCell = (trip: Trip, columnKey: string) => {
    switch (columnKey) {
      case 'departure_datetime':
        return format(new Date(trip.departure_datetime), 'dd/MM/yyyy', { locale: enUS });
      case 'service_name':
        return trip.services?.service_name || trip.service_id;
      case 'vehicle_number':
        return trip.vehicle_number;
      case 'calculated_mileage':
        return trip.calculated_mileage ? `${trip.calculated_mileage.toFixed(2)} km/L` : '-';
      case 'trip_id':
        return trip.trip_id;
      default:
        return '-';
    }
  };

  const getTransactionTypeColor = (type: string) => {
    return getTransactionTypeBadgeColor(type);
  };

  const formatAmount = (amount: number, type: string) => {
    const format = getTransactionAmountFormat(amount, type);
    return <span className={format.colorClass}>{format.displayText}</span>;
  };

  // Calculate summary stats - simple iteration through unsettled transactions
  const totalUnsettledBatta = transactions
    .filter(t => t.status === 'Unsettled' && (t.transaction_type === 'Halt_Batta_Earned' || t.transaction_type === 'Batta_Earned'))
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalUnsettledSalary = transactions
    .filter(t => t.status === 'Unsettled' && (t.transaction_type === 'Salary_Earned' || t.transaction_type === 'Added_Salary'))
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalUnsettledIncentives = transactions
    .filter(t => t.status === 'Unsettled' && t.transaction_type === 'Incentive')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalUnsettledDeductions = Math.abs(transactions
    .filter(t => t.status === 'Unsettled' && ['Advance_Given', 'Penalty_Deduction', 'Advance_Repayment', 'Penalty_Repayment'].includes(t.transaction_type))
    .reduce((sum, t) => sum + Number(t.amount), 0));

  if (staffLoading) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="h-4 bg-gray-200 rounded w-1/4"></div>
          <div className="h-96 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft />
          </Button>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{staffType} Not Found</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{staff.full_name}</h1>
            <Badge variant="outline" className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              {staffType}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {staffType === 'Driver' ? (staff as Driver).driver_id : (staff as Helper).helper_id}
          </p>
        </div>
        <Badge className={getStatusBadgeClassName(staff.status)}>{staff.status}</Badge>
      </div>

      {/* Tabbed Interface */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="overflow-x-auto">
          <TabsList className="mb-6 border-b border-gray-200 flex gap-8 bg-transparent px-0">
            <TabsTrigger
              value="profile"
              className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'profile' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}
            >
              Profile
            </TabsTrigger>
            {staffType === 'Driver' && (
              <>
                <TabsTrigger
                  value="performance"
                  className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'performance' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}
                >
                  Performance & Trips
                </TabsTrigger>
              </>
            )}
            <TabsTrigger
              value="payments"
              className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'payments' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}
            >
              Payments Ledger
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Profile */}
        <TabsContent value="profile" className="space-y-6">
          <div className="flex justify-center mb-6">
            <Avatar className="h-24 w-24">
              <AvatarImage src={staff.photo_url} alt={staff.full_name} />
              <AvatarFallback className="text-lg">{getInitials(staff.full_name)}</AvatarFallback>
            </Avatar>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Phone Number</p>
                  <p className="text-sm">{staff.phone_number}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Permanent Address</p>
                  <p className="text-sm">{staff.permanent_address || 'Not provided'}</p>
                </div>
              </CardContent>
            </Card>

            {staffType === 'Driver' && staff.staff_type === 'Driver' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">License & Compliance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">License Number</p>
                    <p className="text-sm">{staff.license_number}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">License Class</p>
                    <p className="text-sm">{staff.license_class || 'Not specified'}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">License Expiry</p>
                    <p className="text-sm">{format(new Date(staff.license_expiry_date), 'dd/MM/yyyy', { locale: enUS })}</p>
                  </div>
                  {staff.license_scan_url && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">License Scan</p>
                      <a href={staff.license_scan_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm">
                        View License
                      </a>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {staffType === 'Helper' && staff.staff_type === 'Helper' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Identity & Compliance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Aadhar Number</p>
                    <p className="text-sm">{staff.aadhar_card_number || 'Not provided'}</p>
                  </div>
                  {staff.aadhar_scan_url && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Aadhar Scan</p>
                      <a href={staff.aadhar_scan_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm">
                        View Aadhar
                      </a>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Employment Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Employee ID</p>
                  <p className="text-sm">
                    {staffType === 'Driver' ? (staff as Driver).driver_id : (staff as Helper).helper_id}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Date of Joining</p>
                  <p className="text-sm">{staff.date_of_joining ? format(new Date(staff.date_of_joining), 'dd/MM/yyyy', { locale: enUS }) : 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Date of Birth</p>
                  <p className="text-sm">{staff.date_of_birth ? format(new Date(staff.date_of_birth), 'dd/MM/yyyy', { locale: enUS }) : 'Not provided'}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 2: Performance & Trips (Drivers only) */}
        {staffType === 'Driver' && (
          <TabsContent value="performance" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Average Mileage</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">-</p>
                  <p className="text-sm text-muted-foreground">km/L</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">On-Time Punctuality</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">-</p>
                  <p className="text-sm text-muted-foreground">%</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">NPS Rating</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">-</p>
                  <p className="text-sm text-muted-foreground">out of 10</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Trip History</CardTitle>
                <Button variant="outline" size="icon" onClick={() => setIsColumnChooserOpen(true)}>
                  <Columns3 className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent>
                {tripsLoading ? (
                  <div className="flex justify-center p-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {tripColumns.filter(col => visibleTripColumns[col.key]).map(col => (
                            <TableHead key={col.key}>{col.label}</TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trips.map(trip => (
                          <TableRow key={trip.trip_id}>
                            {tripColumns.filter(col => visibleTripColumns[col.key]).map(col => (
                              <TableCell key={col.key}>{renderTripCell(trip, col.key)}</TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Tab 3: Payments Ledger */}
        <TabsContent value="payments" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Total Unsettled Batta</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-green-600">₹{totalUnsettledBatta.toFixed(2)}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Total Unsettled Salary</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-green-600">₹{totalUnsettledSalary.toFixed(2)}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Unsettled Incentives</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-blue-600">₹{totalUnsettledIncentives.toFixed(2)}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Unsettled Deductions</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-red-600">₹{totalUnsettledDeductions.toFixed(2)}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Transaction History</CardTitle>
              <Button onClick={() => setIsTransactionFormOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Manual Transaction
              </Button>
            </CardHeader>
            <CardContent>
              {transactionsLoading ? (
                <div className="flex justify-center p-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Transaction Type</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Related Trip ID</TableHead>
                        <TableHead>Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map(transaction => (
                        <TableRow key={transaction.transaction_id}>
                          <TableCell>{format(new Date(transaction.transaction_date), 'dd/MM/yyyy', { locale: enUS })}</TableCell>
                          <TableCell>
                            <Badge className={getTransactionTypeColor(transaction.transaction_type)}>
                              {transaction.transaction_type}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatAmount(Number(transaction.amount), transaction.transaction_type)}</TableCell>
                          <TableCell>
                            <Badge variant={transaction.status === 'Settled' ? 'default' : 'secondary'}>
                              {transaction.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{transaction.trip_id || '-'}</TableCell>
                          <TableCell>{transaction.notes || '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Column Chooser Modal */}
      <DriverColumnChooser
        isOpen={isColumnChooserOpen}
        onOpenChange={setIsColumnChooserOpen}
        visibleColumns={visibleTripColumns}
        setVisibleColumns={setVisibleTripColumns}
        allColumns={tripColumns}
      />

      {/* Manual Transaction Form */}
      <Sheet open={isTransactionFormOpen} onOpenChange={setIsTransactionFormOpen}>
        <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col">
          <ManualTransactionForm
            staffId={id!}
            staffType={staffType!}
            onCancel={() => setIsTransactionFormOpen(false)}
            onSuccess={() => setIsTransactionFormOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default StaffDetailPage;