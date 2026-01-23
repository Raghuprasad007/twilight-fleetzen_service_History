import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getAvailableServices,
  getRatingsReport,
  triggerFetchRatings,
  getRatingColor,
  formatRating,
  type Service
} from '@/utils/redbusRatingsApi';
import { DateRange } from 'react-day-picker';
import { format, eachDayOfInterval } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { RefreshCw, Search, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

// Route priority order for sorting services
const ROUTE_PRIORITY_ORDER = [
  'Tirupathi',  // Fixed spelling to match database
  'Bangalore',
  'Pune',
  'Guntur',
  'Eluru',
  'Bhimavaram',
  'Vijayawada'
];

export default function RedbusRatingsPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [ratingsReport, setRatingsReport] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchingRatings, setFetchingRatings] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    const today = new Date();
    const fiveDaysAgo = new Date();
    fiveDaysAgo.setDate(today.getDate() - 5);
    return { from: fiveDaysAgo, to: today };
  });
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [highlightedServiceId, setHighlightedServiceId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const { toast } = useToast();
  const { role } = useAuth();

  // Load services on component mount
  useEffect(() => {
    loadServices();
  }, []);

  // Load ratings when filters change
  useEffect(() => {
    if (services.length > 0 && dateRange?.from && dateRange?.to) {
      loadRatingsReport();
    }
  }, [services, dateRange, selectedServices]);

  const loadServices = async () => {
    try {
      setLoading(true);
      const availableServices = await getAvailableServices();
      setServices(availableServices);
      // Check for service_id in URL params for deep linking highlighting
      const params = new URLSearchParams(window.location.search);
      const serviceIdParam = params.get('service_id');

      if (serviceIdParam && availableServices.some(s => s.service_id === serviceIdParam)) {
        setHighlightedServiceId(serviceIdParam);
        // Scroll to element after a short delay to allow rendering
        setTimeout(() => {
          const element = document.getElementById(`service-row-${serviceIdParam}`);
          if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 1000);
      }

      // Default to all services selected regardless of deep link
      setSelectedServices(availableServices.map(s => s.service_id));
    } catch (error) {
      console.error('Error loading services:', error);
      toast({
        title: "Error",
        description: "Failed to load services. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const loadRatingsReport = async () => {
    try {
      setLoading(true);

      if (selectedServices.length === 0) {
        setRatingsReport([]);
        return;
      }

      const startDate = dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined;
      const endDate = dateRange?.to ? format(dateRange.to, 'yyyy-MM-dd') : undefined;

      const reportData = await getRatingsReport(selectedServices, startDate, endDate);
      setRatingsReport(reportData);
    } catch (error) {
      console.error('Error loading ratings report:', error);
      toast({
        title: "Error",
        description: "Failed to load ratings data. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFetchLatestRatings = async () => {
    try {
      setFetchingRatings(true);
      const result = await triggerFetchRatings();

      // Log the full response for verification
      console.log('🔍 Edge Function Response:', result);

      toast({
        title: "Success",
        description: `Fetched ratings for ${result.processed_services || 0} services`,
      });

      // Reload the data after fetching
      await loadRatingsReport();
    } catch (error) {
      console.error('❌ Error fetching latest ratings:', error);
      toast({
        title: "Error",
        description: "Failed to fetch latest ratings. Please try again.",
        variant: "destructive"
      });
    } finally {
      setFetchingRatings(false);
    }
  };

  const handleServiceSelection = (value: string) => {
    if (value === 'all') {
      setSelectedServices(services.map(s => s.service_id));
    } else {
      setSelectedServices(value ? value.split(',') : []);
    }
  };

  const handleSelectAll = () => {
    setSelectedServices(services.map(s => s.service_id));
  };

  const handleDeselectAll = () => {
    setSelectedServices([]);
  };

  const handleServiceToggle = (serviceId: string) => {
    if (selectedServices.includes(serviceId)) {
      setSelectedServices(selectedServices.filter(id => id !== serviceId));
    } else {
      setSelectedServices([...selectedServices, serviceId]);
    }
  };

  // Helper function to abbreviate city names by taking first 3 characters
  const abbreviateCityName = (cityName: string): string => {
    return cityName.substring(0, 3);
  };

  // Helper function to format service name with abbreviations
  const formatServiceName = (serviceName: string): string => {
    // Remove service ID from the beginning (e.g., "1046 Hyderabad-Eluru" -> "Hyderabad-Eluru")
    const withoutServiceId = serviceName.replace(/^\d+\s+/, '');

    const parts = withoutServiceId.split(/[-–—]/);
    if (parts.length >= 2) {
      const fromCity = parts[0].trim();
      const toCity = parts[1].trim();
      return `${abbreviateCityName(fromCity)}-${abbreviateCityName(toCity)}`;
    }
    return withoutServiceId;
  };

  // Helper function to get route priority for sorting
  const getRoutePriority = (serviceName: string): number => {
    const withoutServiceId = serviceName.replace(/^\d+\s+/, '');
    const parts = withoutServiceId.split(/[-–—]/);

    if (parts.length >= 2) {
      const fromCity = parts[0].trim();
      const toCity = parts[1].trim();

      // Check both from and to cities for priority
      const fromPriority = ROUTE_PRIORITY_ORDER.indexOf(fromCity);
      const toPriority = ROUTE_PRIORITY_ORDER.indexOf(toCity);

      // Use the higher priority (lower index number)
      if (fromPriority !== -1 && toPriority !== -1) {
        return Math.min(fromPriority, toPriority);
      } else if (fromPriority !== -1) {
        return fromPriority;
      } else if (toPriority !== -1) {
        return toPriority;
      }
    }

    // If no priority found, put at the end
    return ROUTE_PRIORITY_ORDER.length;
  };

  // Filter and sort services based on search query and route priority
  const filteredServices = useMemo(() => {
    let filtered = services;

    // Apply search filter if query exists
    if (searchQuery) {
      filtered = services.filter(service =>
        service.service_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.service_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Sort by route priority
    return filtered.sort((a, b) => {
      const priorityA = getRoutePriority(a.service_name);
      const priorityB = getRoutePriority(b.service_name);

      // If priorities are the same, sort by service ID
      if (priorityA === priorityB) {
        return a.service_id.localeCompare(b.service_id);
      }

      return priorityA - priorityB;
    });
  }, [services, searchQuery]);

  // Generate date columns (sorted descending, latest first)
  const dateColumns = useMemo(() => {
    if (!dateRange?.from || !dateRange?.to) return [];

    const dates = eachDayOfInterval({
      start: dateRange.from,
      end: dateRange.to
    });

    return dates.sort((a, b) => b.getTime() - a.getTime()); // Descending order (latest first)
  }, [dateRange]);

  // Sort selected services by route priority
  const sortedSelectedServices = useMemo(() => {
    return selectedServices
      .map(serviceId => services.find(s => s.service_id === serviceId))
      .filter(Boolean)
      .sort((a, b) => {
        const priorityA = getRoutePriority(a!.service_name);
        const priorityB = getRoutePriority(b!.service_name);

        // If priorities are the same, sort by service ID
        if (priorityA === priorityB) {
          return a!.service_id.localeCompare(b!.service_id);
        }

        return priorityA - priorityB;
      })
      .map(service => service!.service_id);
  }, [selectedServices, services]);

  // Get rating data for a specific service and date from the pivoted report
  const getRatingForServiceAndDate = (serviceId: string, date: Date): any | null => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const serviceReport = ratingsReport.find(report => report.service_id === serviceId);

    if (serviceReport && serviceReport.rating_data && serviceReport.rating_data[dateStr]) {
      return serviceReport.rating_data[dateStr];
    }

    return null;
  };

  if (loading && services.length === 0) {
    return (
      <div className="max-w-7xl mx-auto p-4 md:p-8">
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-1 md:p-2">
      <div className="space-y-2">
        {/* Header */}
        <div className="flex items-center justify-end mb-1">
          <div className="flex items-center gap-4">
            {role === 'Admin' && (
              <Button
                onClick={handleFetchLatestRatings}
                disabled={fetchingRatings}
                variant="outline"
                size="icon"
                className="flex items-center justify-center"
                title={fetchingRatings ? 'Fetching...' : 'Fetch Latest'}
              >
                <RefreshCw className={`h-4 w-4 ${fetchingRatings ? 'animate-spin' : ''}`} />
              </Button>
            )}
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-3">
            <div className="flex flex-col lg:flex-row gap-2 items-end justify-between">
              <div className="flex flex-col lg:flex-row gap-2 items-end">
                {/* Date Range Selector */}
                <div className="w-64">
                  <DatePickerWithRange
                    date={dateRange}
                    setDate={setDateRange}
                    className="w-full"
                  />
                </div>

                {/* Service Selector - Multi-Select ComboBox */}
                <div className="flex items-center gap-2">
                  <div className="w-64">
                    <Select open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select services">
                          {selectedServices.length === services.length
                            ? 'All Services Selected'
                            : selectedServices.length === 0
                              ? 'Select Services'
                              : `${selectedServices.length} Services Selected`}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {/* Search Input */}
                        <div className="p-2 border-b">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                            <Input
                              placeholder="Search services..."
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              className="pl-10 h-8"
                              onClick={(e) => e.stopPropagation()}
                            />
                          </div>
                        </div>

                        {/* Bulk Action Buttons */}
                        <div className="p-2 border-b">
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleSelectAll}
                              className="flex items-center gap-1 h-7 text-xs"
                            >
                              Select All
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleDeselectAll}
                              className="flex items-center gap-1 h-7 text-xs"
                            >
                              Deselect All
                            </Button>
                          </div>
                        </div>

                        {/* Services List */}
                        <div className="max-h-48 overflow-y-auto">
                          {filteredServices.length === 0 ? (
                            <div className="p-3 text-sm text-gray-500 text-center">
                              No services found
                            </div>
                          ) : (
                            filteredServices.map((service) => (
                              <div
                                key={service.service_id}
                                className={`flex items-center space-x-2 p-2 hover:bg-gray-100 cursor-pointer ${selectedServices.includes(service.service_id)
                                  ? 'bg-blue-50 text-blue-600'
                                  : ''
                                  }`}
                                onClick={() => handleServiceToggle(service.service_id)}
                              >
                                <div className="flex items-center space-x-2 flex-1">
                                  {selectedServices.includes(service.service_id) && (
                                    <span className="text-blue-600 font-bold">✓</span>
                                  )}
                                  <span className="text-sm">
                                    {service.service_id} - {formatServiceName(service.service_name)}
                                  </span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Selected Services Count - Now beside the selector */}
                  {selectedServices.length > 0 && (
                    <div className="text-xs text-gray-600 whitespace-nowrap">
                      {selectedServices.length} service{selectedServices.length !== 1 ? 's' : ''} selected
                    </div>
                  )}
                </div>
              </div>

              {/* Apply Filters Button - Now at extreme right */}
              <div className="flex-shrink-0">
                <Button onClick={loadRatingsReport} disabled={loading}>
                  {loading ? 'Loading...' : 'Apply Filters'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Ratings Data Grid */}
        <Card>
          <CardContent>
            {selectedServices.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Please select at least one service to view ratings.
              </div>
            ) : loading ? (
              <div className="space-y-4">
                {/* Skeleton for table header */}
                <div className="flex">
                  <Skeleton className="h-12 w-[200px] mr-4" />
                  {dateColumns.map((_, index) => (
                    <Skeleton key={index} className="h-12 w-[120px] mr-4" />
                  ))}
                </div>
                {/* Skeleton for table rows */}
                {selectedServices.slice(0, 5).map((_, index) => (
                  <div key={index} className="flex">
                    <Skeleton className="h-16 w-[200px] mr-4" />
                    {dateColumns.map((_, colIndex) => (
                      <Skeleton key={colIndex} className="h-16 w-[120px] mr-4" />
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-auto max-h-[70vh]">
                <table className="min-w-full border-collapse border-2 border-gray-300">
                  <thead className="sticky top-0 bg-white z-20">
                    <tr>
                      {/* Sticky Service Column Header */}
                      <th
                        className="fixed left-0 bg-white z-50 border-2 border-r-2 border-b-2 border-gray-400 w-[200px] p-3 font-semibold shadow-lg text-left"
                        style={{
                          position: 'fixed',
                          top: '0px',
                          left: '0px',
                          zIndex: 50,
                          minWidth: '200px',
                          maxWidth: '200px'
                        }}
                      >
                        Service
                      </th>
                      {/* Date Headers */}
                      {dateColumns.map((date) => (
                        <th key={date.toISOString()} className="min-w-[120px] p-3 font-semibold text-center border-2 border-r-2 border-b-2 border-gray-400 bg-white">
                          {format(date, 'MMM dd')}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {sortedSelectedServices.map((serviceId) => {
                      const service = services.find(s => s.service_id === serviceId);
                      if (!service) return null;

                      return (
                        <tr
                          key={service.service_id}
                          id={`service-row-${service.service_id}`}
                          className={highlightedServiceId === service.service_id ? "bg-blue-50" : ""}
                        >
                          {/* Sticky Service Column */}
                          <td
                            className={`sticky left-0 border-2 border-r-2 w-[200px] p-3 shadow-sm ${highlightedServiceId === service.service_id ? "bg-blue-50 z-30" : "bg-white border-gray-400 z-20"}`}
                            style={{
                              position: 'sticky',
                              left: 0,
                              zIndex: highlightedServiceId === service.service_id ? 30 : 20,
                              minWidth: '200px',
                              maxWidth: '200px',
                              boxShadow: highlightedServiceId === service.service_id ? 'inset 0 0 0 2px #2563eb' : undefined
                            }}
                          >
                            <div className="font-medium">
                              {service.service_id} {formatServiceName(service.service_name)}
                            </div>
                          </td>

                          {/* Rating Cells */}
                          {dateColumns.map((date) => {
                            const ratingData = getRatingForServiceAndDate(service.service_id, date);
                            return (
                              <td
                                key={`${service.service_id}-${date.toISOString()}`}
                                className={`min-w-[120px] p-3 border-2 border-r-2 ${highlightedServiceId === service.service_id ? "relative z-10" : "border-gray-400"}`}
                                style={{
                                  backgroundColor: ratingData?.has_data
                                    ? getRatingColor(ratingData.rating)
                                    : (highlightedServiceId === service.service_id ? '#eff6ff' : '#f9fafb'),
                                  boxShadow: highlightedServiceId === service.service_id ? 'inset 0 0 0 2px #2563eb' : undefined
                                }}
                              >
                                {ratingData?.has_data ? (
                                  <div className="text-center">
                                    <div className="font-semibold">
                                      {formatRating(ratingData.rating)} ({ratingData.number_of_ratings})
                                    </div>
                                    <div className="text-xs font-bold mt-1">
                                      {ratingData.srp || '-'}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-center text-gray-400 text-sm">
                                    No Data
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
