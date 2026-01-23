import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar, Clock, FileText, Search, Play, AlertCircle, Filter, ChevronDown } from 'lucide-react';
import { DatePicker } from '@/components/ui/date-picker';
import {
  loadPublishedInspectionForms,
  loadCompletedInspections,
  InspectionForm
} from '@/utils/inspectionApi';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// Type for assigned inspections
interface AssignedInspection {
  submission_id: string;
  vehicle_number: string;
  trip_id: string;
  form_version_id: string;
  status: string;
  completed_by?: string;
  completed_at?: string;
  created_at: string;
  trip_departure_datetime: string;
  service_id: string;
  service_name: string;
  source_city: string;
  destination_city: string;
  form_name: string;
  vehicle_make_model: string;
  vehicle_type: string;
  inspection_type: 'pre-trip' | 'post-trip';
  vehicle_tags: string[];
}

// Type for display forms (either assigned inspections or available forms)
interface DisplayForm {
  form_version_id: string;
  form_id?: string;
  name: string;
  description?: string;
  version: number;
  created_at: string;
  status: string;
  vehicle_number: string;
  trip_id?: string | null;
  inspection_type: string;
  vehicle_type: string;
  due_date?: string | null;
  form_name: string;
  form_description?: string;
  submission_id?: string;
}


export default function InspectionSchedulesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams(); // Add useSearchParams
  const { user } = useAuth();
  const [forms, setForms] = useState<DisplayForm[]>([]);
  const [completedInspections, setCompletedInspections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Initialize from URL params or defaults
  const initialDateStr = searchParams.get('date');
  const initialDate = initialDateStr ? new Date(initialDateStr) : undefined;

  const [searchDate, setSearchDate] = useState('');
  const [searchDatePicker, setSearchDatePicker] = useState<Date | undefined>(initialDate);

  const initialTab = searchParams.get('tab') === 'completed' ? 'completed' : 'available';
  const [activeTab, setActiveTab] = useState<'available' | 'completed'>(initialTab);

  // Helper function to determine which inspection type to show based on current time
  const getTimeBasedFilter = (): string[] => {
    // Check URL param first
    const shiftParam = searchParams.get('shift');
    if (shiftParam) {
      if (shiftParam.toLowerCase() === 'morning') return ['Morning'];
      if (shiftParam.toLowerCase() === 'evening') return ['Evening'];
    }

    const currentHour = new Date().getHours();

    // If time is between 1 PM (13:00) and 1 AM (01:00), show Evening
    if (currentHour >= 13 || currentHour < 1) {
      return ['Evening'];
    } else {
      // If time is between 1 AM (01:00) and 1 PM (13:00), show Morning
      return ['Morning'];
    }
  };

  const [timeFilter, setTimeFilter] = useState<string[]>(getTimeBasedFilter());

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      console.log('🔍 Starting loadData...');

      const [publishedForms, completed, assigned] = await Promise.all([
        loadPublishedInspectionForms(),
        loadCompletedInspections(initialDateStr || undefined),
        loadAssignedInspections()
      ]);

      console.log('🔍 Data loaded:', {
        publishedForms: publishedForms.length,
        completed: completed.length,
        assigned: assigned.length,
        assignedData: assigned
      });

      // Create inspections list from assigned inspections (show all scheduled forms, not just today's)
      const allScheduledInspections: DisplayForm[] = assigned
        .map(inspection => {
          const form = publishedForms.find(f => f.form_version_id === inspection.form_version_id);
          return {
            form_version_id: inspection.form_version_id,
            form_id: form?.form_id,
            name: form?.name || 'Unknown Form',
            description: form?.description,
            version: form?.version || 1,
            created_at: form?.created_at || inspection.created_at,
            status: inspection.status === 'Scheduled' ? 'Upcoming' : inspection.status,
            vehicle_number: inspection.vehicle_number,
            trip_id: inspection.trip_id,
            inspection_type: inspection.inspection_type,
            vehicle_type: inspection.vehicle_type,
            due_date: inspection.trip_departure_datetime,
            form_name: form?.name || 'Unknown Form',
            form_description: form?.description || '',
            submission_id: inspection.submission_id
          };
        });

      console.log('🔍 Scheduled inspections:', allScheduledInspections.length, allScheduledInspections);

      // Only show scheduled inspections, not available forms
      console.log('🔍 Setting scheduled inspections as forms');
      setForms(allScheduledInspections);

      // If no scheduled inspections, show empty state
      if (allScheduledInspections.length === 0) {
        console.log('🔍 No scheduled inspections found - showing empty state');
      }

      setCompletedInspections(completed);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAssignedInspections = async (): Promise<AssignedInspection[]> => {
    try {
      // First, let's get ALL scheduled submissions without JOINs to see what we have
      const { data: allSubmissions, error: allSubmissionsError } = await supabase
        .from('inspection_submissions' as any)
        .select(`
          submission_id,
          vehicle_number,
          trip_id,
          form_version_id,
          status,
          completed_by,
          completed_at
        `)
        .eq('status', 'Scheduled')
        .order('submission_id', { ascending: true });

      if (allSubmissionsError) throw allSubmissionsError;

      console.log('ALL scheduled submissions (no JOINs):', allSubmissions?.length, allSubmissions);

      // Now let's try the JOIN query to see what gets filtered out
      const { data, error } = await supabase
        .from('inspection_submissions' as any)
        .select(`
          submission_id,
          vehicle_number,
          trip_id,
          form_version_id,
          status,
          completed_by,
          completed_at,
          trips(
            departure_datetime,
            service_id,
            services(
              service_name,
              source_city,
              destination_city
            )
          ),
          inspection_forms!inner(
            name
          ),
          vehicles!inner(
            make_model,
            type,
            inspection_tags
          )
        `)
        .eq('status', 'Scheduled')
        .not('trips.trip_status', 'in', '(Cancelled,Breakdown)')
        .order('submission_id', { ascending: true });

      if (error) throw error;

      console.log('Raw inspection submissions data:', data?.length, data);

      // Transform the data to match our interface
      // Handle cases where trips might be null (trip doesn't exist or was deleted)
      const transformedData: AssignedInspection[] = (data as any[] || [])
        .filter((item: any) => {
          // Only filter out if inspection_forms or vehicles are missing (required)
          // trips can be null - we'll handle that gracefully
          if (!item.inspection_forms || !item.vehicles) {
            console.warn('Skipping submission due to missing required relationships:', {
              submission_id: item.submission_id,
              has_forms: !!item.inspection_forms,
              has_vehicles: !!item.vehicles
            });
            return false;
          }
          return true;
        })
        .map((item: any) => {
          const trips = item.trips || null;
          const services = trips?.services || null;

          // Extract service_id from trip_id if trips is null (format: "serviceId_date")
          let serviceId = trips?.service_id || '';
          let departureDatetime = trips?.departure_datetime || null;

          if (!serviceId && item.trip_id) {
            // Extract service_id from trip_id format (e.g., "980_20251208" -> "980")
            const parts = item.trip_id.split('_');
            if (parts.length > 0) {
              serviceId = parts[0];
            }
          }

          // If no departure_datetime but we have trip_id, try to extract date
          if (!departureDatetime && item.trip_id) {
            const parts = item.trip_id.split('_');
            if (parts.length >= 2) {
              const dateStr = parts[1]; // e.g., "20251208"
              if (dateStr.length === 8) {
                const year = dateStr.substring(0, 4);
                const month = dateStr.substring(4, 6);
                const day = dateStr.substring(6, 8);
                try {
                  departureDatetime = `${year}-${month}-${day}T00:00:00Z`;
                } catch (e) {
                  // Ignore parsing errors
                }
              }
            }
          }

          const departureDate = departureDatetime ? new Date(departureDatetime) : new Date();
          const today = new Date();
          const tomorrow = new Date(today);
          tomorrow.setDate(tomorrow.getDate() + 1);

          // Determine inspection type based on date
          let inspection_type: 'pre-trip' | 'post-trip';
          if (departureDate.toDateString() === today.toDateString()) {
            inspection_type = 'pre-trip';
          } else if (departureDate.toDateString() === tomorrow.toDateString()) {
            inspection_type = 'post-trip';
          } else {
            inspection_type = 'pre-trip'; // Default to pre-trip for other dates
          }

          return {
            submission_id: item.submission_id,
            vehicle_number: item.vehicle_number,
            trip_id: item.trip_id,
            form_version_id: item.form_version_id,
            status: item.status,
            completed_by: item.completed_by,
            completed_at: item.completed_at,
            created_at: departureDatetime || new Date().toISOString(),
            trip_departure_datetime: departureDatetime || '',
            service_id: serviceId,
            service_name: services?.service_name || (serviceId ? `Service ${serviceId}` : 'Unknown Service'),
            source_city: services?.source_city || 'Unknown',
            destination_city: services?.destination_city || 'Unknown',
            form_name: item.inspection_forms?.name || 'Unknown Form',
            vehicle_make_model: item.vehicles?.make_model || 'Unknown Vehicle',
            vehicle_type: item.vehicles?.type || 'Unknown',
            inspection_type,
            vehicle_tags: item.vehicles?.inspection_tags || []
          };
        });

      console.log('Transformed inspection submissions data:', transformedData.length, transformedData);

      // If we have fewer results than expected, log it but don't use slow fallback
      // The main query should work now with left joins
      if (transformedData.length < (allSubmissions?.length || 0)) {
        console.warn(`JOIN query returned ${transformedData.length} results but expected ${allSubmissions?.length}. Some submissions may be missing related data (trips, forms, or vehicles).`);
        // Don't use fallback - it's too slow and the main query should handle most cases
      }

      return transformedData;
    } catch (error) {
      console.error('Error loading assigned inspections:', error);
      return [];
    }
  };

  const loadAvailableFormsWithVehicles = async (publishedForms: InspectionForm[]): Promise<DisplayForm[]> => {
    try {
      console.log('🔍 loadAvailableFormsWithVehicles called with:', publishedForms.length, 'published forms');
      const availableForms: DisplayForm[] = [];

      // Get all vehicles with their tags
      const { data: vehiclesData, error: vehiclesError } = await supabase
        .from('vehicles' as any)
        .select('vehicle_number, type, inspection_tags')
        .eq('status', 'Active');

      if (vehiclesError) {
        console.error('Error loading vehicles:', vehiclesError);
        return [];
      }

      console.log('🔍 Vehicles loaded:', vehiclesData?.length, vehiclesData);


      // Get all inspection scheduling rules
      const { data: rulesData, error: rulesError } = await supabase
        .from('inspection_scheduling_rules' as any)
        .select('rule_id, configuration')
        .eq('is_active', true);

      if (rulesError) {
        console.error('Error loading inspection rules:', rulesError);
        return [];
      }

      for (const form of publishedForms) {
        console.log('🔍 Processing form:', form.form_version_id, form.name);

        // Get form's tags (using form_tags column instead of applicable_tags)
        const { data: formData, error: formError } = await supabase
          .from('inspection_forms' as any)
          .select('form_tags')
          .eq('form_version_id', form.form_version_id)
          .single();

        if (formError) {
          console.error('Error loading form tags:', formError);
          continue;
        }

        const formTags = (formData as any)?.form_tags || [];
        console.log('🔍 Form tags:', formTags);


        if (formTags.length === 0) {
          // If no tags, show as available for any vehicle
          availableForms.push({
            form_version_id: form.form_version_id,
            form_id: form.form_id,
            name: form.name,
            description: form.description,
            version: form.version,
            created_at: form.created_at,
            status: 'Available',
            vehicle_number: 'Any Vehicle',
            trip_id: null,
            inspection_type: 'pre-trip',
            vehicle_type: 'Any',
            due_date: null,
            form_name: form.name,
            form_description: form.description
          });
        } else {
          // Find vehicles that match the form's tags
          const matchingVehicles = (vehiclesData || []).filter((vehicle: any) => {
            const vehicleTags = vehicle.inspection_tags || [];
            // Check if any of the form's tags match the vehicle's tags
            const matches = formTags.some((formTag: string) => vehicleTags.includes(formTag));
            return matches;
          });

          if (matchingVehicles.length === 0) {
            // No matching vehicles, show as available but with no specific vehicle
            availableForms.push({
              form_version_id: form.form_version_id,
              form_id: form.form_id,
              name: form.name,
              description: form.description,
              version: form.version,
              created_at: form.created_at,
              status: 'Available',
              vehicle_number: 'No Matching Vehicles',
              trip_id: null,
              inspection_type: 'pre-trip',
              vehicle_type: 'N/A',
              due_date: null,
              form_name: form.name,
              form_description: form.description
            });
          } else {
            // Create separate entries for each matching vehicle
            matchingVehicles.forEach((vehicle: any) => {
              availableForms.push({
                form_version_id: form.form_version_id,
                form_id: form.form_id,
                name: form.name,
                description: form.description,
                version: form.version,
                created_at: form.created_at,
                status: 'Available',
                vehicle_number: vehicle.vehicle_number,
                trip_id: null,
                inspection_type: 'pre-trip',
                vehicle_type: vehicle.type,
                due_date: null,
                form_name: form.name,
                form_description: form.description
              });
            });
          }
        }
      }

      return availableForms;
    } catch (error) {
      console.error('Error loading available forms with vehicles:', error);
      return [];
    }
  };

  // Helper function to classify inspection into Morning/Evening and Base/Opposite Base
  const classifyInspection = (inspection: DisplayForm): { time: string; location: string } => {
    const formName = inspection.form_name.toLowerCase();

    // Morning forms (Post Trip)
    if (formName.includes('post trip base hyd') ||
      formName.includes('post trip base')) {
      return { time: 'Morning', location: 'Base' };
    }

    if (formName.includes('post trip oppbase') ||
      formName.includes('post trip opp base')) {
      return { time: 'Morning', location: 'Opposite Base' };
    }

    // Evening forms (Pre Trip)
    if (formName.includes('pre trip base hyd') ||
      formName.includes('pre trip base')) {
      return { time: 'Evening', location: 'Base' };
    }

    if (formName.includes('pre trip opp base') ||
      formName.includes('pre trip oppbase')) {
      return { time: 'Evening', location: 'Opposite Base' };
    }

    // Fallback: Check for general patterns
    if (formName.includes('post trip')) {
      return { time: 'Morning', location: 'Base' };
    }

    if (formName.includes('pre trip')) {
      return { time: 'Evening', location: 'Base' };
    }

    return { time: 'Morning', location: 'Base' }; // Default fallback
  };

  const filteredForms = forms.filter(inspection => {
    const matchesSearch = inspection.vehicle_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inspection.form_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inspection.trip_id && inspection.trip_id.toLowerCase().includes(searchQuery.toLowerCase()));

    // const matchesDate = !searchDatePicker || (inspection.due_date &&
    //   new Date(inspection.due_date).toDateString() === searchDatePicker.toDateString());

    const classification = classifyInspection(inspection);
    const matchesTimeFilter = timeFilter.length === 2 || timeFilter.includes(classification.time);

    return matchesSearch && matchesTimeFilter;
  });

  const filteredCompletedInspections = completedInspections.filter(inspection => {
    const matchesSearch = inspection.vehicle_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inspection.inspection_forms?.name && inspection.inspection_forms.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (inspection.trip_id && inspection.trip_id.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesDate = !searchDatePicker || (inspection.completed_at &&
      new Date(inspection.completed_at).toDateString() === searchDatePicker.toDateString());

    // Reuse classify logic for completed inspections
    // Create a dummy DisplayForm to reuse classifyInspection or duplicate logic
    // Duplicating logic is safer here as structure differs slightly
    const formName = inspection.inspection_forms?.name?.toLowerCase() || '';
    let time = 'Morning'; // default
    if (formName.includes('post trip')) time = 'Morning';
    else if (formName.includes('pre trip')) time = 'Evening';
    else if (formName.includes('evening')) time = 'Evening'; // fallback for explicit naming
    else if (formName.includes('afternoon') && !formName.includes('noon')) time = 'Evening'; // example

    // Better: use the same logic as classifyInspection
    // Morning forms (Post Trip)
    if (formName.includes('post trip base hyd') || formName.includes('post trip base')) time = 'Morning';
    else if (formName.includes('post trip oppbase') || formName.includes('post trip opp base')) time = 'Morning';
    // Evening forms (Pre Trip)
    else if (formName.includes('pre trip base hyd') || formName.includes('pre trip base')) time = 'Evening';
    else if (formName.includes('pre trip opp base') || formName.includes('pre trip oppbase')) time = 'Evening';

    const matchesTimeFilter = timeFilter.length === 2 || timeFilter.includes(time);

    return matchesSearch && matchesDate && matchesTimeFilter;
  });

  const handleStartInspection = (inspection: DisplayForm) => {
    // If it's an available form (not assigned to a specific trip), navigate without trip_id
    if (inspection.trip_id === null) {
      navigate(`/inspections/schedules/${inspection.form_version_id}/fill?vehicle_number=${inspection.vehicle_number}`);
    } else {
      navigate(`/inspections/schedules/${inspection.form_version_id}/fill?submission_id=${inspection.submission_id}&vehicle_number=${inspection.vehicle_number}&trip_id=${inspection.trip_id}`);
    }
  };




  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading inspection dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-center">Inspections</h1>
        </div>
      </div>



      {/* Navigation Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as 'available' | 'completed')}
        className="w-full"
      >
        <TabsList className="mb-6 border-b border-gray-200 flex gap-8 bg-transparent px-0">
          <TabsTrigger
            value="available"
            className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'available'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-muted-foreground hover:text-blue-700'
              }`}
          >
            Scheduled
          </TabsTrigger>

          <TabsTrigger
            value="completed"
            className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'completed'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-muted-foreground hover:text-blue-700'
              }`}
          >
            Completed
          </TabsTrigger>
        </TabsList>



        <TabsContent value="available" className="space-y-6">
          {/* Search and Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {/* Search Bar */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search by vehicle, form, or trip ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-full"
              />
            </div>

            {/* Date Picker - Commented out for scheduled inspections */}
            {/* <div className="sm:max-w-xs">
              <DatePicker
                date={searchDatePicker}
                setDate={setSearchDatePicker}
                placeholderText="Filter by date..."
              />
            </div> */}

            {/* Morning/Evening Filter */}
            <div className="sm:max-w-xs">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-between"
                  >
                    {timeFilter.length === 2 ? 'Morning/Evening(Both)' :
                      timeFilter.length === 1 ? timeFilter[0] :
                        'Select Times'}
                    <ChevronDown className="ml-2 h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-56 p-0" align="start">
                  <div className="p-3">
                    <div className="space-y-2">
                      <div
                        className={`flex items-center space-x-2 cursor-pointer p-2 rounded transition-colors ${timeFilter.includes('Morning')
                          ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                          : 'hover:bg-gray-50 text-gray-700'
                          }`}
                        onClick={() => {
                          if (timeFilter.includes('Morning')) {
                            setTimeFilter(timeFilter.filter(t => t !== 'Morning'));
                          } else {
                            setTimeFilter([...timeFilter, 'Morning']);
                          }
                        }}
                      >
                        <div className="w-4 h-4 flex items-center justify-center">
                          {timeFilter.includes('Morning') && (
                            <svg className="w-4 h-4 text-blue-700" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </div>
                        <label className="text-sm font-medium cursor-pointer">
                          Morning
                        </label>
                      </div>
                      <div
                        className={`flex items-center space-x-2 cursor-pointer p-2 rounded transition-colors ${timeFilter.includes('Evening')
                          ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                          : 'hover:bg-gray-50 text-gray-700'
                          }`}
                        onClick={() => {
                          if (timeFilter.includes('Evening')) {
                            setTimeFilter(timeFilter.filter(t => t !== 'Evening'));
                          } else {
                            setTimeFilter([...timeFilter, 'Evening']);
                          }
                        }}
                      >
                        <div className="w-4 h-4 flex items-center justify-center">
                          {timeFilter.includes('Evening') && (
                            <svg className="w-4 h-4 text-blue-700" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </div>
                        <label className="text-sm font-medium cursor-pointer">
                          Evening
                        </label>
                      </div>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            {/* Clear Filters Button - Commented out for scheduled inspections */}
            {/* {(searchQuery || timeFilter.length !== 2) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  // setSearchDatePicker(undefined); // Commented out for scheduled inspections
                  setTimeFilter(getTimeBasedFilter());
                }}
                className="flex items-center justify-center gap-2 w-full sm:w-auto"
              >
                <Filter className="w-4 h-4" />
                <span className="sm:hidden">Clear</span>
                <span className="hidden sm:inline">Clear Filters</span>
              </Button>
            )} */}
          </div>

          {/* Inspection Schedules Cards */}
          {filteredForms.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No inspection schedules found</h3>
              <p className="text-gray-600">
                {searchQuery
                  ? 'No schedules match your search criteria. Try adjusting your search terms.'
                  : 'No inspection schedules found. Create trips and assign forms to see schedules here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Group forms by Morning/Evening and Base/Opposite Base */}
              {(() => {
                const morningBaseForms = filteredForms.filter(form => {
                  const classification = classifyInspection(form);
                  return classification.time === 'Morning' && classification.location === 'Base';
                });
                const morningOppBaseForms = filteredForms.filter(form => {
                  const classification = classifyInspection(form);
                  return classification.time === 'Morning' && classification.location === 'Opposite Base';
                });
                const eveningBaseForms = filteredForms.filter(form => {
                  const classification = classifyInspection(form);
                  return classification.time === 'Evening' && classification.location === 'Base';
                });
                const eveningOppBaseForms = filteredForms.filter(form => {
                  const classification = classifyInspection(form);
                  return classification.time === 'Evening' && classification.location === 'Opposite Base';
                });

                return (
                  <>
                    {/* Morning Section */}
                    {(morningBaseForms.length > 0 || morningOppBaseForms.length > 0) && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-3 py-3 px-4 bg-orange-200 border-l-4 border-orange-600 rounded-r-lg">
                          <h2 className="text-xl font-bold text-gray-900">Morning Inspections</h2>
                        </div>

                        {/* Morning Base Forms */}
                        {morningBaseForms.length > 0 && (
                          <div className="space-y-2">
                            <h3 className="text-base font-medium text-orange-700 ml-4 bg-orange-100 px-3 py-2 rounded-lg border-l-4 border-orange-500">Base Inspections</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {morningBaseForms.map((form) => (
                                <Card key={`${form.form_version_id}-${form.submission_id || form.vehicle_number}-${form.trip_id || 'no-trip'}`} className="hover:shadow-lg transition-shadow">
                                  <CardContent className="p-4">
                                    {/* Top Section */}
                                    <div className="flex items-start justify-between mb-3">
                                      <div>
                                        <h3 className="text-xl font-bold text-gray-900">{form.vehicle_number}</h3>
                                        <p className="text-sm text-gray-600 mt-1">{form.name}</p>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Badge className="bg-green-100 text-green-800 border-green-200">
                                          {form.status}
                                        </Badge>
                                        <Button
                                          onClick={() => handleStartInspection(form)}
                                          size="sm"
                                          className="bg-blue-600 hover:bg-blue-700"
                                        >
                                          Start
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Separator */}
                                    <div className="border-t border-gray-200 mb-3"></div>

                                    {/* Bottom Section */}
                                    <div className="flex items-center justify-between">
                                      <div className="text-sm text-gray-900">
                                        {form.trip_id ? (
                                          <span><span className="font-bold">{form.trip_id.split('_')[0]}</span>, {form.due_date ? new Date(form.due_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date(form.due_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
                                        ) : (
                                          <span>{form.due_date ? new Date(form.due_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date(form.due_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
                                        )}
                                      </div>
                                      <div className="text-sm text-gray-900">
                                        Due:
                                      </div>
                                    </div>
                                  </CardContent>
                                </Card>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Morning Opposite Base Forms */}
                        {morningOppBaseForms.length > 0 && (
                          <div className="space-y-2">
                            <h3 className="text-base font-medium text-orange-700 ml-4 bg-orange-100 px-3 py-2 rounded-lg border-l-4 border-orange-500">Opposite Base Inspections</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {morningOppBaseForms.map((form) => (
                                <Card key={`${form.form_version_id}-${form.submission_id || form.vehicle_number}-${form.trip_id || 'no-trip'}`} className="hover:shadow-lg transition-shadow">
                                  <CardContent className="p-4">
                                    {/* Top Section */}
                                    <div className="flex items-start justify-between mb-3">
                                      <div>
                                        <h3 className="text-xl font-bold text-gray-900">{form.vehicle_number}</h3>
                                        <p className="text-sm text-gray-600 mt-1">{form.name}</p>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Badge className="bg-green-100 text-green-800 border-green-200">
                                          {form.status}
                                        </Badge>
                                        <Button
                                          onClick={() => handleStartInspection(form)}
                                          size="sm"
                                          className="bg-blue-600 hover:bg-blue-700"
                                        >
                                          Start
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Separator */}
                                    <div className="border-t border-gray-200 mb-3"></div>

                                    {/* Bottom Section */}
                                    <div className="flex justify-between items-center text-sm">
                                      <div className="text-gray-600">
                                        {form.due_date ? (
                                          <span>{new Date(form.due_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date(form.due_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                                        ) : (
                                          <span>{form.due_date ? new Date(form.due_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date(form.due_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
                                        )}
                                      </div>
                                      <div className="text-sm text-gray-900">
                                        Due:
                                      </div>
                                    </div>
                                  </CardContent>
                                </Card>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Evening Section */}
                    {(eveningBaseForms.length > 0 || eveningOppBaseForms.length > 0) && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-3 py-3 px-4 bg-blue-200 border-l-4 border-blue-600 rounded-r-lg">
                          <h2 className="text-xl font-bold text-gray-900">Evening Inspections</h2>
                        </div>

                        {/* Evening Base Forms */}
                        {eveningBaseForms.length > 0 && (
                          <div className="space-y-2">
                            <h3 className="text-base font-medium text-blue-700 ml-4 bg-blue-100 px-3 py-2 rounded-lg border-l-4 border-blue-500">Base Inspections</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {eveningBaseForms.map((form) => (
                                <Card key={`${form.form_version_id}-${form.submission_id || form.vehicle_number}-${form.trip_id || 'no-trip'}`} className="hover:shadow-lg transition-shadow">
                                  <CardContent className="p-4">
                                    {/* Top Section */}
                                    <div className="flex items-start justify-between mb-3">
                                      <div>
                                        <h3 className="text-xl font-bold text-gray-900">{form.vehicle_number}</h3>
                                        <p className="text-sm text-gray-600 mt-1">{form.name}</p>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Badge className="bg-green-100 text-green-800 border-green-200">
                                          {form.status}
                                        </Badge>
                                        <Button
                                          onClick={() => handleStartInspection(form)}
                                          size="sm"
                                          className="bg-blue-600 hover:bg-blue-700"
                                        >
                                          Start
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Separator */}
                                    <div className="border-t border-gray-200 mb-3"></div>

                                    {/* Bottom Section */}
                                    <div className="flex justify-between items-center text-sm">
                                      <div className="text-gray-600">
                                        {form.due_date ? (
                                          <span>{new Date(form.due_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date(form.due_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                                        ) : (
                                          <span>{form.due_date ? new Date(form.due_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date(form.due_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
                                        )}
                                      </div>
                                      <div className="text-sm text-gray-900">
                                        Due:
                                      </div>
                                    </div>
                                  </CardContent>
                                </Card>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Evening Opposite Base Forms */}
                        {eveningOppBaseForms.length > 0 && (
                          <div className="space-y-2">
                            <h3 className="text-base font-medium text-blue-700 ml-4 bg-blue-100 px-3 py-2 rounded-lg border-l-4 border-blue-500">Opposite Base Inspections</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {eveningOppBaseForms.map((form) => (
                                <Card key={`${form.form_version_id}-${form.submission_id || form.vehicle_number}-${form.trip_id || 'no-trip'}`} className="hover:shadow-lg transition-shadow">
                                  <CardContent className="p-4">
                                    {/* Top Section */}
                                    <div className="flex items-start justify-between mb-3">
                                      <div>
                                        <h3 className="text-xl font-bold text-gray-900">{form.vehicle_number}</h3>
                                        <p className="text-sm text-gray-600 mt-1">{form.name}</p>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Badge className="bg-green-100 text-green-800 border-green-200">
                                          {form.status}
                                        </Badge>
                                        <Button
                                          onClick={() => handleStartInspection(form)}
                                          size="sm"
                                          className="bg-blue-600 hover:bg-blue-700"
                                        >
                                          Start
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Separator */}
                                    <div className="border-t border-gray-200 mb-3"></div>

                                    {/* Bottom Section */}
                                    <div className="flex justify-between items-center text-sm">
                                      <div className="text-gray-600">
                                        {form.due_date ? (
                                          <span>{new Date(form.due_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date(form.due_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                                        ) : (
                                          <span>{form.due_date ? new Date(form.due_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date(form.due_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
                                        )}
                                      </div>
                                      <div className="text-sm text-gray-900">
                                        Due:
                                      </div>
                                    </div>
                                  </CardContent>
                                </Card>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </TabsContent>

        <TabsContent value="completed" className="space-y-6">
          {/* Search and Filter Bar for Completed Forms */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {/* Search Bar */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search by vehicle, form, or trip ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-full"
              />
            </div>

            {/* Date Picker */}
            <div className="sm:max-w-xs">
              <DatePicker
                date={searchDatePicker}
                setDate={setSearchDatePicker}
                placeholderText="Filter by date..."
              />
            </div>

            {/* Clear Filters Button */}
            {(searchQuery || searchDatePicker) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setSearchDatePicker(undefined);
                }}
                className="flex items-center justify-center gap-2 w-full sm:w-auto"
              >
                <Filter className="w-4 h-4" />
                <span className="sm:hidden">Clear</span>
                <span className="hidden sm:inline">Clear Filters</span>
              </Button>
            )}
          </div>

          {filteredCompletedInspections.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No completed inspections</h3>
              <p className="text-gray-600">
                {(searchQuery || searchDatePicker)
                  ? 'No completed inspections match your search criteria. Try adjusting your search terms or date filter.'
                  : 'Completed inspections will appear here once you start filling out forms.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCompletedInspections.map((inspection) => (
                <Card key={inspection.submission_id} className="hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-lg font-semibold text-gray-900 mb-1">
                          {inspection.inspection_forms?.name || 'Unknown Form'}
                        </CardTitle>
                        <CardDescription className="text-sm text-gray-600">
                          {inspection.vehicle_number}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className="bg-green-100 text-green-800">
                          Completed
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/inspections/submissions/${inspection.submission_id}/view`)}
                        >
                          View
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-3">
                      <div className="text-sm text-gray-600">
                        Completed {new Date(inspection.completed_at).toLocaleDateString()}
                      </div>
                      {inspection.trip_id && (
                        <div className="flex items-center justify-between text-sm text-gray-600">
                          <div className="font-bold">
                            {inspection.trips?.service_id || inspection.trip_id.split('_')[0]}
                            {inspection.trips?.departure_datetime ? (
                              <span>, {new Date(inspection.trips.departure_datetime).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                            ) : inspection.trip_id ? (
                              // Try to extract date from trip_id format (e.g., "980_20251208")
                              <span>, {(() => {
                                const parts = inspection.trip_id.split('_');
                                if (parts.length >= 2) {
                                  const dateStr = parts[1]; // e.g., "20251208"
                                  if (dateStr.length === 8) {
                                    const year = dateStr.substring(0, 4);
                                    const month = dateStr.substring(4, 6);
                                    const day = dateStr.substring(6, 8);
                                    try {
                                      const date = new Date(`${year}-${month}-${day}`);
                                      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                                    } catch (e) {
                                      return 'N/A';
                                    }
                                  }
                                }
                                return 'N/A';
                              })()}</span>
                            ) : (
                              <span>, N/A</span>
                            )}
                          </div>
                          <div>
                            Due:
                          </div>
                        </div>
                      )}

                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}