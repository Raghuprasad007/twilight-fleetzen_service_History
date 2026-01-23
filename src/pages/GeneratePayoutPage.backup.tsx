import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DatePicker } from '@/components/ui/date-picker';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ChevronDown, ChevronRight, Download, Eye, AlertCircle, AlertTriangle, Check, RefreshCw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useEnums } from '@/contexts/EnumContext';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';

type PayoutType = 'Weekly_Batta' | 'Monthly_Salary' | 'Final_Settlement';

interface SettledTransaction {
  transaction_id: string;
}

interface PairEarning {
  pair_key: string;
  gross_earnings: number;
  trip_count: number;
  settled_earnings: TransactionDetail[];
}

interface TransactionDetail {
  transaction_id: string;
  vehicle_number?: string;
  trip_id?: string;
  transaction_date: string;
  amount: number;
  transaction_type: string;
  trip_status?: string;
}

interface OpenDeduction {
  transaction_id: string;
  transaction_type: string;
  remaining_balance: number;
  transaction_date: string;
}

interface PayoutData {
  staff_id: string;
  staff_name: string;
  staff_type: string;
  pair_earnings: PairEarning[];
  open_deductions: OpenDeduction[] | null;
}

interface EarningDetail {
  transaction_id: string;
  transaction_type: string;
  amount: number;
  notes: string | null;
  tripDate: string;
  service_id: string | null;
  vehicle_number: string | null;
}

interface DeductionDetail {
  transaction_id: string;
  transaction_type: string;
  amount: number;
  notes: string;
  transaction_date: string;
  remaining_balance: number;
}

interface DriverDetails {
  earnings: EarningDetail[];
  deductions: DeductionDetail[] | null;
}

interface Settlement {
  settlement_id: string;
  settlement_date: string;
  settlement_type: string;
  staff_type: 'Driver' | 'Helper';
  total_amount: number;
  status: string;
  processed_by_admin_id: string;
}

interface SettledDebit {
  parent_transaction_id: string;
  transaction_type: string;
  amount_to_deduct: number;
}

const GeneratePayoutsPage = () => {
  const { enums, loading: enumsLoading } = useEnums();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('generate');

  // Handle tab changes and refresh history when switching to history tab
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    if (value === 'history') {
      fetchSettlementsHistory();
    }
  };
  const [payoutType, setPayoutType] = useState<PayoutType | ''>('');
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [staffTypeFilter, setStaffTypeFilter] = useState<'Driver' | 'Helper'>('Driver');
  const [payoutData, setPayoutData] = useState<PayoutData[]>([]);
  const [expandedDrivers, setExpandedDrivers] = useState<Set<string>>(new Set());
  const [expandedPairKeys, setExpandedPairKeys] = useState<Set<string>>(new Set());
  const [deductionInputs, setDeductionInputs] = useState<Record<string, Record<string, number>>>({});
  const [deductionErrors, setDeductionErrors] = useState<Record<string, Record<string, string>>>({});
  const [selectedDrivers, setSelectedDrivers] = useState<Set<string>>(new Set());
  const [selectedTransactions, setSelectedTransactions] = useState<Record<string, Set<string>>>({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<PayoutData | null>(null);
  const [driverDetails, setDriverDetails] = useState<DriverDetails | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [settlementsHistory, setSettlementsHistory] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Fetch settlements history
  const fetchSettlementsHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data, error } = await (supabase as any)
        .from('dpay_settlements')
        .select('*')
        .order('settlement_date', { ascending: false });

      if (error) throw error;
      setSettlementsHistory((data as Settlement[]) || []);
    } catch (error) {
      console.error('Error fetching settlements:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch settlements history',
        variant: 'destructive',
      });
    } finally {
      setHistoryLoading(false);
    }
  };

  // Fetch payout data for review
  const fetchPayoutData = async () => {
    if (!startDate || !endDate || !payoutType) {
      toast({
        title: 'Missing Information',
        description: 'Please select payout type and date range',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      // Using type assertion with any to bypass type checking for RPC parameters
      const params: any = {
        start_date_in: format(startDate, 'yyyy-MM-dd'),
        end_date_in: format(endDate, 'yyyy-MM-dd'),
        payout_type_in: payoutType,
        staff_type_in: staffTypeFilter,
      };

      const { data, error } = await (supabase as any).rpc('get_payout_data_for_review', params);
      if (error) throw error;

      // Handle null response or empty array
      if (!data || (Array.isArray(data) && data.length === 0)) {
        setPayoutData([]);
        toast({
          title: 'No Data',
          description: 'No staff found for the selected period and payout type',
        });
        return;
      }

      // Map the RPC response to match our interface structure
      const mappedData = (data as any[]).map((item: any) => ({
        staff_id: item.staff_id,
        staff_name: item.staff_name,
        staff_type: item.staff_type,
        pair_earnings: item.pair_earnings || [],
        open_deductions: item.open_deductions || []
      }));

      setPayoutData(mappedData);
      setDeductionInputs({});

      // Initialize all transactions and drivers as selected by default
      const newSelectedTransactions: Record<string, Set<string>> = {};
      const allDriverIds = new Set<string>();

      mappedData.forEach(driver => {
        allDriverIds.add(driver.staff_id);
        driver.pair_earnings.forEach(pair => {
          const fullPairKey = `${driver.staff_id}-${pair.pair_key}`;
          newSelectedTransactions[fullPairKey] = new Set(pair.settled_earnings.map(t => t.transaction_id));
        });
      });

      setSelectedTransactions(newSelectedTransactions);
      setSelectedDrivers(allDriverIds);
    } catch (error) {
      console.error('Error fetching payout data:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch payout data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch driver settlement details
  const fetchDriverDetails = async (driver: PayoutData) => {
    if (!startDate || !endDate || !payoutType) return;

    try {
      // Using type assertion with any to bypass type checking for RPC parameters
      const params: any = {
        driver_id_in: driver.staff_id,
        start_date_in: format(startDate, 'yyyy-MM-dd'),
        end_date_in: format(endDate, 'yyyy-MM-dd'),
        payout_type_in: payoutType,
      };

      const { data, error } = await (supabase as any).rpc('get_driver_settlement_details', params);

      if (error) throw error;

      // Cast data to DriverDetails with unknown as intermediate step
      if (data) {
        setDriverDetails(data as unknown as DriverDetails);
      } else {
        setDriverDetails({ earnings: [], deductions: null });
      }
    } catch (error) {
      console.error('Error fetching driver details:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch driver details',
        variant: 'destructive',
      });
    }
  };

  // Handle driver name click
  const handleDriverClick = async (driver: PayoutData) => {
    setSelectedDriver(driver);
    await fetchDriverDetails(driver);
    setSidebarOpen(true);
  };

  // Toggle driver expansion
  const toggleDriverExpansion = (staffId: string) => {
    const newExpanded = new Set(expandedDrivers);
    if (newExpanded.has(staffId)) {
      newExpanded.delete(staffId);
    } else {
      newExpanded.add(staffId);
    }
    setExpandedDrivers(newExpanded);
  };

  // Toggle pair key expansion
  const togglePairKeyExpansion = (pairKey: string) => {
    const newExpanded = new Set(expandedPairKeys);
    if (newExpanded.has(pairKey)) {
      newExpanded.delete(pairKey);
    } else {
      newExpanded.add(pairKey);
    }
    setExpandedPairKeys(newExpanded);
  };

  // Toggle individual transaction selection
  const toggleTransactionSelection = (driverStaffId: string, pairKey: string, transactionId: string) => {
    const fullPairKey = `${driverStaffId}-${pairKey}`;
    setSelectedTransactions(prev => {
      const newState = { ...prev };
      if (!newState[fullPairKey]) newState[fullPairKey] = new Set();
      const currentSet = newState[fullPairKey];
      if (currentSet.has(transactionId)) {
        currentSet.delete(transactionId);
        if (currentSet.size === 0) delete newState[fullPairKey]; // Clean up empty set
      } else {
        currentSet.add(transactionId);
      }
      return { ...newState };
    });
  };

  // Get current pair selection state (true if any trip selected)
  const isPairKeySelected = (driverStaffId: string, pairKey: string) => {
    const fullPairKey = `${driverStaffId}-${pairKey}`;
    return !!selectedTransactions[fullPairKey] && selectedTransactions[fullPairKey].size > 0;
  };

  // Toggle pair key - handles the "deselect all" or "select all" based on current state
  const togglePairKeySelection = (driverStaffId: string, pairKey: string) => {
    const driver = payoutData.find(d => d.staff_id === driverStaffId);
    const pair = driver?.pair_earnings.find(p => p.pair_key === pairKey);
    if (!pair) return;

    const fullPairKey = `${driverStaffId}-${pairKey}`;
    const pairTransactionIds = pair.settled_earnings.map(t => t.transaction_id);

    setSelectedTransactions(prev => {
      const newState = { ...prev };
      const currentSet = newState[fullPairKey] || new Set();
      const allSelected = pairTransactionIds.every(id => currentSet.has(id));

      if (allSelected) {
        delete newState[fullPairKey];
      } else {
        newState[fullPairKey] = new Set(pairTransactionIds);
      }
      return { ...newState };
    });
  };

  // Toggle driver selection and handle child selections
  const toggleDriverSelection = (staffId: string) => {
    const newSelectedDrivers = new Set(selectedDrivers);
    const driver = payoutData.find(d => d.staff_id === staffId);
    if (!driver) return;

    const isSelected = newSelectedDrivers.has(staffId);
    if (isSelected) {
      newSelectedDrivers.delete(staffId);
      setSelectedTransactions(prev => {
        const newState = { ...prev };
        driver.pair_earnings.forEach(pair => {
          const fullPairKey = `${staffId}-${pair.pair_key}`;
          delete newState[fullPairKey];
        });
        return newState;
      });
    } else {
      newSelectedDrivers.add(staffId);
      const newTransactions: Record<string, Set<string>> = {};
      driver.pair_earnings.forEach(pair => {
        const fullPairKey = `${staffId}-${pair.pair_key}`;
        newTransactions[fullPairKey] = new Set(pair.settled_earnings.map(t => t.transaction_id));
      });
      setSelectedTransactions(prev => ({ ...prev, ...newTransactions }));
    }
    setSelectedDrivers(newSelectedDrivers);
  };

  // Select/deselect all staff
  const toggleAllDrivers = (select: boolean) => {
    if (select) {
      const allStaffIds = payoutData.map(staff => staff.staff_id);
      const allTransactions: Record<string, Set<string>> = {};
      payoutData.forEach(driver => {
        driver.pair_earnings.forEach(pair => {
          const fullPairKey = `${driver.staff_id}-${pair.pair_key}`;
          allTransactions[fullPairKey] = new Set(pair.settled_earnings.map(t => t.transaction_id));
        });
      });
      setSelectedDrivers(new Set(allStaffIds));
      setSelectedTransactions(allTransactions);
    } else {
      setSelectedDrivers(new Set());
      setSelectedTransactions({});
    }
  };

  // Group open deductions by type
  const groupDeductionsByType = (driver: PayoutData) => {
    if (!driver.open_deductions || driver.open_deductions.length === 0) {
      return { advances: [], penalties: [] };
    }

    const advances = driver.open_deductions.filter(d => d.transaction_type === 'Advance_Given');
    const penalties = driver.open_deductions.filter(d => d.transaction_type === 'Penalty_Deduction');

    return { advances, penalties };
  };

  // Calculate total pending amount by type
  const calculateTotalPendingByType = (deductions: OpenDeduction[]) => {
    return deductions.reduce((sum, d) => sum + Math.abs(d.remaining_balance), 0);
  };

  // Handle deduction input change with validation
  const handleDeductionChange = (staffId: string, pairKey: string, type: 'advance' | 'penalty', value: number) => {
    const driver = payoutData.find(d => d.staff_id === staffId);
    if (!driver) return;

    const { advances, penalties } = groupDeductionsByType(driver);
    const maxAmount = type === 'advance'
      ? calculateTotalPendingByType(advances)
      : calculateTotalPendingByType(penalties);

    // Update deduction inputs
    setDeductionInputs(prev => ({
      ...prev,
      [staffId]: {
        ...prev[staffId],
        [`${pairKey}_${type}`]: value || 0,
      },
    }));

    // Validate and set error if needed
    setDeductionErrors(prev => {
      const newErrors = { ...prev };

      if (value > maxAmount) {
        newErrors[staffId] = {
          ...newErrors[staffId],
          [`${pairKey}_${type}`]: `Exceeds available ${type} (₹${maxAmount.toFixed(2)})`,
        };
      } else {
        // Clear error if valid
        if (newErrors[staffId]) {
          const { [`${pairKey}_${type}`]: _, ...rest } = newErrors[staffId];
          newErrors[staffId] = rest;
          if (Object.keys(newErrors[staffId]).length === 0) {
            delete newErrors[staffId];
          }
        }
      }

      return newErrors;
    });
  };

  // Check if there are any validation errors
  const hasValidationErrors = () => {
    return Object.keys(deductionErrors).length > 0;
  };

  // Calculate totals for a driver
  const calculateDriverTotals = (driver: PayoutData) => {
    // Total earnings from all transactions (constant)
    const grossEarnings = driver.pair_earnings.reduce((sum, pair) => {
      return sum + pair.gross_earnings;
    }, 0);

    // Selected earnings without deductions (sum of selected transactions only)
    const selectedEarnings = driver.pair_earnings.reduce((sum, pair) => {
      const fullPairKey = `${driver.staff_id}-${pair.pair_key}`;
      const selectedTransactionsForPair = selectedTransactions[fullPairKey] || new Set();
      const selectedAmount = pair.settled_earnings
        .filter(transaction => selectedTransactionsForPair.has(transaction.transaction_id))
        .reduce((pairSum, transaction) => pairSum + Number(transaction.amount || 0), 0);
      return sum + selectedAmount;
    }, 0);

    const totalDeductions = driver.pair_earnings.reduce((sum, pair) => {
      const advanceDeduction = deductionInputs[driver.staff_id]?.[`${pair.pair_key}_advance`] || 0;
      const penaltyDeduction = deductionInputs[driver.staff_id]?.[`${pair.pair_key}_penalty`] || 0;
      return sum + advanceDeduction + penaltyDeduction;
    }, 0);
    const netPayable = selectedEarnings - totalDeductions;
    return { grossEarnings, selectedEarnings, totalDeductions, netPayable };
  };

  // Calculate net payable for a specific pair
  const calculatePairNetPayable = (driver: PayoutData, pair: PairEarning) => {
    const fullPairKey = `${driver.staff_id}-${pair.pair_key}`;
    const selectedTransactionsForPair = selectedTransactions[fullPairKey] || new Set();
    const selectedEarnings = pair.settled_earnings
      .filter(transaction => selectedTransactionsForPair.has(transaction.transaction_id))
      .reduce((sum, transaction) => sum + transaction.amount, 0);

    const advanceDeduction = deductionInputs[driver.staff_id]?.[`${pair.pair_key}_advance`] || 0;
    const penaltyDeduction = deductionInputs[driver.staff_id]?.[`${pair.pair_key}_penalty`] || 0;
    return selectedEarnings - advanceDeduction - penaltyDeduction;
  };

  // FIFO deduction logic
  // Pair_key wise FIFO deduction logic, ensuring advances/penalties are not over-consumed across pairs
  // Returns an object mapping pair_key to array of SettledDebit for that pair
  const calculateFIFODeductions = (driver: PayoutData): Record<string, SettledDebit[]> => {
    if (!driver.open_deductions || driver.open_deductions.length === 0) {
      return {};
    }

    const pairwiseSettledDebits: Record<string, SettledDebit[]> = {};

    // Track how much of each open deduction has been consumed so far
    const advanceConsumed: Record<string, number> = {};
    const penaltyConsumed: Record<string, number> = {};

    for (const pair of driver.pair_earnings) {
      const pairKey = pair.pair_key;
      const advanceDeduction = deductionInputs[driver.staff_id]?.[`${pairKey}_advance`] || 0;
      const penaltyDeduction = deductionInputs[driver.staff_id]?.[`${pairKey}_penalty`] || 0;

      const settledDebitsForPair: SettledDebit[] = [];

      // Process advances for this pair_key with FIFO
      if (advanceDeduction > 0) {
        const advances = driver.open_deductions
          .filter(d => d.transaction_type === 'Advance_Given')
          .sort((a, b) => new Date(a.transaction_date).getTime() - new Date(b.transaction_date).getTime());

        let remainingAdvanceToApply = advanceDeduction;

        for (const advance of advances) {
          if (remainingAdvanceToApply <= 0) break;

          const advanceId = advance.transaction_id;
          const availableBalance = Math.abs(advance.remaining_balance);

          // How much of this advance has already been consumed in previous pairs
          const alreadyUsed = advanceConsumed[advanceId] || 0;
          const effectiveAvailable = Math.max(availableBalance - alreadyUsed, 0);

          const amountToDeduct = Math.min(remainingAdvanceToApply, effectiveAvailable);

          if (amountToDeduct > 0) {
            settledDebitsForPair.push({
              parent_transaction_id: advance.transaction_id,
              transaction_type: advance.transaction_type,
              amount_to_deduct: amountToDeduct
            });
            advanceConsumed[advanceId] = alreadyUsed + amountToDeduct;
            remainingAdvanceToApply -= amountToDeduct;
          }
        }
      }

      // Process penalties for this pair_key with FIFO
      if (penaltyDeduction > 0) {
        const penalties = driver.open_deductions
          .filter(d => d.transaction_type === 'Penalty_Deduction')
          .sort((a, b) => new Date(a.transaction_date).getTime() - new Date(b.transaction_date).getTime());

        let remainingPenaltyToApply = penaltyDeduction;

        for (const penalty of penalties) {
          if (remainingPenaltyToApply <= 0) break;

          const penaltyId = penalty.transaction_id;
          const availableBalance = Math.abs(penalty.remaining_balance);

          // How much of this penalty has already been consumed in previous pairs
          const alreadyUsed = penaltyConsumed[penaltyId] || 0;
          const effectiveAvailable = Math.max(availableBalance - alreadyUsed, 0);

          const amountToDeduct = Math.min(remainingPenaltyToApply, effectiveAvailable);

          if (amountToDeduct > 0) {
            settledDebitsForPair.push({
              parent_transaction_id: penalty.transaction_id,
              transaction_type: penalty.transaction_type,
              amount_to_deduct: amountToDeduct
            });
            penaltyConsumed[penaltyId] = alreadyUsed + amountToDeduct;
            remainingPenaltyToApply -= amountToDeduct;
          }
        }
      }

      if (settledDebitsForPair.length > 0) {
        pairwiseSettledDebits[pairKey] = settledDebitsForPair;
      } else {
        pairwiseSettledDebits[pairKey] = [];
      }
    }

    return pairwiseSettledDebits;
  };


  // Generate preview data with validation
  const generatePreviewData = async () => {
    if (!user?.id) {
      toast({
        title: 'Error',
        description: 'User profile not loaded',
        variant: 'destructive',
      });
      return;
    }

    // Check if any transactions are selected
    const totalSelectedTransactions = Object.values(selectedTransactions).reduce((total, set) => total + set.size, 0);
    if (totalSelectedTransactions === 0) {
      toast({
        title: 'No Transactions Selected',
        description: 'Please select at least one transaction to proceed',
        variant: 'destructive',
      });
      return;
    }

    // Check for validation errors before proceeding
    if (hasValidationErrors()) {
      toast({
        title: 'Validation Error',
        description: 'Please correct the deduction amounts that exceed available balances',
        variant: 'destructive',
      });
      return;
    }

    try {
      // Build settlement plan with FIFO logic
      // Only include selected drivers
      const filteredPayoutData = payoutData.filter(driver =>
        selectedDrivers.has(driver.staff_id)
      );

      const totalAmount = filteredPayoutData.reduce(
        (sum, driver) => sum + Number(calculateDriverTotals(driver).netPayable || 0),
        0
      );

      const remarks = `${payoutType} for ${format(startDate!, 'yyyy-MM-dd')} to ${format(endDate!, 'yyyy-MM-dd')}`;

      const staff = filteredPayoutData.map(staffMember => {
        const fifoDebits = calculateFIFODeductions(staffMember);

        return {
          staff_id: staffMember.staff_id,
          staff_type: staffTypeFilter, // Use the selected staff type filter
          service_pair_payouts: staffMember.pair_earnings.map(pair => ({
            pair_key: pair.pair_key,
            net_amount: calculatePairNetPayable(staffMember, pair),
            settled_earnings: pair.settled_earnings.filter(transaction => {
              const fullPairKey = `${staffMember.staff_id}-${pair.pair_key}`;
              return selectedTransactions[fullPairKey]?.has(transaction.transaction_id) || false;
            }),
            settled_debits: fifoDebits[pair.pair_key] || [],
            advance_deducted: deductionInputs[staffMember.staff_id]?.[`${pair.pair_key}_advance`] || 0,
            penalty_deducted: deductionInputs[staffMember.staff_id]?.[`${pair.pair_key}_penalty`] || 0
          }))
        };
      });

      // Cast the settlement plan to any to handle complex nested types
      const settlementPlan = {
        settlement_type: payoutType,
        staff_type: staffTypeFilter,
        processed_by_admin_id: user.id,
        total_amount: totalAmount,
        remarks,
        drivers: staff // Keep as 'drivers' for now until DB function is updated
      };

      // Call finalize_settlement_batch
      const { data: settlementId, error } = await (supabase as any).rpc('finalize_settlement_batch', {
        settlement_plan: settlementPlan as any,
      });

      if (error) throw error;

      // Get CSV data for preview
      const { data: csvData, error: csvError } = await (supabase as any).rpc('get_settlement_csv_data', {
        settlement_id_in: settlementId,
      });

      if (csvError) throw csvError;

      setPreviewData(Array.isArray(csvData) ? csvData : []);
      setPreviewModalOpen(true);

      // Refresh settlements history immediately after successful creation
      await fetchSettlementsHistory();

      // Show success message
      toast({
        title: 'Settlement Created Successfully',
        description: `Settlement ${settlementId} has been created and CSV data is ready for download.`,
      });

    } catch (error) {
      console.error('Error generating preview:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate settlement preview',
        variant: 'destructive',
      });
    }
  };

  // Finalize settlement and download CSV
  const finalizeSettlement = () => {
    if (previewData.length === 0) return;

    // Convert to CSV and download
    const csvContent = convertToCSV(previewData);
    downloadCSV(csvContent, `payout_${Date.now()}.csv`);

    toast({
      title: 'Success',
      description: 'Settlement processed successfully and CSV downloaded',
    });

    setPreviewModalOpen(false);
    setPayoutData([]);
    fetchSettlementsHistory();
  };

  // Helper functions for CSV
  const convertToCSV = (data: any[]) => {
    if (!data || data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row => headers.map(header => `"${row[header] || ''}"`).join(','))
    ];

    return csvRows.join('\n');
  };

  const downloadCSV = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Check if driver has deductions available
  const hasOpenDeductions = (driver: PayoutData) => {
    return driver.open_deductions && driver.open_deductions.length > 0;
  };

  // Reset errors when payoutData changes
  useEffect(() => {
    setDeductionErrors({});
  }, [payoutData]);

  useEffect(() => {
    fetchSettlementsHistory();
  }, []);

  // Since we're filtering at RPC level, we can use payoutData directly
  const filteredPayoutData = payoutData;

  if (enumsLoading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Staff Payouts</h1>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="mb-6 border-b border-gray-200 flex gap-8 bg-transparent px-0">
          <TabsTrigger
            value="generate"
            className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'generate' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}
          >
            Generate New Payout
          </TabsTrigger>
          <TabsTrigger
            value="history"
            className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'history' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}
          >
            Settlements History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="generate" className="space-y-6">
          {/* Payout Details Card */}
          <Card className="shadow-sm border-gray-100">
            <CardHeader className="bg-gray-50/50">
              <CardTitle>Payout Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Payout Type</label>
                  <Select value={payoutType} onValueChange={(value) => setPayoutType(value as PayoutType)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select payout type" />
                    </SelectTrigger>
                    <SelectContent>
                      {enums.dpay_settlement_type_enum?.map(type => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Staff Type</label>
                  <Select value={staffTypeFilter} onValueChange={(value) => setStaffTypeFilter(value as 'Driver' | 'Helper')}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select staff type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Driver">Drivers</SelectItem>
                      <SelectItem value="Helper">Helpers</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Start Date</label>
                  <DatePicker
                    date={startDate}
                    setDate={setStartDate}
                    placeholderText="Select start date"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">End Date</label>
                  <DatePicker
                    date={endDate}
                    setDate={setEndDate}
                    placeholderText="Select end date"
                  />
                </div>
                <div className="flex items-end">
                  <Button onClick={fetchPayoutData} disabled={loading} className="w-full">
                    {loading ? 'Loading...' : 'Fetch Ledgers'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Hierarchical Payout Table */}
          {payoutData.length > 0 && (
            <Card className="shadow-sm border-gray-100">
              <CardHeader className="flex flex-row items-center justify-between bg-gray-50/50">
                <CardTitle>Payout Workspace</CardTitle>
                <div className="space-x-2 flex items-center">
                  <div className="flex items-center gap-2 mr-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleAllDrivers(true)}
                      className="text-xs h-8"
                    >
                      Select All
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleAllDrivers(false)}
                      className="text-xs h-8"
                    >
                      Deselect All
                    </Button>
                    <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                      {payoutData.filter(driver => {
                        return driver.pair_earnings.some(pair => {
                          const fullPairKey = `${driver.staff_id}-${pair.pair_key}`;
                          return selectedTransactions[fullPairKey] && selectedTransactions[fullPairKey].size > 0;
                        });
                      }).length} staff selected
                    </Badge>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Total Amount: ₹{payoutData
                        .filter(driver => {
                          return driver.pair_earnings.some(pair => {
                            const fullPairKey = `${driver.staff_id}-${pair.pair_key}`;
                            return selectedTransactions[fullPairKey] && selectedTransactions[fullPairKey].size > 0;
                          });
                        })
                        .reduce((sum, driver) => sum + Number(calculateDriverTotals(driver).netPayable || 0), 0)
                        .toFixed(2)}
                    </Badge>
                  </div>
                  <Button
                    variant="outline"
                    onClick={generatePreviewData}
                    className="gap-2"
                    disabled={Object.values(selectedTransactions).reduce((total, set) => total + set.size, 0) === 0}
                  >
                    <Eye className="w-4 h-4" />
                    Preview & Finalize
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto overflow-y-hidden">
                  <Table className="min-w-full">
                    <TableHeader>
                      <TableRow className="bg-gray-50/80">
                        <TableHead>Staff Name</TableHead>
                        <TableHead className="pl-2">Total Earnings</TableHead>
                        <TableHead className="pl-2">Selected Earnings</TableHead>
                        <TableHead className="pl-2">Total Applied Deductions</TableHead>
                        <TableHead className="pl-2">Net Payable</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payoutData.map(driver => {
                        const totals = calculateDriverTotals(driver);
                        const isExpanded = expandedDrivers.has(driver.staff_id);
                        const isSelected = selectedDrivers.has(driver.staff_id);
                        const { advances, penalties } = groupDeductionsByType(driver);
                        const totalPendingAdvances = calculateTotalPendingByType(advances);
                        const totalPendingPenalties = calculateTotalPendingByType(penalties);

                        return (
                          <React.Fragment key={driver.staff_id}>
                            {/* Driver Summary Row */}
                            <TableRow className={`hover:bg-gray-50/50 transition-colors ${isSelected ? 'bg-blue-50/50' : ''}`}>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Checkbox
                                    checked={isSelected}
                                    onCheckedChange={() => toggleDriverSelection(driver.staff_id)}
                                    className="data-[state=checked]:bg-blue-600"
                                  />
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => toggleDriverExpansion(driver.staff_id)}
                                    className="rounded-full p-1 h-6 w-6"
                                  >
                                    {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                  </Button>
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => handleDriverClick(driver)}
                                      className="text-blue-600 hover:underline font-medium"
                                    >
                                      {driver.staff_name}
                                    </button>
                                    <Badge variant="secondary" className={driver.staff_type === 'Driver' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}>
                                      {driver.staff_type}
                                    </Badge>
                                  </div>
                                  {hasOpenDeductions(driver) && (
                                    <Badge variant="outline" className="ml-2 text-amber-600 border-amber-200 bg-amber-50">
                                      <AlertCircle className="w-3 h-3 mr-1" /> Pending Deductions
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="pl-2">₹{totals.grossEarnings.toFixed(2)}</TableCell>
                              <TableCell className="font-medium text-blue-600 pl-2">₹{totals.selectedEarnings.toFixed(2)}</TableCell>
                              <TableCell className="pl-2">₹{totals.totalDeductions.toFixed(2)}</TableCell>
                              <TableCell className="font-medium pl-2">₹{totals.netPayable.toFixed(2)}</TableCell>
                            </TableRow>

                            {/* Expanded Section with Deduction Summary and Service Pairs */}
                            {isExpanded && (
                              <>
                                {/* Pending Deductions Summary */}
                                {hasOpenDeductions(driver) && (
                                  <TableRow className="border-l-4 border-amber-100 bg-amber-50/30">
                                    <TableCell colSpan={5} className="py-2">
                                      <div className="pl-10 grid grid-cols-2 gap-4">
                                        <div className="flex items-center gap-2">
                                          <div className="text-sm font-medium">Pending Advances:</div>
                                          <div className="text-sm text-red-600 font-semibold">₹{totalPendingAdvances.toFixed(2)}</div>
                                          <Badge variant="outline" className="ml-1 text-xs">
                                            {advances.length} item{advances.length !== 1 ? 's' : ''}
                                          </Badge>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <div className="text-sm font-medium">Pending Penalties:</div>
                                          <div className="text-sm text-red-600 font-semibold">₹{totalPendingPenalties.toFixed(2)}</div>
                                          <Badge variant="outline" className="ml-1 text-xs">
                                            {penalties.length} item{penalties.length !== 1 ? 's' : ''}
                                          </Badge>
                                        </div>
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                )}

                                {/* Service Pair Headers */}
                                <TableRow className="border-l-4 border-blue-200 bg-blue-50/50">
                                  <TableCell className="text-xs font-semibold text-blue-700">Service ID</TableCell>
                                  <TableCell className="text-xs font-semibold text-blue-700">Total Earnings</TableCell>
                                  <TableCell className="text-xs font-semibold text-blue-700">Selected Earnings</TableCell>
                                  <TableCell className="text-xs font-semibold text-blue-700">Deductions</TableCell>
                                  <TableCell className="text-xs font-semibold text-blue-700">Net Payable</TableCell>
                                </TableRow>

                                {/* Service Pair Sub-rows */}
                                {driver.pair_earnings.map(pair => {
                                  const isPairExpanded = expandedPairKeys.has(`${driver.staff_id}-${pair.pair_key}`);
                                  const fullPairKey = `${driver.staff_id}-${pair.pair_key}`;
                                  const selectedTransactionsForPair = selectedTransactions[fullPairKey] || new Set();
                                  const selectedPairEarnings = pair.settled_earnings
                                    .filter(transaction => selectedTransactionsForPair.has(transaction.transaction_id))
                                    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);
                                  return (
                                    <React.Fragment key={`${driver.staff_id}-${pair.pair_key}`}>
                                      <TableRow className="border-l-4 border-gray-100 bg-gray-50/30">
                                        <TableCell className="pl-12">
                                          <div className="flex items-center gap-2">
                                            <Checkbox
                                              checked={isPairKeySelected(driver.staff_id, pair.pair_key)}
                                              onCheckedChange={() => togglePairKeySelection(driver.staff_id, pair.pair_key)}
                                              className="data-[state=checked]:bg-blue-600"
                                            />
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              onClick={() => togglePairKeyExpansion(`${driver.staff_id}-${pair.pair_key}`)}
                                              className="rounded-full p-1 h-6 w-6"
                                            >
                                              {isPairExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                            </Button>
                                            <span className="text-muted-foreground cursor-pointer hover:text-blue-600"
                                              onClick={() => togglePairKeyExpansion(`${driver.staff_id}-${pair.pair_key}`)}>
                                              {pair.pair_key}
                                            </span>
                                          </div>
                                        </TableCell>
                                        <TableCell>₹{pair.gross_earnings.toFixed(2)}</TableCell>
                                        <TableCell className="font-medium text-blue-600">₹{selectedPairEarnings.toFixed(2)}</TableCell>
                                        <TableCell>
                                          <div className="flex flex-col gap-2">
                                            <div className="flex items-center gap-2">
                                              <div className="relative">
                                                <Input
                                                  type="number"
                                                  placeholder="Deduct Advance"
                                                  className={`w-32 h-8 ${deductionErrors[driver.staff_id]?.[`${pair.pair_key}_advance`] ? 'border-red-500 focus:ring-red-500' : ''}`}
                                                  disabled={!hasOpenDeductions(driver) || advances.length === 0}
                                                  value={deductionInputs[driver.staff_id]?.[`${pair.pair_key}_advance`] || ''}
                                                  onChange={(e) => handleDeductionChange(
                                                    driver.staff_id,
                                                    pair.pair_key,
                                                    'advance',
                                                    parseFloat(e.target.value) || 0
                                                  )}
                                                />
                                                {deductionErrors[driver.staff_id]?.[`${pair.pair_key}_advance`] && (
                                                  <div className="absolute top-full left-0 mt-1 text-xs text-red-500 flex items-center gap-1 whitespace-nowrap bg-white py-0.5 px-1 rounded border border-red-100 shadow-sm z-10">
                                                    <AlertTriangle className="w-3 h-3" />
                                                    {deductionErrors[driver.staff_id][`${pair.pair_key}_advance`]}
                                                  </div>
                                                )}
                                              </div>
                                              <div className="relative">
                                                <Input
                                                  type="number"
                                                  placeholder="Deduct Penalty"
                                                  className={`w-32 h-8 ${deductionErrors[driver.staff_id]?.[`${pair.pair_key}_penalty`] ? 'border-red-500 focus:ring-red-500' : ''}`}
                                                  disabled={!hasOpenDeductions(driver) || penalties.length === 0}
                                                  value={deductionInputs[driver.staff_id]?.[`${pair.pair_key}_penalty`] || ''}
                                                  onChange={(e) => handleDeductionChange(
                                                    driver.staff_id,
                                                    pair.pair_key,
                                                    'penalty',
                                                    parseFloat(e.target.value) || 0
                                                  )}
                                                />
                                                {deductionErrors[driver.staff_id]?.[`${pair.pair_key}_penalty`] && (
                                                  <div className="absolute top-full left-0 mt-1 text-xs text-red-500 flex items-center gap-1 whitespace-nowrap bg-white py-0.5 px-1 rounded border border-red-100 shadow-sm z-10">
                                                    <AlertTriangle className="w-3 h-3" />
                                                    {deductionErrors[driver.staff_id][`${pair.pair_key}_penalty`]}
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        </TableCell>
                                        <TableCell className="font-medium">₹{calculatePairNetPayable(driver, pair).toFixed(2)}</TableCell>
                                      </TableRow>

                                      {/* Transaction Headers */}
                                      {isPairExpanded && (
                                        <TableRow className="border-l-4 border-green-200 bg-green-50/50">
                                          
                                          <TableCell className="text-xs font-semibold text-green-700">Date</TableCell>
                                          <TableCell className="text-xs font-semibold text-green-700">Service ID</TableCell>
                                          <TableCell className="text-xs font-semibold text-green-700">Vehicle No</TableCell>
                                          <TableCell className="text-xs font-semibold text-green-700">Amount</TableCell>
                                          <TableCell className="text-xs font-semibold text-green-700">Trip Status</TableCell>
                                          <TableCell className="text-xs font-semibold text-green-700">Transaction Type</TableCell>
                                        </TableRow>
                                      )}

                                      {/* Transaction Details Sub-rows */}
                                      {isPairExpanded && pair.settled_earnings.map(transaction => (
                                        <TableRow key={`${driver.staff_id}-${pair.pair_key}-${transaction.transaction_id}`}
                                          className="border-l-4 border-blue-100 bg-blue-50/20 hover:bg-blue-50/40 transition-colors">
                                          <TableCell className="pl-24">
                                            <div className="flex items-center gap-2">
                                              <Checkbox
                                                checked={selectedTransactions[`${driver.staff_id}-${pair.pair_key}`]?.has(transaction.transaction_id) || false}
                                                onCheckedChange={() => toggleTransactionSelection(driver.staff_id, pair.pair_key, transaction.transaction_id)}
                                                className="data-[state=checked]:bg-blue-600"
                                              />
                                              <span className="text-xs text-muted-foreground">
                                                {new Date(transaction.transaction_date).toLocaleDateString('en-US', {
                                                  month: 'short',
                                                  day: '2-digit',
                                                  year: 'numeric'
                                                })}
                                              </span>
                                            </div>
                                          </TableCell>
                                          <TableCell className="pl-4 min-w-[100px]">
                                            <span className="text-xs font-mono text-blue-600 font-medium">
                                              {pair.pair_key}
                                            </span>
                                          </TableCell>
                                          <TableCell className="pl-4 min-w-[120px]">
                                            <span className="text-xs text-muted-foreground font-medium">
                                              {transaction.vehicle_number || 'N/A'}
                                            </span>
                                          </TableCell>
                                          <TableCell className="pl-4 min-w-[100px]">
                                            <span className="text-xs font-semibold text-green-600">
                                              ₹{transaction.amount ? Number(transaction.amount).toFixed(2) : '0.00'}
                                            </span>
                                          </TableCell>
                                          <TableCell className="pl-4 min-w-[100px]">
                                            <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-700 font-medium">
                                              {transaction.trip_status || 'Completed'}
                                            </span>
                                          </TableCell>
                                          <TableCell className="pl-4 min-w-[140px]">
                                            <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800 font-medium">
                                              {transaction.transaction_type || 'N/A'}
                                            </span>
                                          </TableCell>
                                        </TableRow>
                                      ))}
                                    </React.Fragment>
                                  );
                                })}
                              </>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
                {hasValidationErrors() && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Please correct the deduction amounts that exceed available balances before proceeding.
                  </div>
                )}
                {Object.values(selectedTransactions).reduce((total, set) => total + set.size, 0) === 0 && (
                  <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md text-blue-700 text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    Please select at least one transaction to proceed with settlement.
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* No Data Message */}
          {payoutData.length === 0 && !loading && (
            <Card className="shadow-sm border-gray-100">
              <CardContent className="p-8 text-center text-muted-foreground">
                No drivers found for the selected period and payout type. Please adjust your filters and try again.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-6">
          <Card className="shadow-sm border-gray-100">
            <CardHeader className="bg-gray-50/50 flex flex-row items-center justify-between">
              <CardTitle>Settlements History</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchSettlementsHistory}
                disabled={historyLoading}
                className="gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} />
                {historyLoading ? 'Refreshing...' : 'Refresh'}
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50/80">
                      <TableHead>Settlement ID</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Staff Type</TableHead>
                      <TableHead>Total Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Processed By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historyLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8">
                          <div className="flex items-center justify-center gap-2">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                            Loading settlements history...
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : settlementsHistory.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                          No settlements found
                        </TableCell>
                      </TableRow>
                    ) : (
                      settlementsHistory.map(settlement => (
                        <TableRow key={settlement.settlement_id} className="hover:bg-gray-50/50 transition-colors">
                          <TableCell>
                            <Link
                              to={`/drivers/payouts/${settlement.settlement_id}`}
                              className="text-blue-600 hover:underline font-medium"
                            >
                              {settlement.settlement_id.slice(0, 8)}...
                            </Link>
                          </TableCell>
                          <TableCell>{format(new Date(settlement.settlement_date), 'dd MMM yyyy')}</TableCell>
                          <TableCell>{settlement.settlement_type}</TableCell>
                          <TableCell>
                            <Badge variant={settlement.staff_type === 'Driver' ? 'default' : 'secondary'}>
                              {settlement.staff_type}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium">₹{settlement.total_amount.toFixed(2)}</TableCell>
                          <TableCell>
                            <Badge variant={settlement.status === 'Generated' ? 'default' : 'secondary'} className="bg-green-100 text-green-800 hover:bg-green-200">
                              {settlement.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{settlement.processed_by_admin_id || 'System'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Driver Details Sidebar */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent className="w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{selectedDriver?.staff_name} - Settlement Details</SheetTitle>
          </SheetHeader>

          {driverDetails && (
            <div className="mt-6 space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-4">
                <Card className="shadow-sm border-gray-100">
                  <CardContent className="p-4">
                    <div className="text-sm text-muted-foreground">Gross Earnings</div>
                    <div className="text-2xl font-bold text-green-600">
                      ₹{driverDetails.earnings.reduce((sum, e) => sum + e.amount, 0).toFixed(2)}
                    </div>
                  </CardContent>
                </Card>
                <Card className="shadow-sm border-gray-100">
                  <CardContent className="p-4">
                    <div className="text-sm text-muted-foreground">Open Debits</div>
                    <div className="text-2xl font-bold text-red-600">
                      ₹{driverDetails.deductions ? Math.abs(driverDetails.deductions.reduce((sum, d) => sum + d.remaining_balance, 0)).toFixed(2) : '0.00'}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Earnings and Deductions Tabs */}
              <Tabs defaultValue="earnings" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="earnings">Earnings</TabsTrigger>
                  <TabsTrigger value="debits">Open Debits</TabsTrigger>
                </TabsList>

                <TabsContent value="earnings" className="space-y-4 pt-4">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gray-50/80">
                          <TableHead>Date</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {driverDetails.earnings.map(earning => (
                          <TableRow key={earning.transaction_id} className="hover:bg-gray-50/50 transition-colors">
                            <TableCell>{format(new Date(earning.tripDate), 'dd MMM')}</TableCell>
                            <TableCell>
                              <div>
                                {earning.transaction_type}
                                {earning.service_id && <div className="text-xs text-muted-foreground">{earning.service_id}</div>}
                              </div>
                            </TableCell>
                            <TableCell className="font-medium text-green-600">₹{earning.amount.toFixed(2)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>

                <TabsContent value="debits" className="space-y-4 pt-4">
                  {driverDetails.deductions && driverDetails.deductions.length > 0 ? (
                    <div className="space-y-2">
                      {driverDetails.deductions.map(deduction => (
                        <Card key={deduction.transaction_id} className="shadow-sm border-gray-100 hover:border-gray-200 transition-colors">
                          <CardContent className="p-4">
                            <div className="flex justify-between items-start">
                              <div>
                                <div className="font-medium">{deduction.transaction_type}</div>
                                <div className="text-sm text-muted-foreground">{deduction.notes}</div>
                                <div className="text-xs text-muted-foreground">
                                  {format(new Date(deduction.transaction_date), 'dd MMM yyyy')}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-medium text-red-600">₹{Math.abs(deduction.remaining_balance).toFixed(2)}</div>
                                <div className="text-xs text-muted-foreground">Remaining</div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      No open advances or penalties.
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Preview Modal */}
      <Dialog open={previewModalOpen} onOpenChange={setPreviewModalOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Settlement Preview</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="overflow-x-auto max-h-96">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50/80">
                    <TableHead>Net Amount</TableHead>
                    <TableHead>Driver Name</TableHead>
                    <TableHead>IFSC Code</TableHead>
                    <TableHead>Bank Account</TableHead>
                    <TableHead>Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewData.map((item, index) => (
                    <TableRow key={index} className="hover:bg-gray-50/50 transition-colors">
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell className="font-medium text-green-600">₹{item.amount.toFixed(2)}</TableCell>
                      <TableCell>{item.bank_account_number}</TableCell>
                      <TableCell>{item.ifsc_code}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.remarks}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end">
              <Button onClick={finalizeSettlement} className="flex items-center gap-2 bg-green-600 hover:bg-green-700">
                <Download className="w-4 h-4" />
                Settle Transactions & Download CSV
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default GeneratePayoutsPage;
