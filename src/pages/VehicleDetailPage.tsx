import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Edit, Package, Clock, Settings, Shield } from 'lucide-react';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import TripStatusBadge from '@/components/trips/TripStatusBadge';
import VehicleStatusBadge from '@/components/vehicles/VehicleStatusBadge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import VehicleForm from '@/components/vehicles/VehicleForm';
import TripsList from '@/components/trips/TripsList';
import VehicleDocumentsTab from '@/components/compliance/VehicleDocumentTab';
import DocumentForm from '@/components/compliance/DocumentForm';
import { addDays } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { ServiceHistoryTab } from '@/components/vehicles/ServiceHistoryTab';
import VehicleHealthScoreComponent from '@/components/vehicles/VehicleHealthScore';
import { calculateHealthScore } from '@/utils/calculateHealthScore';
import { getMockHealthData, MOCK_SERVICE_EVENTS } from '@/utils/mockServiceData';

// Helper function to format document type names consistently
const formatDocumentType = (docType: string) => {
  return docType
    .toLowerCase()
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

// Types

type Vehicle = {
  vehicle_number: string;
  make_model: string;
  chassis_number: string;
  type: string;
  ownership: string;
  registration_date: string;
  status?: string;
  current_odometer?: number;
  owner_name?: string;
  engine_number?: string;
  gps_id?: string;
  product_type?: string;
  body_type?: string;
  seat_capacity?: number;
  fuel_tank_capacity?: number;
  ops_team: { name: string } | null;
};
type Trip = Database['public']['Tables']['trips']['Row'] & {
  service?: { service_name: string } | null;
  drivers?: { full_name: string }[];
};
type FuelEntry = {
  entry_id: string;
  vehicle_number: string;
  entry_datetime: string;
  odometer_reading: number;
  liters_filled: number;
  is_full_tank: boolean;
};
type VehicleDocument = {
  id: string;
  vehicle_number: string;
  document_type: string;
  issue_date: string;
  expiry_date: string;
  document_number: string;
  vendor_name: string;
  file_url?: string;
  document_type_details?: { name: string; is_renewable: boolean } | null;
};

const VehicleDetailPage: React.FC = () => {
  const { vehicle_number } = useParams<{ vehicle_number: string }>();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Data states
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [fuelEntries, setFuelEntries] = useState<FuelEntry[]>([]);
  const [vehicleDocuments, setVehicleDocuments] = useState<VehicleDocument[]>([]);
  // Loading states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Get active tab from URL params or default to 'details'
  const activeTab = searchParams.get('tab') || 'details';
  // Date range filter for trips
  const [tripDateRange, setTripDateRange] = useState<DateRange | undefined>(undefined);
  const [editOpen, setEditOpen] = useState(false);
  const [documentFormOpen, setDocumentFormOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<VehicleDocument | null>(null);
  const [isRenewing, setIsRenewing] = useState(false);

  // Calculate last 30 days date range
  const today = new Date();
  const from = addDays(today, -30);
  const defaultDateRange = { from, to: today };

  // Fetch all data on mount
  useEffect(() => {
    let isMounted = true;
    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        // 1. Vehicle details
        const { data: vehicleData, error: vehicleError } = await (supabase as any)
          .from('vehicles')
          .select('*, ops_team(name)')
          .eq('vehicle_number', vehicle_number)
          .single();
        if (vehicleError) {
          console.error('Vehicle query error:', vehicleError);
          throw new Error(`Failed to fetch vehicle data: ${vehicleError.message}`);
        }
        // 2. Trips (with service and staff assignments)
        const { data: tripsData, error: tripsError } = await supabase
          .from('trips')
          .select(`
            *,
            service:services(service_name),
            trip_staff_assignments(staff_id, staff_type, slot_number)
          `)
          .eq('vehicle_number', vehicle_number)
          .order('departure_datetime', { ascending: false });
        if (tripsError) {
          console.error('Trips query error:', tripsError);
          throw new Error(`Failed to fetch trips data: ${tripsError.message}`);
        }

        // 3. Get all staff IDs to fetch their details
        const allStaffIds = new Set<string>();
        tripsData?.forEach(trip => {
          trip.trip_staff_assignments?.forEach((tsa: any) => {
            if (tsa.staff_id) allStaffIds.add(tsa.staff_id);
          });
        });

        // 4. Fetch driver details
        const driverIds = Array.from(allStaffIds);
        const { data: driversData } = await supabase
          .from('drivers')
          .select('driver_id, full_name')
          .in('driver_id', driverIds);

        // 5. Fetch helper details  
        const { data: helpersData } = await supabase
          .from('helpers')
          .select('helper_id, full_name')
          .in('helper_id', driverIds);
        // 6. Fuel entries
        const { data: fuelData, error: fuelError } = await (supabase as any)
          .from('fuel_entries')
          .select('*')
          .eq('vehicle_number', vehicle_number)
          .order('entry_datetime', { ascending: false });
        if (fuelError) {
          console.error('Fuel entries query error:', fuelError);
          throw new Error(`Failed to fetch fuel data: ${fuelError.message}`);
        }
        // 7. Vehicle documents
        const { data: documentsData, error: documentsError } = await (supabase as any)
          .from('vehicle_documents')
          .select('*')
          .eq('vehicle_number', vehicle_number)
          .order('issue_date', { ascending: false });
        if (documentsError) {
          console.error('Documents query error:', documentsError);
          throw new Error(`Failed to fetch documents data: ${documentsError.message}`);
        }

        // 7b. Fetch document types manually to avoid relationship error
        const { data: docTypesData } = await (supabase as any)
          .from('document_types')
          .select('name, is_renewable');

        const docTypesMap = new Map(docTypesData?.map((dt: any) => [dt.name, dt]));

        // Combine data
        const enhancedDocuments = documentsData?.map((doc: any) => ({
          ...doc,
          document_type_details: docTypesMap.get(doc.document_type) || null
        }));

        // Create lookup maps for staff details
        const driverMap = new Map((driversData || []).map(d => [d.driver_id, d]));
        const helperMap = new Map((helpersData || []).map(h => [h.helper_id, h]));

        // Map drivers and helpers for each trip
        const tripsWithStaff: Trip[] = (tripsData || []).map((trip: any) => ({
          ...trip,
          drivers: (trip.trip_staff_assignments || [])
            .filter((tsa: any) => tsa.staff_type === 'Driver')
            .map((tsa: any) => {
              const driver = driverMap.get(tsa.staff_id);
              return driver ? { full_name: driver.full_name } : null;
            })
            .filter(Boolean),
          helpers: (trip.trip_staff_assignments || [])
            .filter((tsa: any) => tsa.staff_type === 'Helper')
            .map((tsa: any) => {
              const helper = helperMap.get(tsa.staff_id);
              return helper ? { full_name: helper.full_name } : null;
            })
            .filter(Boolean),
        }));
        if (isMounted) {
          setVehicle({ ...vehicleData, ops_team: vehicleData?.ops_team ?? null });
          setTrips(tripsWithStaff);
          setFuelEntries(fuelData || []);
          setVehicleDocuments(enhancedDocuments || []);
        }
      } catch (err: any) {
        console.error('Vehicle data loading error:', err);
        setError(`Failed to load vehicle data: ${err?.message || 'Unknown error'}`);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchData();
    return () => { isMounted = false; };
  }, [vehicle_number]);

  // KPI calculations
  const completedTrips = useMemo(() => trips.filter(t => t.trip_status === 'Completed'), [trips]);
  const lifetimeMileage = useMemo(() => {
    const mileages = completedTrips.map(t => t.calculated_mileage).filter(Boolean) as number[];
    if (!mileages.length) return '-';
    return (mileages.reduce((a, b) => a + b, 0) / mileages.length).toFixed(2) + ' km/l';
  }, [completedTrips]);
  const totalDistance = useMemo(() => {
    const distances = completedTrips.map(t => (t.end_odometer ?? 0) - (t.start_odometer ?? 0));
    if (!distances.length) return '-';
    return distances.reduce((a, b) => a + b, 0).toLocaleString() + ' km';
  }, [completedTrips]);
  const totalRevenue = useMemo(() => {
    const revenues = completedTrips.map(t => t.total_revenue ?? 0);
    if (!revenues.length) return '-';
    return '₹' + revenues.reduce((a, b) => a + b, 0).toLocaleString();
  }, [completedTrips]);

  // Compliance highlight logic (for insurance expiry)
  const getComplianceColor = (expiry: string | null) => {
    if (!expiry) return '';
    const days = Math.ceil((new Date(expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (days <= 30) return 'bg-red-100 text-red-800 border border-red-300';
    if (days <= 60) return 'bg-yellow-100 text-yellow-800 border border-yellow-300';
    return 'bg-muted';
  };
  const getDaysLeft = (expiry: string | null) => {
    if (!expiry) return null;
    const days = Math.ceil((new Date(expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return days;
  };

  // Filtered trips based on date range
  const filteredTrips = useMemo(() => {
    if (!tripDateRange?.from && !tripDateRange?.to) return trips;
    return trips.filter(trip => {
      if (!trip.departure_datetime) return false;
      const dep = new Date(trip.departure_datetime);
      // Start date: inclusive from 12:00 AM
      if (tripDateRange.from) {
        const from = new Date(tripDateRange.from);
        from.setHours(0, 0, 0, 0);
        if (dep < from) return false;
      }
      // End date: inclusive until 11:59:59 PM
      if (tripDateRange.to) {
        const to = new Date(tripDateRange.to);
        to.setHours(23, 59, 59, 999);
        if (dep > to) return false;
      }
      return true;
    });
  }, [trips, tripDateRange]);

  // Document handlers
  const handleViewDocument = (document: VehicleDocument) => {
    if (document.file_url) {
      // Try to open the file
      window.open(document.file_url, '_blank');
    } else {
      // Show document details instead of error
      toast({
        title: "Document Details",
        description: `${document.document_type ? formatDocumentType(document.document_type) : 'Unknown document'} for ${document.vehicle_number}${document.document_number ? ` (${document.document_number})` : ''}. No file uploaded.`,
        variant: "default"
      });
    }
  };

  const handleRenewDocument = (document: VehicleDocument) => {
    setSelectedDocument(document);
    setIsRenewing(true);
    setDocumentFormOpen(true);
  };

  const handleAddDocument = () => {
    setSelectedDocument(null);
    setIsRenewing(false);
    setDocumentFormOpen(true);
  };

  const handleDocumentFormSuccess = async () => {
    setDocumentFormOpen(false);
    setSelectedDocument(null);
    setIsRenewing(false);

    // Refresh vehicle documents with manual join
    const { data: documentsData, error: documentsError } = await (supabase as any)
      .from('vehicle_documents')
      .select('*')
      .eq('vehicle_number', vehicle_number)
      .order('issue_date', { ascending: false });

    if (!documentsError) {
      // Fetch document types
      const { data: docTypesData } = await (supabase as any)
        .from('document_types')
        .select('name, is_renewable');

      const docTypesMap = new Map(docTypesData?.map((dt: any) => [dt.name, dt]));

      const enhancedDocuments = documentsData?.map((doc: any) => ({
        ...doc,
        document_type_details: docTypesMap.get(doc.document_type) || null
      }));

      setVehicleDocuments(enhancedDocuments || []);
    }

    toast({
      title: "Success",
      description: isRenewing ? "Document renewed successfully" :
        selectedDocument ? "Document updated successfully" : "Document added successfully"
    });
  };

  const handleDocumentFormClose = () => {
    setDocumentFormOpen(false);
    setSelectedDocument(null);
    setIsRenewing(false);
  };

  // Loading skeletons
  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-8 w-32" />
        </div>
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error || !vehicle) {
    return <div className="p-8 text-center text-red-500">{error || 'Vehicle not found.'}</div>;
  }

  // Calculate health score from mock data
  // In production, this will come from backend analytics
  const healthData = getMockHealthData(vehicle.vehicle_number);
  const healthScore = calculateHealthScore(healthData);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-3xl font-bold text-foreground">{vehicle.vehicle_number}</h1>
            <VehicleStatusBadge status={vehicle.status as any} className="ml-2 px-3 py-1 rounded-full font-semibold text-xs" />
          </div>
          <div className="text-xl font-bold text-foreground">
            Odometer: <span className="font-bold text-2xl">{vehicle.current_odometer?.toLocaleString()} km</span>
          </div>
        </div>
        <Button variant="default" className="flex items-center gap-2 font-semibold text-base px-5 py-2 rounded-md" onClick={() => setEditOpen(true)}>
          <Edit className="w-4 h-4" /> Edit Vehicle
        </Button>
      </div>

      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent side="right" className="w-full sm:max-w-3xl p-0 flex flex-col">
          <VehicleForm
            vehicleToEdit={vehicle as any}
            onCancel={() => setEditOpen(false)}
            onSuccess={async () => {
              setEditOpen(false);
              // Refresh vehicle data
              const { data: vehicleData } = await (supabase as any)
                .from('vehicles')
                .select('*, ops_team(name)')
                .eq('vehicle_number', vehicle_number)
                .single();
              setVehicle({ ...vehicleData, ops_team: vehicleData?.ops_team ?? null });
            }}
          />
        </SheetContent>
      </Sheet>
      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => setSearchParams({ tab: value })} className="w-full">
        <TabsList className="mb-6 border-b border-gray-200 flex gap-8 bg-transparent px-0">
          <TabsTrigger value="details" className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'details' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}>Details</TabsTrigger>
          <TabsTrigger value="activity" className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'activity' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}>Trips & Performance</TabsTrigger>
          <TabsTrigger value="documents" className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'documents' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}>Documents</TabsTrigger>
          <TabsTrigger value="financials" className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'financials' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}>Financials & Logs</TabsTrigger>
          <TabsTrigger value="maintenance" className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'maintenance' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}>Maintenance & Docs</TabsTrigger>
        </TabsList>
        {/* Details Tab */}
        <TabsContent value="details">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Asset Details */}
            <Card className="col-span-2">
              <CardHeader>
                <CardTitle className="text-lg font-bold">Asset Details</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">License Plate</div>
                  <div className="font-semibold text-base">{vehicle.vehicle_number}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Make & Model</div>
                  <div className="font-semibold text-base">{vehicle.make_model}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Type</div>
                  <div>{vehicle.type}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Ownership</div>
                  <div>{vehicle.ownership}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Owner</div>
                  <div>{vehicle.owner_name}</div>
                </div>
              </CardContent>
            </Card>

          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            {/* Identification */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-bold">Identification</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2 text-sm">
                <div>
                  <div className="text-muted-foreground">Engine Number</div>
                  <div className="font-semibold">{vehicle.engine_number || '-'}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Chassis Number</div>
                  <div className="font-semibold">{vehicle.chassis_number || '-'}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">GPS Device ID</div>
                  <div className="font-semibold">{vehicle.gps_id || '-'}</div>
                </div>
              </CardContent>
            </Card>
            {/* Classification & Specs */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-bold">Classification & Specs</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">Product Type</div>
                  <div className="font-semibold">{vehicle.product_type || '-'}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Body Type</div>
                  <div className="font-semibold">{vehicle.body_type || '-'}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Seat Capacity</div>
                  <div className="font-semibold">{vehicle.seat_capacity ?? '-'}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Fuel Tank Capacity</div>
                  <div className="font-semibold">{vehicle.fuel_tank_capacity ? `${vehicle.fuel_tank_capacity} Liters` : '-'}</div>
                </div>

              </CardContent>
            </Card>
          </div>
        </TabsContent>
        {/* Activity & Performance Tab */}
        <TabsContent value="activity">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <Card><CardHeader><CardTitle>Lifetime Mileage</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{lifetimeMileage}</CardContent></Card>
            <Card><CardHeader><CardTitle>Total Distance Traveled</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{totalDistance}</CardContent></Card>
            <Card><CardHeader><CardTitle>Total Revenue Generated</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{totalRevenue}</CardContent></Card>
          </div>
          <TripsList
            filters={{ vehicleNumber: vehicle.vehicle_number }}
            showStatusFilter={true}
            defaultDateRange={defaultDateRange}
          />
        </TabsContent>
        {/* Financials & Logs Tab */}
        <TabsContent value="financials">
          <Card>
            <CardHeader><CardTitle>Fuel Log</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Liters Filled</TableHead>
                    <TableHead>Total Cost</TableHead>
                    <TableHead>Station</TableHead>
                    <TableHead>Full Tank?</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fuelEntries.length === 0 ? (
                    <TableRow><TableCell colSpan={5}>No fuel entries found.</TableCell></TableRow>
                  ) : fuelEntries.map(entry => (
                    <TableRow key={entry.entry_id}>
                      <TableCell>{entry.entry_datetime ? new Date(entry.entry_datetime).toLocaleString() : '-'}</TableCell>
                      <TableCell>{entry.liters_filled}</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>
                        <Badge variant={entry.is_full_tank ? 'default' : 'outline'}>
                          {entry.is_full_tank ? 'Yes' : 'No'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        {/* Documents Tab */}
        <TabsContent value="documents">
          <VehicleDocumentsTab
            documents={vehicleDocuments as any}
            vehicleNumber={vehicle.vehicle_number}
            onViewDocument={handleViewDocument}
            onRenewDocument={handleRenewDocument}
            onAddDocument={handleAddDocument}
            isLoading={loading}
          />
        </TabsContent>
        {/* Maintenance & Docs Tab */}
        <TabsContent value="maintenance">
          <ServiceHistoryTab vehicleNumber={vehicle.vehicle_number} />
        </TabsContent>
      </Tabs>

      {/* Document Form Sheet */}
      <Sheet open={documentFormOpen} onOpenChange={setDocumentFormOpen}>
        <SheetContent side="right" className="w-full sm:max-w-4xl p-0 flex flex-col overflow-y-auto">
          <SheetHeader className="px-6 py-4 border-b">
            <SheetTitle>
              {isRenewing ? 'Renew Document' :
                selectedDocument ? 'Edit Document' : 'Add New Document'}
            </SheetTitle>
          </SheetHeader>
          <div className="flex-1">
            <DocumentForm
              document={selectedDocument as any}
              onClose={handleDocumentFormClose}
              onSuccess={handleDocumentFormSuccess}
              isRenewing={isRenewing}
              prefilledVehicle={vehicle.vehicle_number}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default VehicleDetailPage;