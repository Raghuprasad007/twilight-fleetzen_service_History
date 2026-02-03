import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronRight, MapPin, Gauge, Package } from 'lucide-react';
import { ServiceEvent } from '@/types/serviceHistory';
import { format } from 'date-fns';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

interface ServiceEventCardProps {
    event: ServiceEvent;
    allEvents?: ServiceEvent[];  // All service events for this vehicle (sorted by date)
    defaultExpanded?: boolean;
}

/**
 * ServiceEventCard Component
 * 
 * Displays a single service event with:
 * - Color-coded left border based on service type
 * - Job card number and date header
 * - Dealer location, km, hrs, parts count metadata
 * - Expandable parts breakdown table
 * - Smooth expand/collapse animation
 * 
 * Service Type Colors:
 * - Blue (WTY): Warranty service
 * - Green (PAID): Paid service
 * - Orange (FOC): Free of charge service
 */
export const ServiceEventCard: React.FC<ServiceEventCardProps> = ({
    event,
    allEvents = [],
    defaultExpanded = false,
}) => {
    const [isExpanded, setIsExpanded] = useState(defaultExpanded);

    // Function to find when a part was last used (before current event)
    const getPartLastUsedAt = (partId: string): { kms: number; kmsSinceLast: number } | null => {
        if (!allEvents || allEvents.length === 0) return null;

        // Find all events before this one (by date)
        const currentEventDate = new Date(event.job_card_date);
        const previousEvents = allEvents.filter(e => {
            const eventDate = new Date(e.job_card_date);
            return eventDate < currentEventDate;
        }).sort((a, b) => {
            // Sort by date descending (most recent first)
            return new Date(b.job_card_date).getTime() - new Date(a.job_card_date).getTime();
        });

        // Find the most recent event where this part was used
        for (const prevEvent of previousEvents) {
            const partFound = prevEvent.parts.find(p => p.part_id === partId);
            if (partFound) {
                const kmsSinceLast = event.kms - prevEvent.kms;
                return {
                    kms: prevEvent.kms,
                    kmsSinceLast: kmsSinceLast
                };
            }
        }

        return null; // Part never used before
    };

    // Format kilometers in compact notation (e.g., 14,108 km -> 14.10k km)
    const formatCompactKm = (km: number): string => {
        if (km >= 1000) {
            return `${(km / 1000).toFixed(2)}k`;
        }
        return km.toString();
    };

    // Determine service type based on parts
    const serviceType = event.parts.some(p => p.bill_to === 'WTY')
        ? 'WTY'
        : event.parts.some(p => p.bill_to === 'PAID')
            ? 'PAID'
            : 'FOC';

    // Get border color based on service type
    const getBorderColor = () => {
        switch (serviceType) {
            case 'WTY':
                return 'border-l-blue-500';
            case 'PAID':
                return 'border-l-green-500';
            case 'FOC':
                return 'border-l-orange-500';
            default:
                return 'border-l-gray-400';
        }
    };

    // Get badge variant for bill_to type
    const getBadgeVariant = (billTo: string) => {
        switch (billTo) {
            case 'WTY':
                return 'default'; // Blue
            case 'PAID':
                return 'secondary'; // Green
            case 'FOC':
                return 'outline'; // Orange
            default:
                return 'outline';
        }
    };

    // Get badge color classes
    const getBadgeColor = (billTo: string) => {
        switch (billTo) {
            case 'WTY':
                return 'bg-blue-100 text-blue-700 border-blue-300';
            case 'PAID':
                return 'bg-green-100 text-green-700 border-green-300';
            case 'FOC':
                return 'bg-orange-100 text-orange-700 border-orange-300';
            default:
                return '';
        }
    };

    return (
        <Card
            className="border-l-4 border-l-blue-500 hover:shadow-md transition-all duration-300"
        >
            <CardContent className="p-4 sm:p-5">
                {/* Header: Date & KMS on left, Job Card & Dealer on right */}
                <div className="flex items-start justify-between gap-4 mb-4">
                    {/* Left: Date and Kilometers */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
                        <h3 className="text-base sm:text-lg font-semibold text-foreground whitespace-nowrap">
                            {format(new Date(event.job_card_date), 'MMM dd, yyyy')}
                        </h3>
                        <span className="text-base sm:text-lg font-semibold text-foreground hidden sm:inline">•</span>
                        <h3 className="text-base sm:text-lg font-bold text-foreground">
                            {event.kms.toLocaleString()} km
                        </h3>
                    </div>

                    {/* Right: Job Card Number and Dealer Location */}
                    <div className="flex flex-col items-end gap-1">
                        <div className="text-xs sm:text-sm text-muted-foreground">
                            {event.job_card_no}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate max-w-[200px]">
                                {event.dealer_name}, {event.dealer_city}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Parts Count - Clickable to expand */}
                <div className="mb-4">
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="flex items-center justify-start gap-2 text-sm hover:opacity-80 transition-opacity cursor-pointer bg-transparent border-0 p-0 text-left"
                        aria-expanded={isExpanded}
                        aria-controls={`parts-table-${event.id}`}
                        aria-label={isExpanded ? `Hide parts details for ${event.job_card_no}` : `Show parts details for ${event.job_card_no}`}
                    >
                        <Package className="w-4 h-4 text-blue-600 flex-shrink-0" />
                        <span className="text-blue-600 font-medium">
                            {event.parts.length} part{event.parts.length !== 1 ? 's' : ''} used
                        </span>
                        <ChevronRight
                            className={`w-4 h-4 text-blue-600 transition-transform duration-300 ${isExpanded ? 'rotate-90' : 'rotate-0'}`}
                            aria-hidden="true"
                        />
                    </button>
                </div>

                {/* Expandable Parts Table */}
                {isExpanded && (
                    <div
                        id={`parts-table-${event.id}`}
                        className="mt-4 animate-in slide-in-from-top-2 duration-300"
                        role="region"
                        aria-label={`Parts breakdown for service ${event.job_card_no}`}
                    >
                        <div className="rounded-lg border bg-card">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="font-semibold">Part No.</TableHead>
                                        <TableHead className="font-semibold">Description</TableHead>
                                        <TableHead className="font-semibold text-center">Qty</TableHead>
                                        <TableHead className="font-semibold">Bill To</TableHead>
                                        <TableHead className="font-semibold">
                                            Last Used At
                                        </TableHead>
                                        <TableHead className="font-semibold">
                                            Claim No.
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {event.parts.map((part) => (
                                        <TableRow key={part.id}>
                                            <TableCell className="font-medium">{part.part_id}</TableCell>
                                            <TableCell>{part.part_description}</TableCell>
                                            <TableCell className="text-center">{part.quantity}</TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={getBadgeVariant(part.bill_to)}
                                                    className={getBadgeColor(part.bill_to)}
                                                    aria-label={`Billing type: ${part.bill_to === 'WTY' ? 'Warranty' : part.bill_to === 'PAID' ? 'Paid' : 'Free of Charge'}`}
                                                >
                                                    {part.bill_to}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {(() => {
                                                    const lastUsed = getPartLastUsedAt(part.part_id);
                                                    if (!lastUsed) {
                                                        return <span className="text-sm italic">First use</span>;
                                                    }
                                                    return (
                                                        <div className="text-sm">
                                                            <div className="font-medium text-foreground">
                                                                {lastUsed.kmsSinceLast.toLocaleString()} km used
                                                            </div>
                                                            <div className="text-xs text-muted-foreground">
                                                                @ {lastUsed.kms.toLocaleString()} km
                                                            </div>
                                                        </div>
                                                    );
                                                })()}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {part.claim_number || '-'}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};
