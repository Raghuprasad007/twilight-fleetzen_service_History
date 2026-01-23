import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from '@/components/ui/badge';

import { Search, LayoutGrid, List, Columns3, AlertCircle, Edit, Plus } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Database } from '@/integrations/supabase/types';
import RouteCard from '@/components/routes/RouteCard';
import RouteColumnChooser from '@/components/routes/RouteColumnChooser';
import RouteForm from '@/components/routes/RouteForm';

export type Service = Database['public']['Tables']['services']['Row'];

const fetchServices = async () => {
  const { data, error } = await supabase.from('services').select('*').order('service_id');
  if (error) throw new Error(error.message);
  return data as Service[];
};

const getRatingColor = (rating: number | null) => {
  if (!rating) return 'text-gray-500';
  if (rating >= 4.5) return 'text-green-600';
  if (rating >= 4.0) return 'text-yellow-600';
  return 'text-red-600';
};

const RoutesPage = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState<'table' | 'card'>('table');
  const [isColumnChooserOpen, setIsColumnChooserOpen] = useState(false);
  const [isRouteFormOpen, setIsRouteFormOpen] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<Service | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSourceCity, setFilterSourceCity] = useState('all');
  const [filterDestinationCity, setFilterDestinationCity] = useState('all');

  const { data: services, isLoading, error } = useQuery({ 
    queryKey: ['services'], 
    queryFn: fetchServices 
  });

  // Get all available columns from the services table schema
  const allColumns = useMemo(() => {
    if (!services || services.length === 0) return [];
    
    const sampleService = services[0];
    return Object.keys(sampleService).map(key => ({
      key,
      label: key.split('_').map(word => 
        word.charAt(0).toUpperCase() + word.slice(1)
      ).join(' ')
    }));
  }, [services]);

  const defaultVisibleColumns = ['service_id', 'source_city', 'destination_city', 'max_drivers', 'max_helpers', 'redbus_avg_rating'];

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({});
  const columnsInitialized = useRef(false);

  useEffect(() => {
    if (allColumns.length > 0 && !columnsInitialized.current) {
      const initialColumns = allColumns.reduce((acc, col) => {
        acc[col.key] = defaultVisibleColumns.includes(col.key);
        return acc;
      }, {} as Record<string, boolean>);
      setVisibleColumns(initialColumns);
      columnsInitialized.current = true;
    }
  }, [allColumns]);

  const filteredServices = useMemo(() => {
    if (!services) return [];
    
    return services.filter(service => {
      const searchMatch = searchTerm.trim() === '' ||
        service.service_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        service.service_name?.toLowerCase().includes(searchTerm.toLowerCase());

      const sourceMatch = filterSourceCity === 'all' || service.source_city === filterSourceCity;
      const destinationMatch = filterDestinationCity === 'all' || service.destination_city === filterDestinationCity;
      
      return searchMatch && sourceMatch && destinationMatch;
    });
  }, [services, searchTerm, filterSourceCity, filterDestinationCity]);
  
  const sourceCities = useMemo(() => {
    if (!services) return [];
    return [...new Set(services.map(s => s.source_city).filter(Boolean))];
  }, [services]);

  const destinationCities = useMemo(() => {
    if (!services) return [];
    return [...new Set(services.map(s => s.destination_city).filter(Boolean))];
  }, [services]);

  const renderCell = (service: Service, columnKey: string) => {
    if (columnKey === 'redbus_avg_rating') {
      const rating = service.redbus_avg_rating;
      const count = service.count_of_ratings;
      if (!rating) return '-';
      return (
        <span className={`${getRatingColor(rating)} font-bold`}>
          {rating.toFixed(1)} ({count || 0})
        </span>
      );
    }
    if (columnKey === 'service_id') {
      return (
        <Link 
          to={`/routes/${service.service_id}`} 
          className="font-medium text-primary hover:underline"
        >
          {service.service_id}
        </Link>
      );
    }
    if (columnKey === 'parking_location_id') {
      const parkingLocation = (service as any).parking_location_id;
      if (!parkingLocation) return '-';
      
      // Convert parking location ID to user-friendly name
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
    
    const value = (service as any)[columnKey];
    return value?.toString() ?? '-';
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setFilterSourceCity('all');
    setFilterDestinationCity('all');
  };

  const handleAddRoute = () => {
    setSelectedRoute(null);
    setIsRouteFormOpen(true);
  };

  const handleEditRoute = (service: Service) => {
    setSelectedRoute(service);
    setIsRouteFormOpen(true);
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <h1 className="text-3xl font-bold">Routes</h1>
      
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input 
              placeholder="Search by ID or name..." 
              className="pl-10 w-full sm:w-64" 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)} 
            />
          </div>
          <Select value={filterSourceCity} onValueChange={setFilterSourceCity}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="Filter by Source City" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Source Cities</SelectItem>
              {sourceCities.map(city => (
                <SelectItem key={city} value={city}>{city}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterDestinationCity} onValueChange={setFilterDestinationCity}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="Filter by Destination City" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Destination Cities</SelectItem>
              {destinationCities.map(city => (
                <SelectItem key={city} value={city}>{city}</SelectItem>
              ))}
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
          <Button onClick={handleAddRoute}>
            <Plus className="mr-2 h-4 w-4" />
            Add Route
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
          <span>Error fetching routes: {error.message}</span>
        </div>
      )}

      {!isLoading && !error && (
        filteredServices.length > 0 ? (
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
                    {filteredServices.map((service) => (
                      <TableRow key={service.service_id}>
                        {allColumns.map(col => visibleColumns[col.key] && (
                          <TableCell key={col.key}>
                            {renderCell(service, col.key)}
                          </TableCell>
                        ))}
                        <TableCell>
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 mr-1"
                              onClick={() => handleEditRoute(service)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              asChild
                            >
                              <Link to={`/routes/${service.service_id}`}>
                                <Search className="h-4 w-4" />
                              </Link>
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
              {filteredServices.map((service) => (
                <RouteCard key={service.service_id} service={service} />
              ))}
            </div>
          )
        ) : (
          <div className="text-center py-16 bg-muted/20 rounded-lg border border-dashed">
            <p className="text-lg font-medium text-muted-foreground">No routes match your criteria.</p>
            <p className="text-sm text-muted-foreground mt-1">Try a different search term or filter.</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={handleResetFilters}>
              Clear All Filters
            </Button>
          </div>
        )
      )}

      <RouteColumnChooser
        isOpen={isColumnChooserOpen}
        onOpenChange={setIsColumnChooserOpen}
        visibleColumns={visibleColumns}
        setVisibleColumns={setVisibleColumns}
        allColumns={allColumns}
      />

      <RouteForm
        isOpen={isRouteFormOpen}
        onOpenChange={setIsRouteFormOpen}
        route={selectedRoute}
      />
    </div>
  );
};

export default RoutesPage;