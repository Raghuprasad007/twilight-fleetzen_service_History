import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';

/**
 * ServiceHistoryLoading Component
 * 
 * Displays skeleton loaders while service history data is loading.
 * Shows:
 * - 4 KPI card skeletons
 * - Filter control skeletons
 * - 3 service event card skeletons
 * 
 * Provides visual feedback to users during data fetching.
 */
export const ServiceHistoryLoading: React.FC = () => {
    return (
        <div className="space-y-6">
            {/* KPI Cards Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {[1, 2, 3, 4].map((i) => (
                    <Card key={i} className="border-l-4 border-l-gray-300">
                        <CardContent className="pt-6">
                            <div className="flex items-start justify-between">
                                <div className="flex-1 space-y-3">
                                    <Skeleton className="h-3 w-24" />
                                    <Skeleton className="h-8 w-16" />
                                    <Skeleton className="h-2 w-20" />
                                </div>
                                <Skeleton className="h-12 w-12 rounded-lg" />
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Filters Skeleton */}
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1">
                        <Skeleton className="h-4 w-20 mb-2" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                    <div className="w-full sm:w-64">
                        <Skeleton className="h-4 w-24 mb-2" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                </div>
                <div>
                    <Skeleton className="h-4 w-16 mb-2" />
                    <Skeleton className="h-10 w-full" />
                </div>
            </div>

            {/* Service Event Cards Skeleton */}
            <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                    <Card key={i} className="border-l-4 border-l-gray-300">
                        <CardContent className="p-5 space-y-4">
                            {/* Header */}
                            <div className="flex items-start justify-between">
                                <Skeleton className="h-6 w-32" />
                                <Skeleton className="h-4 w-24" />
                            </div>

                            {/* Metadata Row */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                {[1, 2, 3, 4].map((j) => (
                                    <Skeleton key={j} className="h-4 w-full" />
                                ))}
                            </div>

                            {/* Expand Button */}
                            <Skeleton className="h-9 w-full" />
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
};
