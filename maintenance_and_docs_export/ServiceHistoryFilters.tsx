import React from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Gauge, X } from 'lucide-react';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { DateRange } from 'react-day-picker';

interface ServiceHistoryFiltersProps {
    dateRange?: DateRange | undefined;
    onDateRangeChange?: (range: DateRange | undefined) => void;
    searchQuery?: string;
    onSearchChange?: (query: string) => void;
    kmsRange?: { min: number | null; max: number | null };
    onKmsRangeChange?: (range: { min: number | null; max: number | null }) => void;
    onClearFilters?: () => void;
}

/**
 * ServiceHistoryFilters Component
 * 
 * Provides filtering controls for the service history:
 * 1. KMS Range - Filter by odometer reading range
 * 2. Date Range - Filter services by date range (separate from/to dates)
 * 3. Search Input (optional) - Search by job card number or dealer
 * 
 * Layout:
 * - Desktop: Horizontal row
 * - Mobile: Vertical stack
 */
export const ServiceHistoryFilters: React.FC<ServiceHistoryFiltersProps> = ({
    dateRange,
    onDateRangeChange,
    searchQuery,
    onSearchChange,
    kmsRange,
    onKmsRangeChange,
    onClearFilters,
}) => {
    // Check if any filters are active
    const hasActiveFilters = dateRange?.from || dateRange?.to || searchQuery?.trim() || kmsRange?.min !== null || kmsRange?.max !== null;

    return (
        <div className="mb-6">
            {/* Mobile: 2 rows, Desktop: 1 row */}
            <div className="flex flex-col sm:flex-row gap-4 items-end">
                {/* KMS Range: Start and End together */}
                {onKmsRangeChange && (
                    <div className="w-full sm:flex-[2]">
                        <div className="flex gap-3 items-center">
                            <div className="flex-1">
                                <Input
                                    type="number"
                                    placeholder="Start kms"
                                    value={kmsRange?.min || ''}
                                    onChange={(e) => {
                                        const value = e.target.value ? parseInt(e.target.value) : null;
                                        onKmsRangeChange({ min: value, max: kmsRange?.max || null });
                                    }}
                                    className="w-full"
                                    min={0}
                                />
                            </div>
                            <span className="text-muted-foreground text-sm">to</span>
                            <div className="flex-1">
                                <Input
                                    type="number"
                                    placeholder="End kms"
                                    value={kmsRange?.max || ''}
                                    onChange={(e) => {
                                        const value = e.target.value ? parseInt(e.target.value) : null;
                                        onKmsRangeChange({ min: kmsRange?.min || null, max: value });
                                    }}
                                    className="w-full"
                                    min={kmsRange?.min || 0}
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Container for Search and Date - stays together on mobile */}
                <div className="w-full sm:contents flex gap-4">
                    {/* Search Input */}
                    {onSearchChange && (
                        <div className="flex-1">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <Input
                                    type="text"
                                    placeholder="Search job card or dealer..."
                                    value={searchQuery || ''}
                                    onChange={(e) => onSearchChange(e.target.value)}
                                    className="pl-10"
                                />
                            </div>
                        </div>
                    )}

                    {/* Date Range */}
                    {onDateRangeChange && (
                        <div className="flex-1">
                            <DatePickerWithRange
                                date={dateRange}
                                setDate={onDateRangeChange}
                                placeholderText="Filter by service date"
                            />
                        </div>
                    )}
                </div>

                {/* Clear Filters Button */}
                {onClearFilters && hasActiveFilters && (
                    <div className="hidden sm:block">
                        <Button
                            variant="outline"
                            onClick={onClearFilters}
                            className="whitespace-nowrap px-4"
                            title="Clear all filters"
                        >
                            Clear
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
};
