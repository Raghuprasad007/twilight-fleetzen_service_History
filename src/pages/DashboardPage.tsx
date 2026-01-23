import React, { useEffect, useState } from 'react';
import PageLayout from '../components/layout/PageLayout';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/card';
import {
    AlertTriangle,
    Shield,
    ShieldCheck,
    Star,
    Gauge,
    ClipboardCheck,
    Truck,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    Calendar,
    Eye,
    IndianRupee,
    ArrowUpRight
} from 'lucide-react';
import { supabase } from '../integrations/supabase/client';
import { subDays, format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Label } from 'recharts';
import * as ReactGridLayout from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from "../components/ui/sheet";
import { Badge } from '../components/ui/badge';
import { ScrollArea } from "../components/ui/scroll-area";
import { Button } from '../components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { fetchFuelSavingsForMonth } from '../utils/fuelSavingsUtils';

// @ts-ignore
const Responsive = ReactGridLayout.Responsive || ReactGridLayout.default?.Responsive || ReactGridLayout.default;

function useWidth() {
    const [width, setWidth] = useState(1200);
    const containerRef = React.useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver((entries) => {
            for (let entry of entries) {
                setWidth(entry.contentRect.width);
            }
        });
        resizeObserver.observe(containerRef.current);
        return () => resizeObserver.disconnect();
    }, []);

    return { width, containerRef };
}

// Default Layouts
// Default Layouts
const defaultLayout = [
    { i: 'Issues', x: 0, y: 0, w: 1, h: 1 },
    { i: 'Compliance', x: 1, y: 0, w: 1, h: 1 },
    { i: 'Redbus Rating', x: 2, y: 0, w: 1, h: 1 },
    { i: 'Mileage', x: 3, y: 0, w: 1, h: 1 },
    { i: 'Fuel Savings', x: 0, y: 1, w: 1, h: 2 },
    { i: 'Inspections', x: 1, y: 1, w: 1, h: 2 },
    { i: 'Inspections', x: 1, y: 1, w: 1, h: 2 },
    { i: 'Vehicles', x: 2, y: 1, w: 1, h: 1 }
];

export default function DashboardPage() {
    const navigate = useNavigate();
    const { width, containerRef } = useWidth();
    // Removed invalid useContainerWidth hook call
    const [savingsHistory, setSavingsHistory] = useState<{ name: string; savings: number; }[]>([]);
    const [redbusStats, setRedbusStats] = useState<{ distribution: { name: string; value: number; color: string }[]; average: number; total: number }>({ distribution: [], average: 0, total: 0 });

    const [layouts, setLayouts] = useState(() => {
        const saved = localStorage.getItem('dashboard_layout');
        try {
            return saved ? JSON.parse(saved) : { lg: defaultLayout };
        } catch (e) {
            console.error("Failed to parse dashboard_layout", e);
            return { lg: defaultLayout };
        }
    });

    const onLayoutChange = (layout: any, allLayouts: any) => {
        setLayouts(allLayouts);
        localStorage.setItem('dashboard_layout', JSON.stringify(allLayouts));
    };

    const [counts, setCounts] = useState<{
        issues: number;
        compliance: number;
        complianceExpired?: number;
        complianceExpiring?: number;
        rating: number;
        vehicles: number;
        vehiclesActive: number;
        vehiclesInactive: number;
        mileage: number;
        inspections: number | null;
        savings: number | null;
        savingsUntilDate?: string | null;
    }>({
        issues: 0,
        compliance: 0,
        rating: 0,
        vehicles: 0,
        vehiclesActive: 0,
        vehiclesInactive: 0,
        mileage: 0,
        inspections: null,
        savings: null,
    });
    const [inspectionStats, setInspectionStats] = useState<{
        date: string;
        morning: { completed: number; skipped: number };
        evening: { completed: number; skipped: number };
    }[]>([]);
    const [currentInspectionIndex, setCurrentInspectionIndex] = useState(0);
    const [loading, setLoading] = useState(true);

    // Sheet State
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [selectedModule, setSelectedModule] = useState<string | null>(null);
    const [detailData, setDetailData] = useState<any[]>([]);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [selectedIssueVehicle, setSelectedIssueVehicle] = useState<string | null>(null);
    const [subFilter, setSubFilter] = useState<string | null>(null);
    const [expandedSkipped, setExpandedSkipped] = useState<string | null>(null);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    async function fetchDashboardData() {
        setLoading(true);
        try {
            const today = new Date();
            const date30DaysAgo = format(subDays(today, 30), 'yyyy-MM-dd');
            const date7DaysAgo = format(subDays(today, 7), 'yyyy-MM-dd');

            // 1. Issues: Count NOT 'Closed'
            const issuesQuery = supabase
                .from('issues')
                .select('*', { count: 'exact', head: true })
                .neq('status', 'Closed');

            // 2. Compliance: Expiry < 30 days && Renewable (Superseded Logic)
            // Fetch ALL renewable documents first, then filter client-side for superseded
            const complianceQuery = supabase
                .from('vehicle_documents')
                .select('id, vehicle_number, document_type, expiry_date, issue_date, document_types!inner(is_renewable)')
                .eq('document_types.is_renewable', true);

            // 3. Vehicles: Get All Statuses
            const vehiclesQuery = supabase
                .from('vehicles')
                .select('status');

            // DIAGNOSTIC: Check if there are ANY ratings for Inactive services in this period
            const diagnosticQuery = supabase
                .from('redbus_ratings')
                .select('service_id, services!inner(status)')
                .eq('services.status', 'Inactive')
                .gte('rating_date', `${date7DaysAgo} 00:00:00`);

            // 4. Redbus Ratings: Query ALL services (status independent) and their latest rating (No Time Limit)
            const redbusQuery = supabase
                .from('services')
                .select('service_id, service_name, redbus_ratings(rating, rating_date)')
                .order('service_id');

            // 5. Mileage: Trips < 3.7 (Last 7 Days)
            const tripsQuery = supabase
                .from('trips')
                .select('vehicle_number, calculated_mileage')
                .gte('departure_datetime', `${date7DaysAgo} 00:00:00`)
                .not('calculated_mileage', 'is', null)
                .lt('calculated_mileage', 3.7);

            // ... (other queries) ...




            const [issuesRes, complianceRes, vehiclesRes, redbusRes, tripsRes, diagnosticRes] = await Promise.all([
                issuesQuery,
                complianceQuery, // Intentionally getting data here, not count
                vehiclesQuery,
                redbusQuery,
                tripsQuery,
                diagnosticQuery
            ]);

            console.log('DEBUG: RedBus Service Data:', redbusRes.data);
            console.log('DEBUG: RedBus Error:', redbusRes.error);

            // Process Vehicles
            let activeVehicles = 0;
            let inactiveVehicles = 0;
            (vehiclesRes.data || []).forEach((v: any) => {
                if (v.status === 'Active') activeVehicles++;
                else inactiveVehicles++;
            });

            // Fuel Savings Calculation (Last 3 Months)
            const monthsToFetch: { date: Date; monthStr: string; label: string; }[] = [];
            for (let i = 2; i >= 0; i--) {
                const d = subMonths(today, i);
                monthsToFetch.push({
                    date: d,
                    monthStr: format(d, 'yyyy-MM'),
                    label: format(d, 'MMM yy')
                });
            }

            const savingsPromises = monthsToFetch.map(m => fetchFuelSavingsForMonth(m.monthStr));
            const savingsResults = await Promise.all(savingsPromises);

            const historyData: { name: string; savings: number; }[] = savingsResults.map((res: any, index: number) => ({
                name: monthsToFetch[index].label,
                savings: Math.round(res.totalSavings),
                // @ts-ignore
                rawDate: monthsToFetch[index].monthStr
            }));

            setSavingsHistory(historyData);
            const totalSavings = historyData[historyData.length - 1].savings; // Current Month Savings

            // Process Inspections Data (Morning/Evening Logic via Form Names)
            // Fetch submissions for last 7 days (expanded range to catch late submissions for recent trips)
            const { data: recentSubmissions } = await supabase
                .from('inspection_submissions')
                .select('status, completed_at, trip_id, inspection_forms!inner(name), trips(departure_datetime)')
                .gte('completed_at', date7DaysAgo);

            const stats: any[] = [];
            for (let i = 0; i < 3; i++) {
                const date = subDays(today, i);
                const dateStr = format(date, 'yyyy-MM-dd');

                let morningCompleted = 0; let morningSkipped = 0;
                let eveningCompleted = 0; let eveningSkipped = 0;

                (recentSubmissions || []).forEach((sub: any) => {
                    // Determine relevant date: Trip Date (if available) else Completed At
                    const tripDate = sub.trips?.departure_datetime ? sub.trips.departure_datetime.split('T')[0] : null;
                    const subDate = sub.completed_at ? sub.completed_at.split('T')[0] : null;

                    const relevantDate = tripDate || subDate;

                    if (relevantDate !== dateStr) return;

                    const formName = sub.inspection_forms?.name?.toLowerCase() || '';

                    // Logic: Post Trip -> Morning, Pre Trip -> Evening
                    if (formName.includes('post trip') || formName.includes('trip end')) {
                        // Morning/End
                        if (sub.status === 'Completed') morningCompleted++;
                        if (sub.status === 'Skipped') morningSkipped++;
                    } else if (formName.includes('pre trip') || formName.includes('trip start')) {
                        // Evening/Start
                        if (sub.status === 'Completed') eveningCompleted++;
                        if (sub.status === 'Skipped') eveningSkipped++;
                    } else {
                        // Fallback
                        if (sub.status === 'Completed') morningCompleted++;
                        if (sub.status === 'Skipped') morningSkipped++;
                    }
                });

                stats.push({
                    date: dateStr,
                    morning: { completed: morningCompleted, skipped: morningSkipped },
                    evening: { completed: eveningCompleted, skipped: eveningSkipped }
                });
            }
            setInspectionStats(stats);

            // Process Compliance Data (Supersession Logic)
            const docGroups = new Map<string, any>();
            (complianceRes.data || []).forEach((doc: any) => {
                const key = `${doc.vehicle_number}-${doc.document_type}`;
                const existing = docGroups.get(key);
                // Keep the document with the LATEST expiry_date (or issue_date if expiry is null, but for renewable, expiry matters)
                // Actually renewable docs should have expiry.
                // Logic: If existing is undefined, set it.
                // Else, if current doc is NEWER (later expiry), replace existing.
                if (!existing) {
                    docGroups.set(key, doc);
                } else {
                    const existingDate = new Date(existing.expiry_date || 0);
                    const currentDate = new Date(doc.expiry_date || 0);
                    if (currentDate > existingDate) {
                        docGroups.set(key, doc);
                    }
                }
            });

            // Count expiring < 30 days among LATEST documents
            let expiredCount = 0;
            let expiringSoonCount = 0;
            const todayDate = new Date();
            const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

            docGroups.forEach((doc) => {
                const expiry = new Date(doc.expiry_date);
                const diffTime = expiry.getTime() - todayDate.getTime();
                // Expired (diff < 0) OR Expiring Soon (diff < 30 days)
                if (diffTime < 0) {
                    expiredCount++;
                } else if (diffTime < thirtyDaysMs) {
                    expiringSoonCount++;
                }
            });


            // Process Redbus Data: Iterate Active Services and pick Latest Rating
            let poorCount = 0;
            let goodCount = 0;
            let totalRedbusServices = 0;

            (redbusRes.data || []).forEach((s: any) => {
                const ratings = s.redbus_ratings || [];
                // Sort by date desc in JS to be safe, though DB could do it if configured. 
                // Default Supabase join doesn't sort the joined table unless specified.
                // Let's sort manually to be 100% sure we get LATEST.
                ratings.sort((a: any, b: any) => new Date(b.rating_date).getTime() - new Date(a.rating_date).getTime());

                const latestRating = ratings[0];

                if (latestRating) {
                    const val = Number(latestRating.rating);
                    if (val < 4) poorCount++;
                    else if (val > 4.5) goodCount++;
                    totalRedbusServices++;
                }
            });

            const lowRatedCount = poorCount;

            setRedbusStats({
                average: 0, // Not used anymore
                total: totalRedbusServices,
                distribution: [
                    { name: 'Poor', value: poorCount, color: '#ef4444' }, // Red
                    { name: 'Good', value: goodCount, color: '#22c55e' } // Green
                ]
            });

            // Process Mileage Data
            const lowMileageCount = tripsRes.data ? tripsRes.data.length : 0;

            // Fetch Latest Trip Date for "until xyz date"
            const { data: latestTrip } = await supabase
                .from('trips')
                .select('departure_datetime')
                .lte('departure_datetime', `${format(todayDate, 'yyyy-MM-dd')} 23:59:59`) // Ensure it's not future
                .order('departure_datetime', { ascending: false })
                .limit(1)
                .maybeSingle();

            setCounts({
                issues: issuesRes.count || 0,
                compliance: expiredCount + expiringSoonCount,
                complianceExpired: expiredCount,
                complianceExpiring: expiringSoonCount,
                rating: lowRatedCount,
                vehicles: inactiveVehicles,
                vehiclesActive: activeVehicles,
                vehiclesInactive: inactiveVehicles,
                mileage: lowMileageCount,
                inspections: null,
                savings: Math.round(totalSavings),
                savingsUntilDate: latestTrip?.departure_datetime ? format(new Date(latestTrip.departure_datetime), 'dd MMM yyyy') : null
            });

        } catch (error) {
            console.error("Error fetching dashboard data", error);
        } finally {
            setLoading(false);
        }
    }

    const handleCardClick = async (moduleName: string) => {
        if (moduleName === 'Fuel Savings') {
            window.open('/performance/mg-fuel-savings', '_blank');
            return;
        }

        setSelectedModule(moduleName);
        setIsSheetOpen(true);
        setDetailData([]);
        setLoadingDetails(true);

        try {
            const today = new Date();

            if (moduleName === 'Issues') {
                setSelectedIssueVehicle(null); // Reset drill-down state
                const { data } = await supabase
                    .from('issues')
                    .select('id, issue_number, summary, status, vehicle_number, reported_at')
                    .neq('status', 'Closed')
                    .order('reported_at', { ascending: false });
                setDetailData(data || []);
            }
            else if (moduleName === 'Compliance') {
                // Fetch ALL renewable documents to handle supersession logic
                const { data } = await supabase
                    .from('vehicle_documents')
                    .select('*, vehicles(vehicle_number), document_types!inner(is_renewable)')
                    .eq('document_types.is_renewable', true);

                // Process in JS
                const docGroups = new Map<string, any>();
                (data || []).forEach((doc: any) => {
                    const key = `${doc.vehicle_number || doc.vehicle_id}-${doc.document_type}`; // Use vehicle_number primarily
                    const existing = docGroups.get(key);

                    // Helper to safe parse date
                    const getExpiryTime = (d: any) => d.expiry_date ? new Date(d.expiry_date).getTime() : 0;

                    if (!existing) {
                        docGroups.set(key, doc);
                    } else {
                        if (getExpiryTime(doc) > getExpiryTime(existing)) {
                            docGroups.set(key, doc);
                        }
                    }
                });

                // Filter for display: Only Expired or Expiring Soon (< 30 days)
                const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
                const nowMs = new Date().getTime();

                const filteredDocs: any[] = [];
                docGroups.forEach((doc) => {
                    const expiry = doc.expiry_date ? new Date(doc.expiry_date).getTime() : 0;
                    const diff = expiry - nowMs;
                    // Only include if expiring within 30 days (or already expired)
                    if (diff < thirtyDaysMs) {
                        filteredDocs.push(doc);
                    }
                });

                // Sort by expiry date (ascending)
                filteredDocs.sort((a, b) => {
                    const dateA = a.expiry_date ? new Date(a.expiry_date).getTime() : 0;
                    const dateB = b.expiry_date ? new Date(b.expiry_date).getTime() : 0;
                    return dateA - dateB;
                });

                setDetailData(filteredDocs);
            }
            else if (moduleName === 'Vehicles') {
                const { data } = await supabase
                    .from('vehicles')
                    .select('*')
                    .order('vehicle_number');
                setDetailData(data || []);
            }
            else if (moduleName === 'Redbus Rating') {
                const { data } = await supabase
                    .from('services')
                    .select('service_id, service_name, redbus_ratings(rating, rating_date)')
                    .order('service_id');

                console.log('DEBUG: RedBus Detail Service Data:', data);

                // Transform to flat format: One row per service with LATEST rating
                const processedData: any[] = [];
                (data || []).forEach((s: any) => {
                    const ratings = s.redbus_ratings || [];
                    ratings.sort((a: any, b: any) => new Date(b.rating_date).getTime() - new Date(a.rating_date).getTime());
                    const latest = ratings[0];

                    processedData.push({
                        service_id: s.service_id,
                        services: { service_name: s.service_name }, // Keep structure compatible with renderFlatList
                        rating: latest ? latest.rating : null,
                        rating_date: latest ? latest.rating_date : null
                    });
                });

                // Sort: Rated first, then Unrated. Within Rated, by ID or Rating? Let's just keep ID order or push unrated to bottom.
                // Let's sort by ID for consistency.
                processedData.sort((a, b) => a.service_id.localeCompare(b.service_id));

                setDetailData(processedData);
            }
            else if (moduleName === 'Mileage') {
                const date7DaysAgo = format(subDays(today, 7), 'yyyy-MM-dd');
                const { data } = await supabase
                    .from('trips')
                    .select('vehicle_number, calculated_mileage, departure_datetime')
                    .gte('departure_datetime', `${date7DaysAgo} 00:00:00`)
                    .not('calculated_mileage', 'is', null)
                    .lt('calculated_mileage', 3.7)
                    .order('departure_datetime', { ascending: false });

                // Calculate counts per vehicle for display
                const tripData = data || [];
                const vehicleCounts = new Map<string, number>();
                tripData.forEach((t: any) => {
                    const v = t.vehicle_number;
                    vehicleCounts.set(v, (vehicleCounts.get(v) || 0) + 1);
                });

                const enrichedData = tripData.map((t: any) => ({
                    ...t,
                    low_mileage_count: vehicleCounts.get(t.vehicle_number) || 0
                }));

                setDetailData(enrichedData);
            } else if (moduleName === 'Inspections') {
                // Fetch full history of submissions
                // Expanded range as we might look back at older trips processed recently? 
                // Alternatively, fetch by completed_at but group by trip date.
                const date20DaysAgo = format(subDays(today, 20), 'yyyy-MM-dd');
                const { data: historySubmissions } = await supabase
                    .from('inspection_submissions')
                    .select('status, completed_at, vehicle_number, trip_id, inspection_forms!inner(name), trips(departure_datetime)')
                    .gte('completed_at', date20DaysAgo);

                const historyStats: any[] = [];
                for (let i = 0; i < 14; i++) {
                    const date = subDays(today, i);
                    const dateStr = format(date, 'yyyy-MM-dd');

                    let mC = 0, mS = 0, eC = 0, eS = 0;
                    const mSkippedList: any[] = [];
                    const eSkippedList: any[] = [];

                    (historySubmissions || []).forEach((sub: any) => {
                        const tripDate = sub.trips?.departure_datetime ? sub.trips.departure_datetime.split('T')[0] : null;
                        const subDate = sub.completed_at ? sub.completed_at.split('T')[0] : null;
                        const relevantDate = tripDate || subDate;

                        if (relevantDate !== dateStr) return;

                        const formName = sub.inspection_forms?.name?.toLowerCase() || '';

                        if (formName.includes('post trip') || formName.includes('trip end')) {
                            // Morning / End
                            if (sub.status === 'Completed') mC++;
                            if (sub.status === 'Skipped') {
                                mS++;
                                mSkippedList.push(sub);
                            }
                        } else if (formName.includes('pre trip') || formName.includes('trip start')) {
                            // Evening / Start
                            if (sub.status === 'Completed') eC++;
                            if (sub.status === 'Skipped') {
                                eS++;
                                eSkippedList.push(sub);
                            }
                        } else {
                            // Fallback
                            if (sub.status === 'Completed') mC++;
                            if (sub.status === 'Skipped') {
                                mS++;
                                mSkippedList.push(sub);
                            }
                        }
                    });

                    historyStats.push({
                        date: dateStr,
                        morning: { completed: mC, skipped: mS, skippedList: mSkippedList },
                        evening: { completed: eC, skipped: eS, skippedList: eSkippedList }
                    });
                }
                setDetailData(historyStats);
            } else if (moduleName === 'Fuel Savings') {
                // Reuse the data already calculated for the chart or fetch if needed.
                // Ideally we show the same monthly breakdown.
                setDetailData(savingsHistory);
            } else {
                setDetailData([]); // For modules without detail fetching implemented yet
            }

        } catch (error) {
            console.error("Error fetching details", error);
        } finally {
            setLoadingDetails(false);
        }
    };

    const renderDetailContent = () => {
        if (loadingDetails) {
            return <div className="p-4 text-center">Loading details...</div>;
        }

        if (!detailData || detailData.length === 0) {
            return <div className="p-4 text-center text-muted-foreground">No records found.</div>;
        }

        switch (selectedModule) {
            case 'Issues':
                // Group by Vehicle
                // Note: We use selectedIssueVehicle simply to track which Accordion is open
                const vehicleGroups = new Map<string, number>();
                detailData.forEach((item: any) => {
                    const vParams = item.vehicle_number || 'Unknown';
                    vehicleGroups.set(vParams, (vehicleGroups.get(vParams) || 0) + 1);
                });

                const groupedVehicles = Array.from(vehicleGroups.entries()).map(([vehicle, count]) => ({ vehicle, count }));

                return (
                    <div className="space-y-4">
                        {groupedVehicles.length === 0 ? (
                            <div className="text-center text-sm text-gray-500">No open issues found.</div>
                        ) : (
                            groupedVehicles.map(({ vehicle, count }) => {
                                const isExpanded = selectedIssueVehicle === vehicle;
                                return (
                                    <div key={vehicle} className="border-b last:border-0 rounded-md transition-colors">
                                        {/* Header Row */}
                                        <div
                                            className="flex justify-between items-center p-3 cursor-pointer hover:bg-gray-50 bg-white"
                                            onClick={() => setSelectedIssueVehicle(isExpanded ? null : vehicle)}
                                        >
                                            <span className="font-bold text-gray-800">{vehicle}</span>

                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-medium text-red-600 hover:underline">
                                                    {count} {count === 1 ? 'Issue' : 'Issues'} Open
                                                </span>
                                                {isExpanded ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                                            </div>
                                        </div>

                                        {/* Expanded Content */}
                                        {isExpanded && (
                                            <div className="bg-gray-50 p-3 space-y-3 border-t">
                                                {detailData
                                                    .filter((item: any) => item.vehicle_number === vehicle)
                                                    .map((item: any) => (
                                                        <div
                                                            key={item.id}
                                                            className="bg-white border rounded p-3 cursor-pointer hover:shadow-sm transition-shadow"
                                                            onClick={() => window.open(`/issues/${item.issue_number}`, '_blank')}
                                                            role="button"
                                                        >
                                                            <div className="flex justify-between items-center mb-1">
                                                                <span className="text-xs font-semibold text-gray-500">
                                                                    {format(new Date(item.reported_at), 'dd MMM yyyy')}
                                                                </span>
                                                                <Badge variant="destructive" className="h-5 px-2 text-[10px] whitespace-nowrap">
                                                                    {item.status}
                                                                </Badge>
                                                            </div>
                                                            <div className="flex flex-col">
                                                                <p className="text-xs font-semibold text-gray-400">#{item.issue_number}</p>
                                                                <p className="text-sm text-gray-800 line-clamp-2 mt-1">{item.summary}</p>
                                                            </div>
                                                        </div>
                                                    ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                );
            case 'Compliance': {
                const today = new Date();
                const expiredDocs: any[] = [];
                const expiringSoonDocs: any[] = [];

                detailData.forEach((item: any) => {
                    const expiryDate = new Date(item.expiry_date);
                    // Use start of day for accurate comparison
                    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
                    const expiryStart = new Date(expiryDate.getFullYear(), expiryDate.getMonth(), expiryDate.getDate());
                    const diffTime = expiryStart.getTime() - todayStart.getTime();

                    // If expiry is BEFORE today -> Expired
                    if (diffTime < 0) {
                        expiredDocs.push({ ...item, isExpired: true, expiryDate });
                    } else {
                        expiringSoonDocs.push({ ...item, isExpired: false, expiryDate });
                    }
                });

                const renderDocItem = (item: any) => {
                    const vehicleNumber = item.vehicles?.vehicle_number;

                    return (
                        <div
                            key={item.id}
                            className="border-b pb-2 last:border-0 mb-2 cursor-pointer hover:bg-gray-50 transition-colors p-2 rounded -mx-2"
                            onClick={() => {
                                if (vehicleNumber) {
                                    window.open(`/vehicles/${vehicleNumber}?tab=documents`, '_blank');
                                }
                            }}
                            role="button"
                        >
                            <div className="flex justify-between items-center mb-1">
                                <span className="font-bold text-gray-800">{vehicleNumber || 'Unknown'}</span>
                                <span className={`text-xs font-semibold ${item.isExpired ? 'text-red-600' : 'text-yellow-600'}`}>
                                    {format(item.expiryDate, 'dd MMM yyyy')}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <p className="text-sm text-gray-600">
                                    {item.document_type ? item.document_type.replace(/_/g, ' ') : 'Document'}
                                </p>
                                <div className="flex items-center gap-2">
                                    {item.file_url && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-6 px-2 text-xs hover:bg-blue-100 hover:text-blue-700"
                                            onClick={(e: React.MouseEvent) => {
                                                e.stopPropagation();
                                                window.open(item.file_url, '_blank');
                                            }}
                                        >
                                            <Eye className="h-3 w-3 mr-1" /> View
                                        </Button>
                                    )}
                                    <Badge variant={item.isExpired ? "destructive" : "secondary"} className={`h-5 px-2 text-[10px] ${!item.isExpired ? "bg-yellow-100 text-yellow-800 hover:bg-yellow-200" : ""}`}>
                                        {item.isExpired ? 'Expired' : 'Expiring Soon'}
                                    </Badge>
                                </div>
                            </div>
                        </div>
                    );
                };

                return (
                    <Tabs defaultValue="expired" className="w-full">
                        <TabsList className="flex w-full justify-start border-b bg-transparent p-0 mb-4 h-auto rounded-none">
                            <TabsTrigger
                                value="expired"
                                className="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2 font-semibold text-muted-foreground shadow-none data-[state=active]:border-red-600 data-[state=active]:text-red-600 data-[state=active]:shadow-none hover:text-gray-700 transition-colors"
                            >
                                Expired ({expiredDocs.length})
                            </TabsTrigger>
                            <TabsTrigger
                                value="expiring_soon"
                                className="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2 font-semibold text-muted-foreground shadow-none data-[state=active]:border-yellow-600 data-[state=active]:text-yellow-600 data-[state=active]:shadow-none hover:text-gray-700 transition-colors"
                            >
                                Expiring Soon ({expiringSoonDocs.length})
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent value="expired" className="space-y-4">
                            {expiredDocs.length > 0 ? expiredDocs.map(renderDocItem) : <div className="text-center text-sm text-gray-500 py-4">No expired documents found.</div>}
                        </TabsContent>
                        <TabsContent value="expiring_soon" className="space-y-4">
                            {expiringSoonDocs.length > 0 ? expiringSoonDocs.map(renderDocItem) : <div className="text-center text-sm text-gray-500 py-4">No documents expiring soon.</div>}
                        </TabsContent>
                    </Tabs>
                );
            }
            case 'Vehicles': {
                const activeVehicles = detailData.filter((v: any) => v.status === 'Active');
                const inactiveVehicles = detailData.filter((v: any) => v.status !== 'Active');

                const renderVehicleItem = (item: any) => (
                    <div
                        key={item.vehicle_number}
                        className="border-b pb-2 last:border-0 cursor-pointer hover:bg-gray-50 transition-colors p-2 rounded -mx-2"
                        onClick={() => window.open(`/vehicles/${item.vehicle_number}`, '_blank')}
                        role="button"
                    >
                        <div className="flex justify-between items-center">
                            <span className="font-bold text-lg">{item.vehicle_number}</span>
                            <Badge variant={item.status === 'Active' ? 'default' : 'secondary'} className={item.status === 'Active' ? 'bg-teal-600 hover:bg-teal-700' : ''}>
                                {item.status}
                            </Badge>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">{item.make_model}</p>
                    </div>
                );

                return (
                    <Tabs defaultValue="inactive" className="w-full">
                        <TabsList className="flex w-full justify-start border-b bg-transparent p-0 mb-4 h-auto rounded-none">
                            <TabsTrigger
                                value="inactive"
                                className="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2 font-semibold text-muted-foreground shadow-none data-[state=active]:border-orange-500 data-[state=active]:text-orange-600 data-[state=active]:shadow-none hover:text-gray-700 transition-colors"
                            >
                                Accident ({inactiveVehicles.length})
                            </TabsTrigger>
                            <TabsTrigger
                                value="active"
                                className="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2 font-semibold text-muted-foreground shadow-none data-[state=active]:border-teal-600 data-[state=active]:text-teal-600 data-[state=active]:shadow-none hover:text-gray-700 transition-colors"
                            >
                                Active ({activeVehicles.length})
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent value="inactive" className="space-y-4">
                            {inactiveVehicles.length > 0 ? inactiveVehicles.map(renderVehicleItem) : <div className="text-center text-sm text-gray-500 py-4">No accident vehicles.</div>}
                        </TabsContent>
                        <TabsContent value="active" className="space-y-4">
                            {activeVehicles.length > 0 ? activeVehicles.map(renderVehicleItem) : <div className="text-center text-sm text-gray-500 py-4">No active vehicles.</div>}
                        </TabsContent>
                    </Tabs>
                );
            }
            case 'Redbus Rating': {
                const lowRated = detailData.filter((item: any) => item.rating && Number(item.rating) < 4);
                const avgRated = detailData.filter((item: any) => item.rating && Number(item.rating) >= 4 && Number(item.rating) <= 4.5);
                const highRated = detailData.filter((item: any) => item.rating && Number(item.rating) > 4.5);
                const unRated = detailData.filter((item: any) => !item.rating);

                const renderFlatList = (items: any[]) => {
                    if (items.length === 0) return <div className="text-center text-sm text-gray-500 py-4">No records found.</div>;

                    return items.map((item) => {
                        let colorClass = 'text-gray-700';
                        if (item.rating) {
                            const val = Number(item.rating);
                            if (val > 4.5) colorClass = 'text-green-700';
                            else if (val < 4) colorClass = 'text-red-700';
                            else colorClass = 'text-yellow-600';
                        }

                        return (
                            <div key={item.service_id} className="border-b last:border-0 rounded mb-2 bg-white p-2">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="font-semibold text-sm text-gray-800">
                                            {item.service_id}
                                        </div>
                                        <div className="text-xs text-gray-500">{item.services?.service_name || 'Service Name Unavailable'}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className={`${colorClass} font-bold text-sm`}>
                                            {item.rating ? `${Number(item.rating).toFixed(1)} ★` : 'No Rating'}
                                        </div>
                                        <div className="text-xs text-gray-400">
                                            {item.rating_date ? format(new Date(item.rating_date), 'dd MMM yyyy') : '-'}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    });
                };

                return (
                    <Tabs defaultValue="low_rated" className="w-full">
                        <TabsList className="flex w-full justify-start border-b bg-transparent p-0 mb-4 h-auto rounded-none overflow-x-auto">
                            <TabsTrigger
                                value="low_rated"
                                className="rounded-none border-b-2 border-transparent bg-transparent px-2 py-2 font-semibold text-muted-foreground shadow-none data-[state=active]:border-red-600 data-[state=active]:text-red-600 data-[state=active]:shadow-none hover:text-gray-700 transition-colors text-xs whitespace-nowrap"
                            >
                                Poor ({lowRated.length})
                            </TabsTrigger>
                            <TabsTrigger
                                value="avg_rated"
                                className="rounded-none border-b-2 border-transparent bg-transparent px-2 py-2 font-semibold text-muted-foreground shadow-none data-[state=active]:border-yellow-500 data-[state=active]:text-yellow-600 data-[state=active]:shadow-none hover:text-gray-700 transition-colors text-xs whitespace-nowrap"
                            >
                                Avg ({avgRated.length})
                            </TabsTrigger>
                            <TabsTrigger
                                value="high_rated"
                                className="rounded-none border-b-2 border-transparent bg-transparent px-2 py-2 font-semibold text-muted-foreground shadow-none data-[state=active]:border-green-600 data-[state=active]:text-green-600 data-[state=active]:shadow-none hover:text-gray-700 transition-colors text-xs whitespace-nowrap"
                            >
                                Good ({highRated.length})
                            </TabsTrigger>
                            <TabsTrigger
                                value="un_rated"
                                className="rounded-none border-b-2 border-transparent bg-transparent px-2 py-2 font-semibold text-muted-foreground shadow-none data-[state=active]:border-gray-400 data-[state=active]:text-gray-600 data-[state=active]:shadow-none hover:text-gray-700 transition-colors text-xs whitespace-nowrap"
                            >
                                Unrated ({unRated.length})
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent value="low_rated" className="space-y-2">
                            {renderFlatList(lowRated)}
                        </TabsContent>
                        <TabsContent value="avg_rated" className="space-y-2">
                            {renderFlatList(avgRated)}
                        </TabsContent>
                        <TabsContent value="high_rated" className="space-y-2">
                            {renderFlatList(highRated)}
                        </TabsContent>
                        <TabsContent value="un_rated" className="space-y-2">
                            {renderFlatList(unRated)}
                        </TabsContent>
                    </Tabs>
                );
            }
            case 'Mileage': {
                // Group by Vehicle
                const groups = new Map<string, any[]>();
                detailData.forEach((item: any) => {
                    const v = item.vehicle_number;
                    if (!groups.has(v)) groups.set(v, []);
                    groups.get(v)?.push(item);
                });

                const groupedVehicles = Array.from(groups.entries()).map(([vehicle, trips]) => ({ vehicle, trips }));

                return (
                    <div className="space-y-2">
                        {groupedVehicles.length === 0 ? (
                            <div className="text-center text-sm text-gray-500 py-4">No low mileage trips found.</div>
                        ) : (
                            groupedVehicles.map(({ vehicle, trips }) => {
                                const isExpanded = expandedSkipped === vehicle; // Reusing generic expansion state
                                return (
                                    <div key={vehicle} className="border-b last:border-0 rounded mb-2">
                                        <div
                                            className="flex justify-between items-center p-2 cursor-pointer hover:bg-gray-50 bg-white"
                                            onClick={() => setExpandedSkipped(isExpanded ? null : vehicle)}
                                        >
                                            <span className="font-bold text-sm">{vehicle} ({trips.length})</span>
                                            {isExpanded ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                                        </div>
                                        {isExpanded && (
                                            <div className="bg-gray-50 p-2 space-y-2 border-t text-xs">
                                                {trips.map((t: any, idx: number) => (
                                                    <div key={idx} className="flex justify-between items-center px-2">
                                                        <span className="text-red-700 font-bold">
                                                            {t.calculated_mileage?.toFixed(2)} km/l
                                                        </span>
                                                        <span className="text-gray-400">
                                                            {format(new Date(t.departure_datetime), 'dd MMM, hh:mm a')}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                );
            }
            case 'Inspections':
                return (
                    <div className="space-y-4">
                        {detailData.map((stat: any) => (
                            <div key={stat.date} className="border-b pb-4 last:border-0">
                                <h3 className="font-medium text-gray-600 mb-2 flex items-center gap-2">
                                    {format(new Date(stat.date), 'EEE, dd MMM yyyy')}
                                </h3>
                                <div className={subFilter ? "grid grid-cols-1 gap-4" : "grid grid-cols-2 gap-4"}>
                                    {(!subFilter || subFilter === 'Morning') && (
                                        <div className="bg-gray-50 p-3 rounded">
                                            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Morning</div>
                                            <div className="flex flex-col gap-2 text-xs">
                                                <div
                                                    className="cursor-pointer hover:bg-gray-200 p-2 rounded transition-colors text-green-700 flex justify-between items-center bg-white border border-gray-100"
                                                    onClick={() => window.open(`/inspections/schedules?tab=completed&date=${stat.date}&shift=morning`, '_blank')}
                                                >
                                                    <span className="whitespace-nowrap">Completed: {stat.morning.completed}</span>
                                                    <ChevronRight className="h-3 w-3" />
                                                </div>
                                                <div className="bg-white border border-gray-100 rounded">
                                                    <div
                                                        className="cursor-pointer hover:bg-gray-200 p-2 rounded transition-colors text-yellow-700 flex justify-between items-center"
                                                        onClick={() => setExpandedSkipped(expandedSkipped === `${stat.date}-morning` ? null : `${stat.date}-morning`)}
                                                    >
                                                        <span className="whitespace-nowrap">Skipped: {stat.morning.skipped}</span>
                                                        {expandedSkipped === `${stat.date}-morning` ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                                    </div>
                                                    {expandedSkipped === `${stat.date}-morning` && (
                                                        <div className="p-2 pt-0 space-y-1 mt-1">
                                                            {stat.morning.skippedList && stat.morning.skippedList.length > 0 ? (
                                                                stat.morning.skippedList.map((s: any, idx: number) => (
                                                                    <div key={idx} className="text-[10px] font-medium text-gray-600 pl-2 border-l-2 border-yellow-200 ml-1">
                                                                        {s.vehicle_number}
                                                                    </div>
                                                                ))
                                                            ) : (
                                                                <div className="text-[10px] text-gray-400 italic pl-2">No skipped inspections</div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                    {(!subFilter || subFilter === 'Evening') && (
                                        <div className="bg-gray-50 p-3 rounded">
                                            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Evening</div>
                                            <div className="flex flex-col gap-2 text-xs">
                                                <div
                                                    className="cursor-pointer hover:bg-gray-200 p-2 rounded transition-colors text-green-700 flex justify-between items-center bg-white border border-gray-100"
                                                    onClick={() => window.open(`/inspections/schedules?tab=completed&date=${stat.date}&shift=evening`, '_blank')}
                                                >
                                                    <span className="whitespace-nowrap">Completed: {stat.evening.completed}</span>
                                                    <ChevronRight className="h-3 w-3" />
                                                </div>
                                                <div className="bg-white border border-gray-100 rounded">
                                                    <div
                                                        className="cursor-pointer hover:bg-gray-200 p-2 rounded transition-colors text-yellow-700 flex justify-between items-center"
                                                        onClick={() => setExpandedSkipped(expandedSkipped === `${stat.date}-evening` ? null : `${stat.date}-evening`)}
                                                    >
                                                        <span className="whitespace-nowrap">Skipped: {stat.evening.skipped}</span>
                                                        {expandedSkipped === `${stat.date}-evening` ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                                    </div>
                                                    {expandedSkipped === `${stat.date}-evening` && (
                                                        <div className="p-2 pt-0 space-y-1 mt-1">
                                                            {stat.evening.skippedList && stat.evening.skippedList.length > 0 ? (
                                                                stat.evening.skippedList.map((s: any, idx: number) => (
                                                                    <div key={idx} className="text-[10px] font-medium text-gray-600 pl-2 border-l-2 border-yellow-200 ml-1">
                                                                        {s.vehicle_number}
                                                                    </div>
                                                                ))
                                                            ) : (
                                                                <div className="text-[10px] text-gray-400 italic pl-2">No skipped inspections</div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                );
            case 'Fuel Savings':
                return (
                    <div className="space-y-3">
                        {detailData.map((item: any) => (
                            <div key={item.name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-full ${item.savings >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
                                        <IndianRupee className={`h-4 w-4 ${item.savings >= 0 ? 'text-green-600' : 'text-red-600'}`} />
                                    </div>
                                    <span className="font-medium text-gray-700">{item.name}</span>
                                </div>
                                <div className={`font-bold ${item.savings >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                    {item.savings >= 0 ? '+' : ''}₹{item.savings.toLocaleString()}
                                </div>
                            </div>
                        ))}
                    </div>
                );
            default:
                return <div>Detail view not implemented yet.</div>;
        }
    };

    const getModulePath = (title: string | null) => {
        switch (title) {
            case 'Issues': return '/issues';
            case 'Compliance': return '/compliance';
            case 'Vehicles': return '/vehicles';
            case 'Redbus Rating': return '/performance/redbus-ratings';
            case 'Mileage': return '/performance/fuel-consumption';
            case 'Inspections': return '/inspections/schedules';
            default: return '#';
        }
    };

    const modules = [
        {
            title: 'Issues',
            icon: AlertTriangle,
            color: 'text-red-500',
            count: counts.issues,
            label: 'Open Issues'
        },
        {
            title: 'Compliance',
            icon: ShieldCheck,
            color: 'text-green-500',
            count: counts.compliance,
            label: 'Expiring Soon'
        },
        {
            title: 'Redbus Rating',
            icon: Star,
            color: 'text-yellow-500',
            count: counts.rating,
            label: 'Ratings < 3.8'
        },
        {
            title: 'Mileage',
            icon: Gauge,
            color: 'text-blue-500',
            count: counts.mileage,
            label: '< 3.7'
        },
        {
            title: 'Fuel Savings',
            icon: IndianRupee,
            color: (counts.savings || 0) >= 0 ? 'text-green-600' : 'text-red-600',
            count: counts.savings !== null ? `₹${(counts.savings || 0).toLocaleString()}` : '...',
            label: 'This Month'
        },
        {
            title: 'Inspections',
            icon: ClipboardCheck,
            color: 'text-purple-500',
            count: null,
            label: 'View Details'
        },
        {
            title: 'Vehicles',
            icon: Truck,
            color: 'text-indigo-500',
            count: counts.vehicles,
            label: 'Accident'
        },
    ];

    return (
        <PageLayout>
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Dashboard</h1>
            </div>
            <div className="mb-6" ref={containerRef}>
                <Responsive
                    width={width}
                    className="layout"
                    layouts={layouts}
                    breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
                    cols={{ lg: 4, md: 4, sm: 2, xs: 1, xxs: 1 }}
                    rowHeight={160}
                    onLayoutChange={onLayoutChange}
                    // @ts-ignore
                    isDraggable={true}
                    // @ts-ignore
                    isResizable={true}
                    draggableHandle=".card-drag-handle"
                >
                    {modules.map((module, index) => {
                        const commonCardProps = {
                            className: "h-full hover:shadow-lg transition-all duration-300 cursor-pointer border-t-4 hover:-translate-y-1 flex flex-col",
                            onClick: () => { } // Overridden below
                        };

                        let content;
                        let borderColor = module.color ? module.color.replace('text-', '') : 'gray-400';
                        if (module.color && module.color.includes('#')) borderColor = module.color; // already hex

                        // Redbus Rating
                        if (module.title === 'Redbus Rating') {
                            borderColor = '#eab308';
                            content = (
                                <>
                                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 card-drag-handle cursor-move">
                                        <CardTitle className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                                            {module.title}
                                        </CardTitle>
                                        <div className={`p-2 rounded-full bg-opacity-10 bg-yellow-500`} >
                                            <Star className={`h-6 w-6 text-yellow-500`} />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-1 flex flex-col justify-center">
                                        <div className="grid grid-cols-2 gap-4 text-center text-xs">
                                            <div>
                                                <div className="text-xl font-bold text-red-600">
                                                    {loading ? '...' : (redbusStats.distribution.find(d => d.name === 'Poor')?.value || 0)}
                                                </div>
                                                <div className="text-muted-foreground mt-1 font-medium whitespace-nowrap">&lt; 4</div>
                                            </div>
                                            <div>
                                                <div className="text-xl font-bold text-green-600">
                                                    {loading ? '...' : (redbusStats.distribution.find(d => d.name === 'Good')?.value || 0)}
                                                </div>
                                                <div className="text-muted-foreground mt-1 font-medium whitespace-nowrap">&gt; 4.5</div>
                                            </div>
                                        </div>
                                    </CardContent>
                                </>
                            );
                        }
                        // Fuel Savings
                        else if (module.title === 'Fuel Savings') {
                            borderColor = (counts.savings || 0) >= 0 ? '#16a34a' : '#dc2626';
                            content = (
                                <>
                                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 card-drag-handle cursor-move">
                                        <CardTitle className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                                            {module.title}
                                        </CardTitle>
                                        <div className={`p-2 rounded-full bg-opacity-10 ${borderColor === '#16a34a' ? 'bg-green-500' : 'bg-red-500'}`} >
                                            <IndianRupee className={`h-6 w-6 ${borderColor === '#16a34a' ? 'text-green-500' : 'text-red-500'}`} />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-1 flex flex-col justify-center">
                                        <div className="flex flex-col">
                                            <span className={`text-2xl font-bold ${borderColor === '#16a34a' ? 'text-green-600' : 'text-red-600'}`}>
                                                {loading ? '...' : (
                                                    (counts.savings || 0) >= 0
                                                        ? `+₹${(counts.savings || 0).toLocaleString()}`
                                                        : `-₹${Math.abs(counts.savings || 0).toLocaleString()}`
                                                )}
                                            </span>
                                            <span className="text-xs text-muted-foreground mt-1">
                                                {module.label} {counts.savingsUntilDate ? `(until ${format(new Date(counts.savingsUntilDate), 'dd MMM')})` : '(Last 3 Months)'}
                                            </span>
                                        </div>
                                    </CardContent>
                                </>
                            );
                        }

                        // Inspections
                        else if (module.title === 'Inspections') {
                            borderColor = '#000000'; // Black/Custom
                            const sortedStats = [...inspectionStats].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                            const recentStat = sortedStats[currentInspectionIndex];

                            content = (
                                <>
                                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 card-drag-handle cursor-move">
                                        <CardTitle className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                                            {module.title}
                                        </CardTitle>
                                        {recentStat && (
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-6 w-6"
                                                    disabled={currentInspectionIndex >= sortedStats.length - 1}
                                                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); setCurrentInspectionIndex(prev => prev + 1); }}
                                                >
                                                    <ChevronLeft className="h-4 w-4" />
                                                </Button>
                                                <span className="font-medium text-sm w-16 text-center">
                                                    {format(new Date(recentStat.date), 'dd MMM')}
                                                </span>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-6 w-6"
                                                    disabled={currentInspectionIndex === 0}
                                                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); setCurrentInspectionIndex(prev => prev - 1); }}
                                                >
                                                    <ChevronRight className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        )}
                                    </CardHeader>
                                    <CardContent className="flex-1 flex flex-col justify-center">
                                        {recentStat ? (
                                            <div className="space-y-0 w-full">
                                                <div className="grid grid-cols-2 gap-2 text-xs">
                                                    <div
                                                        className="bg-gray-100 p-2 rounded cursor-pointer hover:bg-gray-200 transition-colors"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate(`/inspections/schedules?tab=completed&date=${recentStat.date}&shift=morning`);
                                                        }}
                                                    >
                                                        <div className="font-semibold mb-1">Morning</div>
                                                        <div className="text-green-700">{recentStat.morning.completed} Comp</div>
                                                        <div className="text-yellow-600">{recentStat.morning.skipped} Skip</div>
                                                    </div>
                                                    <div
                                                        className="bg-gray-100 p-2 rounded cursor-pointer hover:bg-gray-200 transition-colors"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate(`/inspections/schedules?tab=completed&date=${recentStat.date}&shift=evening`);
                                                        }}
                                                    >
                                                        <div className="font-semibold mb-1">Evening</div>
                                                        <div className="text-green-700">{recentStat.evening.completed} Comp</div>
                                                        <div className="text-yellow-600">{recentStat.evening.skipped} Skip</div>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : <div className="text-sm text-gray-500 text-center">Loading...</div>}
                                    </CardContent>
                                </>
                            );
                        }
                        // Compliance
                        else if (module.title === 'Compliance') {
                            borderColor = '#22c55e'; // Green
                            content = (
                                <>
                                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 card-drag-handle cursor-move">
                                        <CardTitle className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                                            {module.title}
                                        </CardTitle>
                                        <div className={`p-2 rounded-full bg-opacity-10 bg-green-500`} >
                                            <Shield className={`h-6 w-6 text-green-500`} />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-1 flex flex-col justify-center">
                                        <div className="grid grid-cols-2 gap-4 text-center">
                                            <div>
                                                <div className="text-2xl font-bold text-red-600">
                                                    {loading ? '...' : (counts.complianceExpired || 0)}
                                                </div>
                                                <div className="text-xs text-muted-foreground mt-1 font-medium">Expired</div>
                                            </div>
                                            <div>
                                                <div className="text-2xl font-bold text-yellow-600">
                                                    {loading ? '...' : (counts.complianceExpiring || 0)}
                                                </div>
                                                <div className="text-xs text-muted-foreground mt-1 font-medium">Expiring Soon</div>
                                            </div>
                                        </div>
                                    </CardContent>
                                </>
                            );
                        }
                        // Vehicles
                        else if (module.title === 'Vehicles') {
                            borderColor = '#6366f1'; // Indigo
                            content = (
                                <>
                                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 card-drag-handle cursor-move">
                                        <CardTitle className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                                            {module.title}
                                        </CardTitle>
                                        <div className={`p-2 rounded-full bg-opacity-10 bg-indigo-500`} >
                                            <Truck className={`h-6 w-6 text-indigo-500`} />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-1 flex flex-col justify-center">
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <div className="h-2.5 w-2.5 rounded-full bg-teal-400" />
                                                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Active</span>
                                                </div>
                                                <Badge variant="secondary" className="bg-teal-50 text-teal-700 hover:bg-teal-100 dark:bg-teal-900/30 dark:text-teal-400">
                                                    {loading ? '...' : counts.vehiclesActive}
                                                </Badge>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <div className="h-2.5 w-2.5 rounded-full bg-orange-400" />
                                                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Accident</span>
                                                </div>
                                                <Badge variant="secondary" className="bg-orange-50 text-orange-700 hover:bg-orange-100 dark:bg-orange-900/30 dark:text-orange-400">
                                                    {loading ? '...' : counts.vehiclesInactive}
                                                </Badge>
                                            </div>
                                        </div>
                                    </CardContent>
                                </>
                            );
                        }
                        // Mileage
                        else if (module.title === 'Mileage') {
                            borderColor = 'currentColor'; // or use module.color logic
                            // Use same logic as default for border color fallback if needed, or specific
                            borderColor = module.color.replace('text-', ''); // roughly matches default behavior logic above if we want specific color
                            // The default logic used 'currentColor' but then style={{ borderTopColor: borderColor }}
                            // In default block: borderColor = 'currentColor'; content uses module.color for icon bg.
                            // Let's use the module color for border too if possible, or stick to module definition.
                            // Actually, default block used: borderColor = 'currentColor';
                            // But earlier logic: let borderColor = module.color ? ... : ...;
                            // Let's reset it to module color if we want, or keep logic consistent.
                            // Let's use the module color.
                            borderColor = '#3b82f6'; // Blue-500 matches Tailwind text-blue-500 roughly

                            content = (
                                <>
                                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 card-drag-handle cursor-move">
                                        <CardTitle className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                                            {module.title}
                                            <div className="text-xs font-normal text-muted-foreground mt-0.5">(Last 7 Days)</div>
                                        </CardTitle>
                                        <div className={`p-2 rounded-full bg-opacity-10 ${module.color.replace('text-', 'bg-')}`} >
                                            <module.icon className={`h-6 w-6 ${module.color}`} />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-1 flex flex-col justify-center">
                                        <div className="flex flex-col">
                                            <div className="flex items-baseline gap-2">
                                                {module.count !== null ? (
                                                    <span className="text-2xl font-bold">
                                                        {loading ? '...' : module.count}
                                                    </span>
                                                ) : (
                                                    <span className="text-xl font-medium text-gray-400">-</span>
                                                )}
                                                <span className="text-lg font-medium text-muted-foreground">
                                                    ({module.label})
                                                </span>
                                            </div>
                                        </div>
                                    </CardContent>
                                </>
                            );
                        }
                        // Default
                        else {
                            borderColor = 'currentColor'; // fallback
                            content = (
                                <>
                                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 card-drag-handle cursor-move">
                                        <CardTitle className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                                            {module.title}
                                        </CardTitle>
                                        <div className={`p-2 rounded-full bg-opacity-10 ${module.color.replace('text-', 'bg-')}`} >
                                            <module.icon className={`h-6 w-6 ${module.color}`} />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-1 flex flex-col justify-center">
                                        <div className="flex flex-col">
                                            {module.count !== null ? (
                                                <span className="text-2xl font-bold">
                                                    {loading ? '...' : module.count}
                                                </span>
                                            ) : (
                                                <span className="text-xl font-medium text-gray-400">-</span>
                                            )}
                                            <span className="text-xs text-muted-foreground mt-1">
                                                {module.label}
                                            </span>
                                        </div>
                                    </CardContent>
                                </>
                            );
                        }

                        // Determine click action
                        // Determine click action
                        const handleClick = () => {
                            if (module.title === 'Redbus Rating') handleCardClick('Redbus Rating');
                            else if (module.title === 'Inspections') handleCardClick('Inspections');
                            else handleCardClick(module.title);
                        };


                        return (
                            <div key={module.title} className="bg-transparent" onClick={handleClick}>
                                <Card className={commonCardProps.className} style={{ borderTopColor: borderColor }}>
                                    {content}
                                </Card>
                            </div>
                        );
                    })}
                </Responsive>
            </div>

            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent className="w-[400px] sm:w-[540px]">
                    <SheetHeader className="mb-4">
                        <SheetTitle>
                            {selectedModule === 'Mileage' ? 'Mileage (< 3.7 km/l)' : selectedModule}
                        </SheetTitle>
                        <SheetDescription className="sr-only">
                            Details for {selectedModule}
                        </SheetDescription>
                    </SheetHeader>

                    <ScrollArea className="h-[calc(100vh-200px)] pr-4">
                        {renderDetailContent()}
                    </ScrollArea>

                    <div className="mt-6 pt-4 border-t">
                        <Button
                            className="w-full"
                            onClick={() => {
                                setIsSheetOpen(false);
                                window.open(getModulePath(selectedModule), '_blank');
                            }}
                        >
                            View Details
                        </Button>
                    </div>
                </SheetContent>
            </Sheet>
        </PageLayout>
    );
}
