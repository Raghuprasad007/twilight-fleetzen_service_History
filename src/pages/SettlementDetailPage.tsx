
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronRight, Download, AlertCircle, AlertTriangle, ArrowLeft } from 'lucide-react';
import StaffForm from '@/components/staff/StaffForm';
import DriverForm from '@/components/drivers/DriverForm';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import type { SettlementData, DriverPayout, DriverBreakdown } from '@/types/settlement';
import type { Database } from '@/integrations/supabase/types';

type DriverRow = Database['public']['Tables']['drivers']['Row'];

const SettlementDetailPage = () => {
  const { settlement_id } = useParams();
  const navigate = useNavigate();
  const [settlementData, setSettlementData] = useState<SettlementData | null>(null);
  const [expandedDrivers, setExpandedDrivers] = useState<Set<string>>(new Set());
  const [expandedPairKeys, setExpandedPairKeys] = useState<Set<string>>(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<DriverPayout | null>(null);
  const [driverBreakdown, setDriverBreakdown] = useState<DriverBreakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [bankAccountMap, setBankAccountMap] = useState<Record<string, string | null>>({});
  const [driverFormOpen, setDriverFormOpen] = useState(false);
  const [selectedDriverForEdit, setSelectedDriverForEdit] = useState<DriverRow | null>(null);
  const [helperFormOpen, setHelperFormOpen] = useState(false);
  const [selectedHelperForEdit, setSelectedHelperForEdit] = useState<any>(null);

  // Fetch settlement summary on page load
  useEffect(() => {
    if (!settlement_id) return;
    
    fetchSettlementSummary();
  }, [settlement_id]);

  // Fetch bank account numbers for staff in this settlement (same behavior as GeneratePayoutsPage)
  useEffect(() => {
    const fetchBankAccounts = async () => {
      if (!settlementData?.driver_payouts || settlementData.driver_payouts.length === 0) return;

      try {
        const staffIds = settlementData.driver_payouts.map(s => s.staff_id);
        const drivers = settlementData.driver_payouts.filter(s => s.staff_type === 'Driver').map(s => s.staff_id);
        const helpers = settlementData.driver_payouts.filter(s => s.staff_type === 'Helper').map(s => s.staff_id);

        const map: Record<string, string | null> = {};
        staffIds.forEach(id => { map[id] = null; });

        if (drivers.length > 0) {
          const { data: driversData } = await supabase
            .from('drivers')
            .select('driver_id, bank_account_number')
            .in('driver_id', drivers);

          driversData?.forEach((d: any) => {
            map[d.driver_id] = d.bank_account_number;
          });
        }

        if (helpers.length > 0) {
          const { data: helpersData } = await supabase
            .from('helpers')
            .select('helper_id, bank_account_number')
            .in('helper_id', helpers);

          helpersData?.forEach((h: any) => {
            map[h.helper_id] = h.bank_account_number;
          });
        }

        setBankAccountMap(map);
      } catch (e) {
        // Non-blocking: if this fails, we just won't show the missing-bank hint
        console.error('Error fetching bank account numbers:', e);
      }
    };

    fetchBankAccounts();
  }, [settlementData]);

  const fetchSettlementSummary = async () => {
    if (!settlement_id) return;

    setLoading(true);
    setError(null);
    
    try {
      const { data, error } = await supabase.rpc('get_settlement_summary', {
        settlement_id_in: settlement_id,
      });

      if (error) throw error;

      if (!data) {
        setError('Settlement not found');
        return;
      }

      setSettlementData(data as unknown as SettlementData);
    } catch (error) {
      console.error('Error fetching settlement summary:', error);
      setError('Failed to load settlement data');
      toast({
        title: 'Error',
        description: 'Failed to load settlement data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch driver breakdown when sidebar opens
  const fetchDriverBreakdown = async (driver: DriverPayout) => {
    if (!settlement_id) return;

    setBreakdownLoading(true);
    
    try {
      const { data, error } = await supabase.rpc('get_staff_settlement_breakdown', {
        settlement_id_in: settlement_id,
        staff_id_in: driver.staff_id,
        staff_type_in: driver.staff_type,
      });

      if (error) throw error;
      
      setDriverBreakdown(Array.isArray(data) ? (data as unknown as DriverBreakdown) : []);
    } catch (error) {
      console.error('Error fetching driver breakdown:', error);
      toast({
        title: 'Error',
        description: 'Failed to load driver breakdown',
        variant: 'destructive',
      });
    } finally {
      setBreakdownLoading(false);
    }
  };

  // Handle driver name click
  const handleDriverClick = async (driver: DriverPayout) => {
    setSelectedDriver(driver);
    await fetchDriverBreakdown(driver);
    setSidebarOpen(true);
  };

  // Handle bank account alert click - open edit form (same behavior as GeneratePayoutsPage)
  const handleBankAccountAlertClick = async (staffId: string, staffType: 'Driver' | 'Helper') => {
    try {
      if (staffType === 'Driver') {
        const { data, error } = await supabase
          .from('drivers')
          .select('*')
          .eq('driver_id', staffId)
          .single();
        if (error) throw error;
        setSelectedDriverForEdit(data as DriverRow);
        setDriverFormOpen(true);
      } else {
        const { data, error } = await supabase
          .from('helpers')
          .select('*')
          .eq('helper_id', staffId)
          .single();
        if (error) throw error;
        setSelectedHelperForEdit({ ...data, staff_type: 'Helper' as const });
        setHelperFormOpen(true);
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: `Failed to load staff details: ${error.message}`,
        variant: 'destructive',
      });
    }
  };

  // Toggle staff expansion and load breakdown data
  const toggleDriverExpansion = async (staffId: string) => {
    const newExpanded = new Set(expandedDrivers);
    if (newExpanded.has(staffId)) {
      newExpanded.delete(staffId);
    } else {
      newExpanded.add(staffId);
      // Load breakdown data when expanding
      const staff = settlementData?.driver_payouts?.find(d => d.staff_id === staffId);
      if (staff && !driverBreakdown) {
        await fetchDriverBreakdown(staff);
      }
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

  // Download CSV function
  const downloadCSV = async () => {
    if (!settlement_id) return;

    try {
      const { data, error } = await supabase.rpc('get_settlement_csv_data', {
        settlement_id_in: settlement_id,
      });

      if (error) throw error;

      if (!data || !Array.isArray(data) || data.length === 0) {
        toast({
          title: 'No Data',
          description: 'No CSV data available for this settlement',
        });
        return;
      }

      // Convert to CSV and download
      const headers = Object.keys(data[0]);
      const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(header => `"${row[header] || ''}"`).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `settlement_${settlement_id}_${Date.now()}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: 'Success',
        description: 'CSV file downloaded successfully',
      });
    } catch (error) {
      console.error('Error downloading CSV:', error);
      toast({
        title: 'Error',
        description: 'Failed to download CSV file',
        variant: 'destructive',
      });
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex justify-center items-center h-64">
          <div className="text-muted-foreground">Loading settlement details...</div>
        </div>
      </div>
    );
  }

  if (error || !settlementData) {
    return (
      <div className="p-6 space-y-6">
        <Card>
          <CardContent className="p-8 text-center">
            <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Settlement Not Found</h2>
            <p className="text-muted-foreground">{error || 'The requested settlement could not be found.'}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { summary, driver_payouts } = settlementData;

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            onClick={() => navigate('/drivers/payouts?tab=history')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            
          </Button>
          <h1 className="text-3xl font-bold">Settlement Details</h1>
        </div>
        <Button onClick={downloadCSV} className="flex items-center gap-2">
          <Download className="w-4 h-4" />
          Download CSV Again
        </Button>
      </div>

      {/* Settlement Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Settlement {settlement_id?.slice(0, 8)}...</span>
            <Badge variant={summary.status === 'Generated' ? 'default' : 'secondary'}>
              {summary.status}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <div className="text-sm text-muted-foreground">Settlement Type</div>
            <div className="font-medium">{summary.settlement_type}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Settlement Date</div>
            <div className="font-medium">{format(new Date(summary.settlement_date), 'dd MMM yyyy, HH:mm')}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Total Amount</div>
            <div className="font-medium text-green-600">₹{summary.total_amount.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Processed By</div>
            <div className="font-medium">{summary.processed_by_admin_id}</div>
          </div>
          {summary.remarks && (
            <div className="md:col-span-2 lg:col-span-4">
              <div className="text-sm text-muted-foreground">Remarks</div>
              <div className="font-medium">{summary.remarks}</div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Staff Payouts - Enhanced UI similar to Payout Workspace */}
      <Card className="shadow-sm border-gray-100">
        <CardHeader className="flex flex-row items-center justify-between bg-gray-50/50">
          <CardTitle>Staff Payouts</CardTitle>
          <div className="space-x-2 flex items-center">
            <div className="flex items-center gap-2 mr-4">
              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                {driver_payouts?.length || 0} staff members
              </Badge>
              <Badge variant="secondary" className="bg-green-100 text-green-800">
                ₹{summary.total_amount.toFixed(2)} total
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto overflow-y-hidden">
            <Table className="min-w-full">
              <TableHeader>
                <TableRow className="bg-gray-50/80">
                  <TableHead>Staff Name</TableHead>
                  <TableHead>Gross Earnings</TableHead>
                  <TableHead>Total Deductions</TableHead>
                  <TableHead>Net Payable</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {driver_payouts && driver_payouts.length > 0 ? driver_payouts.map(staff => {
                  const isExpanded = expandedDrivers.has(staff.staff_id);
                  const pairPayouts = staff.payout_details?.pair_payouts || [];
                  const totalGrossEarnings = pairPayouts.reduce((sum, pair) => sum + pair.gross_earnings, 0);
                  const totalDeductions = pairPayouts.reduce((sum, pair) => sum + pair.advance_deducted + pair.penalty_deducted, 0);
                  const bankAccount = bankAccountMap[staff.staff_id];
                  
                  return (
                    <React.Fragment key={staff.staff_id}>
                      {/* Staff Summary Row */}
                      <TableRow className="hover:bg-gray-50/50 transition-colors">
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleDriverExpansion(staff.staff_id)}
                              className="rounded-full p-1 h-6 w-6"
                            >
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </Button>
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleDriverClick(staff)}
                                  className="text-blue-600 hover:underline font-medium"
                                >
                                  {staff.staff_name}
                                </button>
                                <Badge variant={staff.staff_type === 'Driver' ? 'default' : 'secondary'}>
                                  {staff.staff_type}
                                </Badge>
                              </div>
                              {(!bankAccount || bankAccount.trim() === '') && (
                                <button
                                  onClick={() => handleBankAccountAlertClick(staff.staff_id, staff.staff_type)}
                                  className="flex items-center gap-1 text-xs text-amber-600 hover:text-amber-700 hover:underline"
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>Bank account number missing - Click to add</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>₹{totalGrossEarnings.toFixed(2)}</TableCell>
                        <TableCell>₹{totalDeductions.toFixed(2)}</TableCell>
                        <TableCell className="font-medium">₹{(staff.payout_details?.total_net_paid || 0).toFixed(2)}</TableCell>
                      </TableRow>

                      {/* Expanded Section with Service Pairs */}
                      {isExpanded && (
                        <>
                          {/* Service Pair Sub-rows */}
                          {pairPayouts.map(pair => {
                            const isPairExpanded = expandedPairKeys.has(`${staff.staff_id}-${pair.pair_key}`);
                            const pairBreakdown = driverBreakdown?.find(breakdown => breakdown.pair_key === pair.pair_key);
                            
                            return (
                              <React.Fragment key={`${staff.staff_id}-${pair.pair_key}`}>
                                <TableRow className="border-l-4 border-gray-100 bg-gray-50/30">
                                  <TableCell className="pl-12">
                                    <div className="flex items-center gap-2">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => togglePairKeyExpansion(`${staff.staff_id}-${pair.pair_key}`)}
                                        className="rounded-full p-1 h-6 w-6"
                                      >
                                        {isPairExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                      </Button>
                                      <span className="text-muted-foreground cursor-pointer hover:text-blue-600"
                                            onClick={() => togglePairKeyExpansion(`${staff.staff_id}-${pair.pair_key}`)}>
                                        {pair.pair_key}
                                      </span>
                                    </div>
                                  </TableCell>
                                  <TableCell>₹{pair.gross_earnings.toFixed(2)}</TableCell>
                                  <TableCell>
                                    <div className="flex flex-col gap-1">
                                      {pair.advance_deducted > 0 && (
                                        <div className="text-xs text-red-600">
                                          Advance: ₹{pair.advance_deducted.toFixed(2)}
                                        </div>
                                      )}
                                      {pair.penalty_deducted > 0 && (
                                        <div className="text-xs text-red-600">
                                          Penalty: ₹{pair.penalty_deducted.toFixed(2)}
                                        </div>
                                      )}
                                      {pair.advance_deducted === 0 && pair.penalty_deducted === 0 && (
                                        <div className="text-xs text-muted-foreground">No deductions</div>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell className="font-medium">₹{pair.net_amount_paid.toFixed(2)}</TableCell>
                                </TableRow>

                                {/* Transaction Details Sub-rows */}
                                {isPairExpanded && pairBreakdown?.earnings_transactions && pairBreakdown.earnings_transactions.length > 0 && (
                                  <>
                                    {pairBreakdown.earnings_transactions.map((transaction, index) => (
                                      <TableRow key={`${staff.staff_id}-${pair.pair_key}-${index}`} 
                                                className="border-l-4 border-blue-100 bg-blue-50/20 hover:bg-blue-50/40 transition-colors">
                                        <TableCell className="pl-24">
                                          <span className="text-xs text-muted-foreground">
                                            {new Date(transaction.tripDate).toLocaleDateString('en-US', {
                                              month: 'short',
                                              day: '2-digit',
                                              year: 'numeric'
                                            })}
                                          </span>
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
                                            Completed
                                          </span>
                                        </TableCell>
                                        <TableCell className="pl-4 min-w-[140px]">
                                          <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800 font-medium">
                                            {transaction.type || 'N/A'}
                                          </span>
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </>
                      )}
                    </React.Fragment>
                  );
                }) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      No staff payouts available
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Driver Breakdown Sidebar */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{selectedDriver?.staff_name} - Detailed Breakdown</SheetTitle>
          </SheetHeader>
          
          {breakdownLoading ? (
            <div className="flex justify-center items-center h-64">
              <div className="text-muted-foreground">Loading breakdown...</div>
            </div>
          ) : driverBreakdown && Array.isArray(driverBreakdown) && driverBreakdown.length > 0 ? (
            <div className="mt-6">
              <Accordion type="multiple" className="w-full">
                {driverBreakdown.map((pair, index) => (
                  <AccordionItem key={pair.pair_key} value={`pair-${index}`}>
                    <AccordionTrigger className="text-left">
                      <div className="flex justify-between items-center w-full mr-4">
                        <span className="font-medium">{pair.pair_key}</span>
                        <span className="text-green-600 font-bold">₹{pair.net_amount_paid.toFixed(2)}</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-6">
                      {/* Earnings Table */}
                      <div>
                        <h4 className="font-medium mb-2 text-blue-600">Earnings</h4>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Date</TableHead>
                              <TableHead>Type</TableHead>
                              <TableHead>Trip/Vehicle</TableHead>
                              <TableHead>Amount</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {pair.earnings_transactions && Array.isArray(pair.earnings_transactions) && pair.earnings_transactions.length > 0 ? pair.earnings_transactions.map((earning, idx) => (
                              <TableRow key={idx}>
                                <TableCell>{format(new Date(earning.tripDate), 'dd MMM yyyy')}</TableCell>
                                <TableCell>{earning.type}</TableCell>
                                <TableCell>
                                  {earning.trip_id ? (
                                    <div>
                                      <div className="text-xs text-muted-foreground">{earning.trip_id}</div>
                                      <div className="text-xs">{earning.vehicle_number}</div>
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground">N/A</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-blue-600 font-medium">₹{earning.amount.toFixed(2)}</TableCell>
                              </TableRow>
                            )) : (
                              <TableRow>
                                <TableCell colSpan={4} className="text-center text-muted-foreground py-4">
                                  No earnings transactions available
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                        <div className="mt-2 p-2 bg-blue-50 rounded">
                          <div className="flex justify-between items-center">
                            <span className="font-medium">Total Earnings:</span>
                            <span className="font-bold text-blue-600">₹{pair.total_earnings.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Deductions Table */}
                      <div>
                        <h4 className="font-medium mb-2 text-red-600">Deductions</h4>
                        {pair.deduction_transactions && pair.deduction_transactions.length > 0 ? (
                          <>
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Date</TableHead>
                                  <TableHead>Type</TableHead>
                                  <TableHead>Notes</TableHead>
                                  <TableHead>Amount</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {pair.deduction_transactions && Array.isArray(pair.deduction_transactions) && pair.deduction_transactions.length > 0 ? pair.deduction_transactions.map((deduction, idx) => (
                                  <TableRow key={idx}>
                                    <TableCell>{format(new Date(deduction.date), 'dd MMM yyyy')}</TableCell>
                                    <TableCell>{deduction.type}</TableCell>
                                    <TableCell>{deduction.notes || 'N/A'}</TableCell>
                                    <TableCell className="text-red-600 font-medium">₹{deduction.amount.toFixed(2)}</TableCell>
                                  </TableRow>
                                )) : (
                                  <TableRow>
                                    <TableCell colSpan={4} className="text-center text-muted-foreground py-4">
                                      No deduction transactions available
                                    </TableCell>
                                  </TableRow>
                                )}
                              </TableBody>
                            </Table>
                            <div className="mt-2 p-2 bg-red-50 rounded">
                              <div className="flex justify-between items-center">
                                <span className="font-medium">Total Deductions:</span>
                                <span className="font-bold text-red-600">₹{pair.total_deductions.toFixed(2)}</span>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="p-4 text-center text-muted-foreground bg-muted/20 rounded">
                            No deductions applied to this pair
                          </div>
                        )}
                      </div>

                      {/* Final Net Payout */}
                      <div className="p-4 bg-green-50 rounded border-2 border-green-200">
                        <div className="flex justify-between items-center">
                          <span className="text-lg font-semibold">Final Net Payout:</span>
                          <span className="text-xl font-bold text-green-600">₹{pair.net_amount_paid.toFixed(2)}</span>
                        </div>
                        <div className="text-sm text-muted-foreground mt-1">
                          (₹{pair.total_earnings.toFixed(2)} - ₹{pair.total_deductions.toFixed(2)})
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          ) : (
            <div className="flex justify-center items-center h-64">
              <div className="text-muted-foreground">No breakdown data available</div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Driver edit sheet (same UI as DriversListPage) */}
      <DriverForm
        isOpen={driverFormOpen}
        onOpenChange={setDriverFormOpen}
        driver={selectedDriverForEdit}
        focusField="bank_account_number"
      />

      {/* Helper edit sheet (same UI as HelpersListPage) */}
      <StaffForm
        isOpen={helperFormOpen}
        onOpenChange={setHelperFormOpen}
        staff={selectedHelperForEdit}
        staffType="Helper"
        focusField="bank_account_number"
      />
    </div>
  );
};

export default SettlementDetailPage;
