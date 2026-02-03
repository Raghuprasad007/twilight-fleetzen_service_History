import React, { useMemo, useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { FileText, Calendar, Package, ShieldCheck } from 'lucide-react';
import { ServiceEvent, VehicleHealthScore } from '@/types/serviceHistory';
import { format } from 'date-fns';
import VehicleHealthScoreComponent from './VehicleHealthScore';

interface ServiceKPICardsProps {
    events: ServiceEvent[];
    vehicleNumber?: string;
}

/**
 * ServiceKPICards Component
 * 
 * Displays 5 key performance indicator cards showing service history summary:
 * 1. Total Services - Count of all service events
 * 2. Last Service - Date of most recent service
 * 3. Total Parts Used - Sum of all parts across all services
 * 4. Warranty Services - Count of services containing warranty parts
 * 5. Vehicle Health - Health score based on service data
 * 
 * Layout:
 * - Desktop (≥1024px): 5 columns
 * - Tablet (768-1023px): 2 columns
 * - Mobile (<768px): 1 column
 */
export const ServiceKPICards: React.FC<ServiceKPICardsProps> = ({ events, vehicleNumber }) => {
    const [healthScore, setHealthScore] = useState<VehicleHealthScore>({
        overall: 0,
        breakdown: {
            maintenanceCompliance: 0,
            serviceDelays: 0,
            openIssues: 0,
            warrantyStatus: 0
        }
    });

    // Calculate health score from real service data
    useEffect(() => {
        if (!vehicleNumber || events.length === 0) {
            setHealthScore({
                overall: 0,
                breakdown: {
                    maintenanceCompliance: 0,
                    serviceDelays: 0,
                    openIssues: 0,
                    warrantyStatus: 0
                }
            });
            return;
        }

        // Simple health calculation based on service data
        const warrantyCount = events.filter(e => e.parts.some(p => p.bill_to === 'WTY')).length;
        const serviceCount = events.length;

        // Basic health metrics
        const maintenance = Math.min(100, (serviceCount / 3) * 100); // Better if more services
        const warranty = Math.max(0, 100 - (warrantyCount / Math.max(serviceCount, 1)) * 100); // Fewer warranty claims = better
        const overall = Math.round((maintenance + warranty) / 2);

        setHealthScore({
            overall,
            breakdown: {
                maintenanceCompliance: maintenance,
                serviceDelays: 100, // Default to good
                openIssues: warranty,
                warrantyStatus: warranty
            }
        });
    }, [events, vehicleNumber]);

    // Calculate KPIs from service events
    const kpis = useMemo(() => {
        // Total number of service events
        const totalServices = events.length;

        // Find most recent service date
        const lastServiceDate = events.length > 0
            ? events.reduce((latest, event) => {
                const eventDate = new Date(event.job_card_date);
                return eventDate > latest ? eventDate : latest;
            }, new Date(events[0].job_card_date))
            : null;

        // Sum all parts used across all services
        const totalPartsUsed = events.reduce((sum, event) => {
            return sum + event.parts.reduce((partSum, part) => partSum + part.quantity, 0);
        }, 0);

        // Count services that have at least one warranty part
        const warrantyServices = events.filter(event =>
            event.parts.some(part => part.bill_to === 'WTY')
        ).length;

        return {
            totalServices,
            lastServiceDate,
            totalPartsUsed,
            warrantyServices,
        };
    }, [events]);

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 mb-6">
            {/* Total Services Card */}
            <Card className="border-l-4 border-l-blue-500 hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                                Total Services
                            </p>
                            <p className="text-3xl font-bold text-foreground mt-2">
                                {kpis.totalServices}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                All time
                            </p>
                        </div>
                        <div className="bg-blue-100 dark:bg-blue-900/20 p-3 rounded-lg">
                            <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Last Service Card */}
            <Card className="border-l-4 border-l-green-500 hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                                Last Service
                            </p>
                            <p className="text-3xl font-bold text-foreground mt-2">
                                {kpis.lastServiceDate
                                    ? format(kpis.lastServiceDate, 'MMM dd')
                                    : '-'}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                {kpis.lastServiceDate
                                    ? format(kpis.lastServiceDate, 'yyyy')
                                    : 'No services'}
                            </p>
                        </div>
                        <div className="bg-green-100 dark:bg-green-900/20 p-3 rounded-lg">
                            <Calendar className="w-6 h-6 text-green-600 dark:text-green-400" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Total Parts Used Card */}
            <Card className="border-l-4 border-l-orange-500 hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                                Total Parts Used
                            </p>
                            <p className="text-3xl font-bold text-foreground mt-2">
                                {kpis.totalPartsUsed}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                Across all services
                            </p>
                        </div>
                        <div className="bg-orange-100 dark:bg-orange-900/20 p-3 rounded-lg">
                            <Package className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Warranty Services Card */}
            <Card className="border-l-4 border-l-purple-500 hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                                Warranty Services
                            </p>
                            <p className="text-3xl font-bold text-foreground mt-2">
                                {kpis.warrantyServices}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                With WTY parts
                            </p>
                        </div>
                        <div className="bg-purple-100 dark:bg-purple-900/20 p-3 rounded-lg">
                            <ShieldCheck className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Vehicle Health Score Card */}
            <Card className="border-l-4 border-l-emerald-500 hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                    <div className="flex flex-col items-center justify-center">
                        <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
                            Vehicle Health
                        </p>
                        <VehicleHealthScoreComponent score={healthScore} size="sm" />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};
