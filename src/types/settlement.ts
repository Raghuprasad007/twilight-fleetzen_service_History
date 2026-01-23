
// Settlement detail page type definitions based on backend contract

export interface SettlementSummary {
  status: string;
  remarks: string;
  total_amount: number;
  settlement_id: string;
  settlement_date: string;
  settlement_type: string;
  staff_type: 'Driver' | 'Helper';
  processed_by_admin_id: string;
}

export interface PairPayout {
  pair_key: string;
  gross_earnings: number;
  net_amount_paid: number;
  advance_deducted: number;
  penalty_deducted: number;
  earnings_transactions?: EarningTransaction[]; // Optional for detailed view
}

export interface PayoutDetails {
  pair_payouts: PairPayout[];
  total_net_paid: number;
}

export interface DriverPayout {
  staff_id: string;
  staff_name: string;
  staff_type: 'Driver' | 'Helper';
  payout_details: PayoutDetails;
}

export interface SettlementData {
  summary: SettlementSummary;
  driver_payouts: DriverPayout[];
}

// Driver breakdown interfaces
export interface EarningTransaction {
  tripDate: string;
  type: string;
  trip_id: string | null;
  vehicle_number: string | null;
  amount: number;
}

export interface DeductionTransaction {
  date: string;
  type: string;
  notes: string;
  amount: number;
}

export interface DriverBreakdownPair {
  pair_key: string;
  net_amount_paid: number;
  total_earnings: number;
  total_deductions: number;
  earnings_transactions: EarningTransaction[];
  deduction_transactions: DeductionTransaction[] | null;
}

export type DriverBreakdown = DriverBreakdownPair[];
