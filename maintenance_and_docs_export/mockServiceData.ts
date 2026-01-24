import { ServiceEvent } from '@/types/serviceHistory';

/**
 * Mock Service History Data
 * 
 * This file contains sample service events for development and testing.
 * Once the Supabase tables are created, this data will be replaced with
 * real data from the database.
 * 
 * The data simulates realistic service history for a vehicle with:
 * - Mix of warranty (WTY), paid (PAID), and free (FOC) services
 * - Different dealers and cities
 * - Various parts and quantities
 * - Realistic dates, kilometers, and hours
 */

export const MOCK_SERVICE_EVENTS: ServiceEvent[] = [
    {
        id: '1',
        job_card_no: 'JC-2024-1234',
        job_card_date: '2024-12-15T10:30:00Z',
        vehicle_number: 'KA-01-AB-1234',
        kms: 45320,
        hrs: 3240,
        dealer_name: 'ABC Motors',
        dealer_city: 'Mumbai',
        parts: [
            {
                id: 'p1',
                service_event_id: '1',
                part_id: 'P100-456',
                part_description: 'Oil Filter',
                quantity: 1,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-001',
            },
            {
                id: 'p2',
                service_event_id: '1',
                part_id: 'P200-789',
                part_description: 'Air Filter',
                quantity: 1,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-001',
            },
            {
                id: 'p3',
                service_event_id: '1',
                part_id: 'P300-012',
                part_description: 'Engine Oil 5W-40',
                quantity: 5,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-001',
            },
        ],
    },
    {
        id: '2',
        job_card_no: 'JC-2024-0987',
        job_card_date: '2024-11-10T09:15:00Z',
        vehicle_number: 'KA-01-AB-1234',
        kms: 42150,
        hrs: 3100,
        dealer_name: 'XYZ Service Center',
        dealer_city: 'Bangalore',
        parts: [
            {
                id: 'p4',
                service_event_id: '2',
                part_id: 'P450-123',
                part_description: 'Brake Pads - Front',
                quantity: 2,
                bill_to: 'PAID',
                claim_number: null,
            },
            {
                id: 'p5',
                service_event_id: '2',
                part_id: 'P450-124',
                part_description: 'Brake Pads - Rear',
                quantity: 2,
                bill_to: 'PAID',
                claim_number: null,
            },
            {
                id: 'p6',
                service_event_id: '2',
                part_id: 'P890-500',
                part_description: 'Brake Fluid DOT 4',
                quantity: 1,
                bill_to: 'PAID',
                claim_number: null,
            },
        ],
    },
    {
        id: '3',
        job_card_no: 'JC-2024-0654',
        job_card_date: '2024-09-05T14:20:00Z',
        vehicle_number: 'KA-01-AB-1234',
        kms: 38900,
        hrs: 2850,
        dealer_name: 'City Motors',
        dealer_city: 'Delhi',
        parts: [
            {
                id: 'p7',
                service_event_id: '3',
                part_id: 'P600-999',
                part_description: 'Windshield Wiper Blades',
                quantity: 2,
                bill_to: 'FOC',
                claim_number: null,
            },
        ],
    },
    {
        id: '4',
        job_card_no: 'JC-2024-0421',
        job_card_date: '2024-07-22T11:45:00Z',
        vehicle_number: 'KA-01-AB-1234',
        kms: 35600,
        hrs: 2620,
        dealer_name: 'Premium Auto Services',
        dealer_city: 'Pune',
        parts: [
            {
                id: 'p8',
                service_event_id: '4',
                part_id: 'P100-456',
                part_description: 'Oil Filter',
                quantity: 1,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-078',
            },
            {
                id: 'p9',
                service_event_id: '4',
                part_id: 'P300-012',
                part_description: 'Engine Oil 5W-40',
                quantity: 5,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-078',
            },
            {
                id: 'p10',
                service_event_id: '4',
                part_id: 'P750-200',
                part_description: 'Coolant - 5L',
                quantity: 1,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-078',
            },
        ],
    },
    {
        id: '5',
        job_card_no: 'JC-2024-0211',
        job_card_date: '2024-05-18T08:30:00Z',
        vehicle_number: 'KA-01-AB-1234',
        kms: 32000,
        hrs: 2380,
        dealer_name: 'Rapid Service Hub',
        dealer_city: 'Hyderabad',
        parts: [
            {
                id: 'p11',
                service_event_id: '5',
                part_id: 'P920-100',
                part_description: 'Battery 12V 70Ah',
                quantity: 1,
                bill_to: 'PAID',
                claim_number: null,
            },
        ],
    },
    {
        id: '6',
        job_card_no: 'JC-2024-0089',
        job_card_date: '2024-03-10T13:00:00Z',
        vehicle_number: 'KA-01-AB-1234',
        kms: 28500,
        hrs: 2150,
        dealer_name: 'Express Auto Care',
        dealer_city: 'Chennai',
        parts: [
            {
                id: 'p12',
                service_event_id: '6',
                part_id: 'P200-789',
                part_description: 'Air Filter',
                quantity: 1,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-045',
            },
            {
                id: 'p13',
                service_event_id: '6',
                part_id: 'P210-800',
                part_description: 'Cabin Air Filter',
                quantity: 1,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-045',
            },
            {
                id: 'p14',
                service_event_id: '6',
                part_id: 'P100-456',
                part_description: 'Oil Filter',
                quantity: 1,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-045',
            },
            {
                id: 'p15',
                service_event_id: '6',
                part_id: 'P300-012',
                part_description: 'Engine Oil 5W-40',
                quantity: 5,
                bill_to: 'WTY',
                claim_number: 'CLM-2024-045',
            },
        ],
    },
    {
        id: '7',
        job_card_no: 'JC-2023-9876',
        job_card_date: '2023-12-20T10:00:00Z',
        vehicle_number: 'KA-01-AB-1234',
        kms: 25200,
        hrs: 1900,
        dealer_name: 'Metro Service Station',
        dealer_city: 'Bangalore',
        parts: [
            {
                id: 'p16',
                service_event_id: '7',
                part_id: 'P560-300',
                part_description: 'Spark Plugs (Set of 4)',
                quantity: 1,
                bill_to: 'PAID',
                claim_number: null,
            },
            {
                id: 'p17',
                service_event_id: '7',
                part_id: 'P100-456',
                part_description: 'Oil Filter',
                quantity: 1,
                bill_to: 'PAID',
                claim_number: null,
            },
            {
                id: 'p18',
                service_event_id: '7',
                part_id: 'P300-012',
                part_description: 'Engine Oil 5W-40',
                quantity: 5,
                bill_to: 'PAID',
                claim_number: null,
            },
        ],
    },
];

/**
 * Helper function to get mock data for a specific vehicle
 * In the future, this will be replaced with a Supabase query
 */
export const getMockServiceHistory = (vehicleNumber: string): ServiceEvent[] => {
    return MOCK_SERVICE_EVENTS.filter(event => event.vehicle_number === vehicleNumber);
};

/**
 * Helper function to get all mock vehicles that have service history
 */
export const getMockVehiclesWithHistory = (): string[] => {
    return Array.from(new Set(MOCK_SERVICE_EVENTS.map(e => e.vehicle_number)));
};

/**
 * Mock Vehicle Health Data for testing
 * 
 * This simulates health score data that would come from backend analytics.
 * In production, this will be calculated from actual service history and issues.
 */
export const MOCK_VEHICLE_HEALTH_DATA: Record<string, any> = {
    // Healthy vehicle - good maintenance, no issues
    'KA-01-AB-1234': {
        completed_late_count: 1,
        missed_count: 0,
        max_days_overdue: 0,
        critical_open: 0,
        high_open: 0,
        medium_open: 1,
        low_open: 2,
        warranty_active: true,
        days_to_warranty_expiry: 200,
    },

    // Needs attention - some delays
    'KA-01-BC-5678': {
        completed_late_count: 3,
        missed_count: 1,
        max_days_overdue: 15,
        critical_open: 0,
        high_open: 1,
        medium_open: 2,
        low_open: 1,
        warranty_active: true,
        days_to_warranty_expiry: 45,
    },

    // Critical - multiple issues
    'KA-01-CD-9012': {
        completed_late_count: 5,
        missed_count: 2,
        max_days_overdue: 75,
        critical_open: 1,
        high_open: 2,
        medium_open: 1,
        low_open: 3,
        warranty_active: false,
        days_to_warranty_expiry: -30,
    },
};

/**
 * Get mock health data for a vehicle
 * Returns default healthy state if no mock data exists
 */
export const getMockHealthData = (vehicleNumber: string) => {
    return MOCK_VEHICLE_HEALTH_DATA[vehicleNumber] || {
        completed_late_count: 0,
        missed_count: 0,
        max_days_overdue: 0,
        critical_open: 0,
        high_open: 0,
        medium_open: 0,
        low_open: 0,
        warranty_active: true,
        days_to_warranty_expiry: 365,
    };
};

