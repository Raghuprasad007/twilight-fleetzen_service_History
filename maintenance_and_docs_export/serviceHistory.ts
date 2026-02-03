/**
 * Service History Type Definitions
 * 
 * These types define the structure of service event data that will eventually
 * come from Supabase tables:
 * - showroom_service_events
 * - showroom_service_event_parts
 * - showroom_parts_master
 */

/**
 * Represents a single part used in a service event
 */
export interface ServicePart {
    id: string;                      // Unique ID for this part record
    service_event_id: string;        // Foreign key to parent service event
    part_id: string;                 // Part number (e.g., "P100-456")
    part_description: string;        // Human-readable description (e.g., "Oil Filter")
    quantity: number;                // Number of units used
    bill_to: 'WTY' | 'PAID' | 'FOC'; // Billing type: Warranty, Paid, or Free of Charge
    claim_number: string | null;     // Warranty claim number (null if none)
}

/**
 * Represents a complete service event with all its parts
 */
export interface ServiceEvent {
    id: string;                      // Unique ID for this service event
    job_card_no: string;             // Job card number (e.g., "JC-2024-1234")
    job_card_date: string;           // ISO date string when service was performed
    vehicle_number: string;          // Vehicle registration number
    kms: number;                     // Odometer reading at service (kilometers)
    hrs: number;                     // Engine hours at service
    dealer_name: string;             // Name of servicing dealer
    dealer_city: string;             // City where service was performed
    parts: ServicePart[];            // Array of parts used in this service
}

/**
 * Filter state for the service history interface
 */
export interface ServiceHistoryFilters {
    dateRange?: {                    // Optional date range filter
        from: Date;
        to: Date;
    };
    serviceType: 'All' | 'Warranty' | 'Paid' | 'FOC';  // Service type filter
    searchQuery?: string;            // Optional search text (job card #, dealer, etc.)
}

/**
 * Summary statistics calculated from service events
 */
export interface ServiceKPIs {
    totalServices: number;           // Count of all service events
    lastServiceDate: string | null;  // Date of most recent service
    totalPartsUsed: number;          // Sum of all part quantities
    warrantyServices: number;        // Count of services with warranty parts
}

/**
 * Input data for calculating vehicle health score
 */
export interface VehicleHealthData {
    completed_late_count: number;    // Number of services completed after due date
    missed_count: number;            // Number of overdue services not yet completed
    max_days_overdue: number;        // Maximum days any service is currently overdue
    critical_open: number;           // Count of critical severity open issues
    high_open: number;               // Count of high severity open issues
    medium_open: number;             // Count of medium severity open issues
    low_open: number;                // Count of low severity open issues
    warranty_active: boolean;        // Whether warranty is currently active
    days_to_warranty_expiry: number; // Days until warranty expires (negative if expired)
}

/**
 * Vehicle health score result with breakdown
 */
export interface VehicleHealthScore {
    overall: number;                 // Overall health score 0-100
    breakdown: {
        maintenanceCompliance: number;  // 0-100 (40% weight)
        serviceDelays: number;           // 0-100 (25% weight)
        openIssues: number;              // 0-100 (25% weight)
        warrantyStatus: number;          // 0-100 (10% weight)
    };
}
