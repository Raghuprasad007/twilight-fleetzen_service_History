import React, { useState, useMemo, useEffect } from 'react';
import { ServiceKPICards } from './ServiceKPICards';
import { ServiceHistoryFilters } from './ServiceHistoryFilters';
import { ServiceEventCard } from './ServiceEventCard';
import { ServiceHistoryLoading } from './ServiceHistoryLoading';
import { ServiceEvent } from '@/types/serviceHistory';
import { Card, CardContent } from '@/components/ui/card';
import { FileX, Filter, AlertCircle } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { Button } from '@/components/ui/button';

interface ServiceHistoryTabProps {
    vehicleNumber: string;
    isLoading?: boolean;
    error?: string | null;
}

/**
 * ServiceHistoryTab Component
 * 
 * Main container for the service history interface. This component:
 * - Fetches service events for the vehicle (currently using mock data)
 * - Displays KPI summary cards
 * - Provides filtering controls (date range, service type, search)
 * - Renders filtered service event cards
 * - Handles empty states and loading states
 * 
 * Future: Will connect to Supabase tables when they are created
 */
export const ServiceHistoryTab: React.FC<ServiceHistoryTabProps> = ({
    vehicleNumber,
    isLoading = false,
    error = null
}) => {
    // Filter state
    const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
    const [searchQuery, setSearchQuery] = useState('');
    const [kmsRange, setKmsRange] = useState<{ min: number | null; max: number | null }>({ min: null, max: null });
    const [allEvents, setAllEvents] = useState<ServiceEvent[]>([]);
    const [isLoadingEvents, setIsLoadingEvents] = useState(true);

    // Fetch service events from Supabase
    useEffect(() => {
        async function loadServiceHistory() {
            setIsLoadingEvents(true);
            try {
                const { fetchServiceHistory } = await import('@/utils/fetchServiceHistory');
                const events = await fetchServiceHistory(vehicleNumber);
                setAllEvents(events);
            } catch (error) {
                console.error('Error loading service history:', error);
                setAllEvents([]);
            } finally {
                setIsLoadingEvents(false);
            }
        }

        loadServiceHistory();
    }, [vehicleNumber]);

    // Filter events based on current filter state
    const filteredEvents = useMemo(() => {
        console.log('[ServiceHistoryTab] Filtering events. Total events:', allEvents.length);
        console.log('[ServiceHistoryTab] Current filters:', { dateRange, searchQuery, kmsRange });

        let filtered = [...allEvents];

        // Filter by date range
        if (dateRange?.from || dateRange?.to) {
            filtered = filtered.filter(event => {
                const eventDate = new Date(event.job_card_date);
                if (dateRange.from && eventDate < dateRange.from) return false;
                if (dateRange.to && eventDate > dateRange.to) return false;
                return true;
            });
            console.log('[ServiceHistoryTab] After date filter:', filtered.length);
        }

        // Filter by KMS range
        if (kmsRange.min !== null || kmsRange.max !== null) {
            filtered = filtered.filter(event => {
                if (kmsRange.min !== null && event.kms < kmsRange.min) return false;
                if (kmsRange.max !== null && event.kms > kmsRange.max) return false;
                return true;
            });
            console.log('[ServiceHistoryTab] After KMS filter:', filtered.length);
        }

        // Filter by search query
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(event => {
                return (
                    event.job_card_no.toLowerCase().includes(query) ||
                    event.dealer_name.toLowerCase().includes(query) ||
                    event.dealer_city.toLowerCase().includes(query)
                );
            });
            console.log('[ServiceHistoryTab] After search filter:', filtered.length);
        }

        // Sort by date (newest first)
        const sorted = filtered.sort((a, b) => {
            return new Date(b.job_card_date).getTime() - new Date(a.job_card_date).getTime();
        });

        console.log('[ServiceHistoryTab] Final filtered events:', sorted.length);
        return sorted;
    }, [allEvents, dateRange, searchQuery, kmsRange]);

    // Clear all filters
    const handleClearFilters = () => {
        setDateRange(undefined);
        setSearchQuery('');
        setKmsRange({ min: null, max: null });
    };

    // Check if any filters are active
    const hasActiveFilters = dateRange?.from || dateRange?.to || searchQuery.trim() || kmsRange.min !== null || kmsRange.max !== null;

    // Show loading state
    if (isLoading || isLoadingEvents) {
        return <ServiceHistoryLoading />;
    }

    // Show error state
    if (error) {
        return (
            <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                    <AlertCircle className="w-16 h-16 text-destructive mb-4" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                        Error Loading Service History
                    </h3>
                    <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                        {error}
                    </p>
                    <Button
                        variant="outline"
                        onClick={() => window.location.reload()}
                    >
                        Try Again
                    </Button>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            {/* Filter Controls */}
            <ServiceHistoryFilters
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                kmsRange={kmsRange}
                onKmsRangeChange={setKmsRange}
                onClearFilters={handleClearFilters}
            />

            {/* Service Events List */}
            {filteredEvents.length > 0 ? (
                <div className="space-y-4">
                    {filteredEvents.map((event) => (
                        <ServiceEventCard
                            key={event.id}
                            event={event}
                            allEvents={allEvents}
                        />
                    ))}
                </div>
            ) : (
                // Empty State
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                        {allEvents.length === 0 ? (
                            // No service history at all
                            <>
                                <FileX className="w-16 h-16 text-muted-foreground mb-4" />
                                <h3 className="text-lg font-semibold text-foreground mb-2">
                                    No Service History Available
                                </h3>
                                <p className="text-sm text-muted-foreground text-center max-w-md">
                                    Service records will appear here once they're added to the system.
                                </p>
                            </>
                        ) : (
                            // No results from filters
                            <>
                                <Filter className="w-16 h-16 text-muted-foreground mb-4" />
                                <h3 className="text-lg font-semibold text-foreground mb-2">
                                    No Services Found
                                </h3>
                                <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                                    Try adjusting your filters or date range to see more results.
                                </p>
                                {hasActiveFilters && (
                                    <Button
                                        variant="outline"
                                        onClick={handleClearFilters}
                                        className="gap-2"
                                    >
                                        Clear Filters
                                    </Button>
                                )}
                            </>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    );
};
