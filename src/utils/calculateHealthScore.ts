import { VehicleHealthData, VehicleHealthScore } from '@/types/serviceHistory';

/**
 * Calculate Maintenance Compliance Score (0-100)
 * 
 * Perfect score (100): No missed or late services
 * - Deduct 10 points per missed service (capped at -40)
 * - Deduct 5 points per late completion (capped at -20)
 * 
 * @param data Vehicle health data
 * @returns Score from 0-100
 */
export function calculateMaintenanceCompliance(data: VehicleHealthData): number {
    const missedPenalty = Math.min(data.missed_count * 10, 40);
    const latePenalty = Math.min(data.completed_late_count * 5, 20);
    return Math.max(0, 100 - missedPenalty - latePenalty);
}

/**
 * Calculate Service Delays Score (0-100)
 * 
 * Based on maximum days overdue:
 * - 0 days = 100
 * - 1-7 days = 80
 * - 8-30 days = 50
 * - 31-60 days = 30
 * - 60+ days = 0
 * 
 * @param data Vehicle health data
 * @returns Score from 0-100
 */
export function calculateServiceDelays(data: VehicleHealthData): number {
    const daysOverdue = data.max_days_overdue;

    if (daysOverdue === 0) return 100;
    if (daysOverdue <= 7) return 80;
    if (daysOverdue <= 30) return 50;
    if (daysOverdue <= 60) return 30;
    return 0;
}

/**
 * Calculate Open Issues Score (0-100)
 * 
 * Perfect score (100): No open issues
 * Severity-weighted penalties:
 * - Critical issue = -40 points each
 * - High issue = -20 points each
 * - Medium issue = -10 points each
 * - Low issue = -5 points each
 * 
 * @param data Vehicle health data
 * @returns Score from 0-100
 */
export function calculateOpenIssuesScore(data: VehicleHealthData): number {
    const criticalPenalty = data.critical_open * 40;
    const highPenalty = data.high_open * 20;
    const mediumPenalty = data.medium_open * 10;
    const lowPenalty = data.low_open * 5;

    const totalPenalty = criticalPenalty + highPenalty + mediumPenalty + lowPenalty;
    return Math.max(0, 100 - totalPenalty);
}

/**
 * Calculate Warranty Status Score (0-100)
 * 
 * Based on warranty status and days to expiry:
 * - Active with 180+ days remaining = 100
 * - Active with 90-179 days = 80
 * - Active with 30-89 days = 60
 * - Active with 1-29 days = 40
 * - Expired or inactive = 0
 * 
 * @param data Vehicle health data
 * @returns Score from 0-100
 */
export function calculateWarrantyScore(data: VehicleHealthData): number {
    if (!data.warranty_active || data.days_to_warranty_expiry < 0) {
        return 0;
    }

    const daysLeft = data.days_to_warranty_expiry;

    if (daysLeft >= 180) return 100;
    if (daysLeft >= 90) return 80;
    if (daysLeft >= 30) return 60;
    if (daysLeft >= 1) return 40;
    return 0;
}

/**
 * Calculate overall vehicle health score with breakdown
 * 
 * Weighted scoring:
 * - Maintenance Compliance: 40%
 * - Service Delays: 25%
 * - Open Issues: 25%
 * - Warranty Status: 10%
 * 
 * @param data Vehicle health data
 * @returns Health score with overall score (0-100) and component breakdown
 */
export function calculateHealthScore(data: VehicleHealthData): VehicleHealthScore {
    const maintenanceCompliance = calculateMaintenanceCompliance(data);
    const serviceDelays = calculateServiceDelays(data);
    const openIssues = calculateOpenIssuesScore(data);
    const warrantyStatus = calculateWarrantyScore(data);

    // Weighted average
    const overall = Math.round(
        maintenanceCompliance * 0.40 +
        serviceDelays * 0.25 +
        openIssues * 0.25 +
        warrantyStatus * 0.10
    );

    return {
        overall,
        breakdown: {
            maintenanceCompliance,
            serviceDelays,
            openIssues,
            warrantyStatus,
        },
    };
}

/**
 * Get color based on health score
 * 
 * @param score Overall health score (0-100)
 * @returns Color designation
 */
export function getHealthScoreColor(score: number): 'green' | 'yellow' | 'red' {
    if (score >= 80) return 'green';
    if (score >= 50) return 'yellow';
    return 'red';
}

/**
 * Get descriptive status based on health score
 * 
 * @param score Overall health score (0-100)
 * @returns Status text
 */
export function getHealthScoreStatus(score: number): string {
    if (score >= 80) return 'Healthy';
    if (score >= 50) return 'Needs Attention';
    return 'Critical';
}
