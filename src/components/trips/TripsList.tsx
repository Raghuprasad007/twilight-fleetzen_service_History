import React, { useState, useMemo, forwardRef, useImperativeHandle } from 'react';
import { useTrips } from '../../hooks/use-trips';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import TripStatusBadge from './TripStatusBadge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import TripCard from './TripCard';
import { Edit, List, LayoutGrid, SlidersHorizontal } from 'lucide-react';
import { TripStatusFilter, TripStatus } from './TripStatusFilter';

export interface TripsListProps {
  filters?: {
    vehicleNumber?: string;
    driverId?: string;
    serviceId?: string;
    [key: string]: any;
  };
  defaultView?: 'table' | 'card';
  showColumnChooser?: boolean;
  showSearch?: boolean;
  showDateRange?: boolean;
  initialColumns?: string[];
  cardColumns?: string[];
  onTripClick?: (trip: any) => void;
  pageSize?: number;
  emptyState?: React.ReactNode;
  renderRow?: (trip: any) => React.ReactNode;
  renderCard?: (trip: any) => React.ReactNode;
  onEditTrip?: (trip: any) => void;
  showStatusFilter?: boolean;
  defaultDateRange?: { from: Date; to: Date } | undefined;
}

// Route priority order for card view grouping (same as BulkUpdateTripsPage)
const ROUTE_PRIORITY_ORDER = [
  'Tirupathi',  // Fixed spelling to match database
  'Bangalore',
  'Pune',
  'Guntur',
  'Eluru',
  'Bhimavaram',
  'Vijayawada'
];

const ALL_COLUMNS = [
  { key: 'trip_id', label: 'Trip ID' },
  { key: 'serviceId', label: 'Route' },
  { key: 'vehicleNumber', label: 'Vehicle' },
  { key: 'driverNames', label: 'Drivers' },
  { key: 'helperNames', label: 'Helpers' },
  { key: 'tripStatus', label: 'Status' },
  { key: 'departureDateTime', label: 'Departure' },
  { key: 'arrivalDateTime', label: 'Arrival' },
  { key: 'startOdometer', label: 'Start Odometer' },
  { key: 'endOdometer', label: 'End Odometer' },
  { key: 'seatsBooked', label: 'Seats Booked' },
  { key: 'totalRevenue', label: 'Total Revenue' },
  { key: 'preTripInspection', label: 'Pre-trip Inspection' },
  { key: 'createdAt', label: 'Created At' },
  { key: 'service_id', label: 'Service ID' },
  { key: 'calculated_mileage', label: 'Calculated Mileage' },
];
const DEFAULT_TABLE_COLUMNS = ['trip_id', 'serviceId', 'vehicleNumber', 'departureDateTime', 'driverNames', 'helperNames', 'tripStatus', 'calculated_mileage'];
const DEFAULT_CARD_COLUMNS = ['trip_id', 'serviceId', 'vehicleNumber', 'departureDateTime', 'driverNames', 'helperNames', 'tripStatus', 'calculated_mileage'];

export interface TripsListRef {
  refresh: () => void;
}

const TripsList = forwardRef<TripsListRef, TripsListProps>(({
  filters = {},
  defaultView = 'table',
  showColumnChooser = true,
  showSearch = true,
  showDateRange = true,
  initialColumns,
  cardColumns,
  onTripClick,
  pageSize = undefined,
  emptyState,
  renderRow,
  renderCard,
  onEditTrip,
  showStatusFilter = false,
  defaultDateRange,
}, ref) => {
  // State
  const [view, setView] = useState<'table' | 'card'>(() => {
    // Default to card view on mobile, otherwise use the passed defaultView
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'card';
    }
    return defaultView;
  });
  const [selectedColumns, setSelectedColumns] = useState<string[]>(initialColumns || DEFAULT_TABLE_COLUMNS);
  const [selectedCardColumns] = useState<string[]>(cardColumns || DEFAULT_CARD_COLUMNS);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  

  // Data
  const {
    trips,
    isLoading,
    error,
    total,
    page,
    setPage,
    dateRange: hookDateRange,
    setDateRange: hookSetDateRange,
    refresh,
  } = useTrips({ filters, pageSize });

  // Expose refresh method through ref
  useImperativeHandle(ref, () => ({
    refresh,
  }), [refresh]);


  // Sort services by priority (same as BulkUpdateTripsPage)
  const sortServicesByPriority = (trips: any[]) => {
    const getServiceName = (t: any) => (t.service_name || t.service?.service_name || '');
    return [...trips].sort((a, b) => {
      // Add null checks for service_name
      const aServiceName = getServiceName(a);
      const bServiceName = getServiceName(b);
      
      const aRouteIndex = ROUTE_PRIORITY_ORDER.findIndex(route => 
        aServiceName.toLowerCase().includes(route.toLowerCase())
      );
      const bRouteIndex = ROUTE_PRIORITY_ORDER.findIndex(route => 
        bServiceName.toLowerCase().includes(route.toLowerCase())
      );
      
      // If both routes are in priority order, sort by priority
      if (aRouteIndex !== -1 && bRouteIndex !== -1) {
        return aRouteIndex - bRouteIndex;
      }
      
      // If only one is in priority order, prioritize it
      if (aRouteIndex !== -1) return -1;
      if (bRouteIndex !== -1) return 1;
      
      // If neither is in priority order, sort alphabetically
      return aServiceName.localeCompare(bServiceName);
    });
  };

  // Local date range state, initialized from defaultDateRange if provided
  const [dateRange, setDateRange] = useState(() => defaultDateRange ? defaultDateRange : hookDateRange);

  // Keep hook and local dateRange in sync
  React.useEffect(() => {
    if (dateRange !== hookDateRange) {
      hookSetDateRange(dateRange);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange]);

  // Local search state (no API call)
  const [search, setSearch] = useState("");

  // Handlers
  const handleTripClick = (trip: any) => {
    if (onTripClick) return onTripClick(trip);
    // Default: navigate to trip details
    window.location.href = `/trips/${trip.trip_id}`;
  };

  // Table columns config (mock for now)
  const columns = useMemo(() => selectedColumns, [selectedColumns]);

  // Pagination
  const totalPages = pageSize ? Math.ceil(total / pageSize) : 1;

  // Enhanced search and status filter (client-side for now)
  const filteredTrips = useMemo(() => {
    let filtered = trips;
    // Status filter
    if (statusFilter) {
      filtered = filtered.filter(trip => (trip.trip_status || '').toLowerCase() === statusFilter.toLowerCase());
    }
    // Search filter (search in all visible columns)
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(trip => {
        return (
          (trip.trip_id && trip.trip_id.toLowerCase().includes(q)) ||
          (trip.service?.service_name && trip.service.service_name.toLowerCase().includes(q)) ||
          (trip.vehicle_number && trip.vehicle_number.toLowerCase().includes(q)) ||
          (trip.trip_drivers && trip.trip_drivers.some((td: any) => (td.driver?.full_name || '').toLowerCase().includes(q))) ||
          (trip.trip_staff_assignments && trip.trip_staff_assignments.some((tsa: any) => 
            tsa.staff_type === 'Helper' && tsa.staff_info && (tsa.staff_info.full_name || '').toLowerCase().includes(q)
          )) ||
          (trip.trip_status && trip.trip_status.toLowerCase().includes(q))
        );
      });
    }
    return filtered;
  }, [trips, search, statusFilter]);

  // Table cell rendering logic matching old implementation
  const renderCell = (trip: any, columnKey: string) => {
    switch (columnKey) {
      case 'trip_id':
        return <Link to={`/trips/${trip.trip_id}`} className="font-medium text-primary hover:underline">{trip.trip_id}</Link>;
      case 'serviceId':
        return <span>{trip.service?.service_name ?? 'N/A'}</span>;
      case 'vehicleNumber':
        return trip.vehicle_number;
      case 'driverNames': {
        // Prefer trip_drivers (if RPC/older payload provides it), otherwise fall back to trip_staff_assignments
        const assignments = trip.trip_drivers || trip.trip_staff_assignments || [];
        const drivers = (assignments || [])
          .filter((td: any) => (td.staff_type ?? td.driver_type ?? 'Driver') === 'Driver')
          .map((td: any) => {
            // normalize shapes:
            // - older shape: { driver: { driver_id, full_name } }
            // - rpc/alias shape: { drivers: { driver_id, full_name } }
            // - trip_staff_assignments shape: { staff_id, staff_info }
            const nested = td.driver || td.drivers || td.staff || td.staff_info;
            if (nested && nested.full_name) return { driver_id: nested.driver_id || nested.helper_id || td.staff_id, full_name: nested.full_name };
            // fallback to staff_id if no nested record available
            return { driver_id: td.staff_id || td.driver_id || `unknown-${Math.random()}`, full_name: td.full_name || td.staff_name || td.staff_id || '-' };
          })
          .filter(Boolean);

        if (drivers.length === 0) return '-';
        return (
          <div className="flex flex-col items-start gap-1">
            {drivers.map((driver: any) =>
              driver && driver.driver_id ? (
                <Link key={driver.driver_id} to={`/staff/${driver.driver_id}?staffType=Driver`} className="text-primary hover:underline text-xs whitespace-nowrap">
                  {driver.full_name}
                </Link>
              ) : (
                <span key={Math.random()} className="text-xs whitespace-nowrap">{driver?.full_name || '-'}</span>
              )
            )}
          </div>
        );
      }
      case 'helperNames': {
        const helpers = (trip.trip_staff_assignments || [])
          .filter((tsa: any) => tsa.staff_type === 'Helper')
          .map((tsa: any) => tsa.staff_info)
          .filter(Boolean);
        if (helpers.length === 0) return '-';
        return (
          <div className="flex flex-col items-start gap-1">
            {helpers.map((helper: any, idx: number) =>
              helper && helper.helper_id ? (
                <Link key={helper.helper_id} to={`/staff/${helper.helper_id}?staffType=Helper`} className="text-primary hover:underline text-xs whitespace-nowrap">
                  {helper.full_name}
                </Link>
              ) : (
                <span key={idx} className="text-xs whitespace-nowrap">{helper?.full_name || '-'}</span>
              )
            )}
          </div>
        );
      }
      case 'tripStatus':
        return <TripStatusBadge status={trip.trip_status} className="text-xs" />;
      case 'departureDateTime':
        return trip.departure_datetime ? format(new Date(trip.departure_datetime), 'dd MMMM, yyyy HH:mm') : '-';
      case 'arrivalDateTime':
        return trip.arrival_datetime ? format(new Date(trip.arrival_datetime), 'dd MMMM, yyyy HH:mm') : '-';
      case 'startOdometer':
        return trip.start_odometer ?? '-';
      case 'endOdometer':
        return trip.end_odometer ?? '-';
      case 'seatsBooked':
        return trip.seats_booked ?? '-';
      case 'totalRevenue':
        return trip.total_revenue != null ? trip.total_revenue.toLocaleString('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }) : '-';
      case 'preTripInspection':
        return trip.pre_trip_inspection_completed ? 'Yes' : 'No';
      case 'createdAt':
        return trip.created_at ? format(new Date(trip.created_at), 'dd MMMM, yyyy HH:mm') : '-';
      case 'service_id':
        return trip.service_id;
      case 'calculated_mileage':
        return trip.calculated_mileage ? `${trip.calculated_mileage.toFixed(2)} km/L` : '-';
      default:
        return '-';
    }
  };

  return (
    <div className="space-y-4">
      {/* Header: Filters, Search, Status Filter, View Toggle */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="flex flex-col sm:flex-row gap-2 items-end">
          {showSearch && (
            <Input
              placeholder="Search by ID, route, vehicle, driver..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-56"
            />
          )}
          {showStatusFilter && (
            <TripStatusFilter
              value={statusFilter ? (statusFilter as TripStatus) : 'All Statuses'}
              onChange={status => setStatusFilter(status === 'All Statuses' ? '' : status)}
              className="w-56"
            />
          )}
          {showDateRange && (
            <DatePickerWithRange
              date={dateRange}
              setDate={setDateRange}
              placeholderText="Filter by departure date"
            />
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* View Toggle Icons */}
          <div className="flex items-center bg-muted/40 rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setView('table')}
              className={`h-10 w-10 flex items-center justify-center rounded-lg transition-colors ${view === 'table' ? 'bg-white shadow text-primary' : 'bg-transparent border border-muted text-muted-foreground hover:bg-muted/60'}`}
              aria-label="Table view"
            >
              <List className={`h-4 w-4 ${view === 'table' ? 'text-primary' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setView('card')}
              className={`h-10 w-10 flex items-center justify-center rounded-lg transition-colors ${view === 'card' ? 'bg-white shadow text-primary' : 'bg-transparent border border-muted text-muted-foreground hover:bg-muted/60'}`}
              aria-label="Card view"
            >
              <LayoutGrid className={`h-4 w-4 ${view === 'card' ? 'text-primary' : ''}`} />
            </button>
          </div>
          {/* Column Chooser Icon */}
          {showColumnChooser && (
            <button
              type="button"
              onClick={() => setColumnDialogOpen(true)}
              className="h-10 w-10 flex items-center justify-center rounded-lg border border-muted bg-white text-muted-foreground hover:bg-muted/60 transition-colors"
              aria-label="Choose columns"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <Dialog open={columnDialogOpen} onOpenChange={setColumnDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Customize Columns</DialogTitle>
          </DialogHeader>
          <form className="grid grid-cols-2 gap-4 py-2">
            {ALL_COLUMNS.map((col, i) => (
              <label key={col.key} className="flex items-center gap-2 cursor-pointer select-none">
                <Checkbox
                  checked={selectedColumns.includes(col.key)}
                  onCheckedChange={checked => {
                    if (checked) {
                      setSelectedColumns(cols => [...cols, col.key]);
                    } else if (selectedColumns.length > 1) {
                      setSelectedColumns(cols => cols.filter(k => k !== col.key));
                    }
                  }}
                />
                <span className="font-medium text-base">{col.label}</span>
              </label>
            ))}
          </form>
          <div className="flex justify-end mt-4">
            <DialogClose asChild>
              <Button type="button" className="bg-blue-600 text-white px-6 py-2 rounded font-semibold">Done</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>

      {/* Table View */}
      {view === 'table' && (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map(col => (
                  <TableHead key={col}>{ALL_COLUMNS.find(c => c.key === col)?.label || col}</TableHead>
                ))}
                {onEditTrip ? <TableHead>Actions</TableHead> : null}    
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={columns.length + 1}><Skeleton className="h-8 w-full" /></TableCell>
                </TableRow>
              ) : filteredTrips.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length + 1}>{emptyState || 'No trips found.'}</TableCell>
                </TableRow>
              ) : (
                filteredTrips.map(trip => renderRow ? renderRow(trip) : (
                  <TableRow key={trip.trip_id} className="hover:bg-muted/50">
                    {columns.map(col => (
                      <TableCell key={col}>{renderCell(trip, col)}</TableCell>
                    ))}
                    
                    {onEditTrip ? <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => onEditTrip && onEditTrip(trip)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                    </TableCell> : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Card View */}
      {view === 'card' && (
        (() => {
          if (isLoading) {
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[...Array(6)].map((_, i) => (
                  <Skeleton key={i} className="h-48 w-full" />
                ))}
              </div>
            );
          }

          if (filteredTrips.length === 0) {
            return (
              <div className="text-center py-8 text-muted-foreground">
                No trips scheduled for this date
              </div>
            );
          }

          const sortedTrips = sortServicesByPriority(filteredTrips);

          return (
            <div className="space-y-6">
              {ROUTE_PRIORITY_ORDER.map((routeName, routeIndex) => {
                const routeTrips = sortedTrips.filter(trip => {
                  const serviceName = (trip.service_name || trip.service?.service_name || '').toLowerCase();
                  return serviceName.includes(routeName.toLowerCase());
                });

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
                        <TripCard
                          key={trip.trip_id}
                          trip={trip}
                          onEdit={onEditTrip}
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
                    (trip.service_name || '').toLowerCase().includes(routeName.toLowerCase())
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
                        <TripCard
                          key={trip.trip_id}
                          trip={trip}
                          onEdit={onEditTrip}
                        />
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          );
        })()
      )}

      {/* Pagination */}
      {pageSize && total > pageSize && (
        <div className="flex justify-center items-center gap-2 mt-4">
          <Button size="sm" variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={isLoading || page === 1}>Prev</Button>
          <span className="text-sm">Page {page} of {totalPages}</span>
          <Button size="sm" variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={isLoading || page === totalPages}>Next</Button>
        </div>
      )}

      {/* Error State */}
      {error && <div className="text-red-500 text-center">{error}</div>}
    </div>
  );
});

TripsList.displayName = 'TripsList';

export default TripsList;