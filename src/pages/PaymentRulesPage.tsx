import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { toast } from '@/hooks/use-toast';
import RouteRuleForm from '@/components/payment-rules/RouteRuleForm';
import DriverRuleForm from '@/components/payment-rules/DriverRuleForm';

type RouteRule = {
  id: string;
  service_id: string;
  batta_amount: number;
  salary_component: number;
  halt_batta_amount: number;
  helper_batta_amount?: number;
  helper_salary_component?: number;
  helper_halt_batta_amount?: number;
  effective_from_date: string;
  status: 'Active' | 'Inactive';
  total_payment: number;
  services?: {
    service_name: string;
  };
};

type DriverRule = {
  id: string;
  staff_id: string;
  staff_name?: string; // Added to store the actual driver name
  service_ids?: string[];
  description: string;
  extra_amount: number;
  start_date: string;
  end_date?: string;
  status: 'Active' | 'Inactive';
  staff_type: 'Driver' | 'Helper';
};

const fetchRouteRules = async (): Promise<RouteRule[]> => {
  const { data, error } = await supabase
    .from('dpay_route_rules')
    .select(`
      *,
      services (service_name)
    `)
    .order('effective_from_date', { ascending: false });

  if (error) throw new Error(error.message);
  return data;
};

const fetchDriverRules = async (): Promise<DriverRule[]> => {
  console.log('Fetching driver rules...');
  
  // First, get all driver rules
  const { data: driverRules, error: rulesError } = await supabase
    .from('dpay_staff_rules')
    .select('*')
    .eq('staff_type', 'Driver')
    .order('start_date', { ascending: false });

  if (rulesError) throw new Error(rulesError.message);

  // Get all driver IDs from the rules
  const driverIds = driverRules?.map(rule => rule.staff_id) || [];
  
  // Fetch driver details
  const { data: drivers, error: driversError } = await supabase
    .from('drivers')
    .select('driver_id, full_name')
    .in('driver_id', driverIds);

  if (driversError) throw new Error(driversError.message);

  // Create a map of driver_id to full_name
  const driverNameMap = new Map(
    drivers?.map(driver => [driver.driver_id, driver.full_name]) || []
  );

  // Combine the data
  const enrichedRules = driverRules?.map(rule => ({
    ...rule,
    staff_name: driverNameMap.get(rule.staff_id) || rule.staff_id // fallback to staff_id if name not found
  })) || [];

  console.log('Driver rules data:', enrichedRules);
  return enrichedRules as DriverRule[];
};

const PaymentRulesPage = () => {
  const queryClient = useQueryClient();
  const [isRouteRuleFormOpen, setIsRouteRuleFormOpen] = useState(false);
  const [isDriverRuleFormOpen, setIsDriverRuleFormOpen] = useState(false);
  const [selectedRouteRule, setSelectedRouteRule] = useState<RouteRule | null>(null);
  const [selectedDriverRule, setSelectedDriverRule] = useState<DriverRule | null>(null);

  const { data: routeRules = [], isLoading: routeRulesLoading } = useQuery({
    queryKey: ['route_rules'],
    queryFn: fetchRouteRules,
  });

  const { data: driverRules = [], isLoading: driverRulesLoading } = useQuery({
    queryKey: ['driver_rules'],
    queryFn: fetchDriverRules,
  });

  const deleteRouteRuleMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('dpay_route_rules')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['route_rules'] });
      toast({ title: 'Success', description: 'Route rule deleted successfully' });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to delete route rule',
        variant: 'destructive'
      });
    },
  });

  const deleteDriverRuleMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('dpay_staff_rules')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver_rules'] });
      toast({ title: 'Success', description: 'Driver rule deleted successfully' });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to delete driver rule',
        variant: 'destructive'
      });
    },
  });

  const getStatusBadgeClassName = (status: 'Active' | 'Inactive') => {
    return status === 'Active'
      ? 'bg-green-100 text-green-800 hover:bg-green-200'
      : 'bg-red-100 text-red-800 hover:bg-red-200';
  };

  const handleEditRouteRule = (rule: RouteRule) => {
    setSelectedRouteRule(rule);
    setIsRouteRuleFormOpen(true);
  };

  const handleEditDriverRule = (rule: DriverRule) => {
    setSelectedDriverRule(rule);
    setIsDriverRuleFormOpen(true);
  };

  const handleAddRouteRule = () => {
    setSelectedRouteRule(null);
    setIsRouteRuleFormOpen(true);
  };

  const handleAddDriverRule = () => {
    setSelectedDriverRule(null);
    setIsDriverRuleFormOpen(true);
  };

  const handleRouteRuleFormClose = () => {
    setIsRouteRuleFormOpen(false);
    setSelectedRouteRule(null);
  };

  const handleDriverRuleFormClose = () => {
    setIsDriverRuleFormOpen(false);
    setSelectedDriverRule(null);
  };

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Payment Rules</h1>
          <p className="text-muted-foreground">Configure driver payment and bonus structures</p>
        </div>
      </div>

      <Tabs defaultValue="route-rules" className="space-y-6">
        <TabsList className="mb-6 border-b border-gray-200 flex gap-8 bg-transparent px-0">
          <TabsTrigger
            value="route-rules"
            className="pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all border-transparent text-muted-foreground 
             data-[state=active]:border-blue-600 hover:text-blue-700"
          >
            Route Payment Rules
          </TabsTrigger>

          <TabsTrigger
            value="driver-rules"
            className="pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all border-transparent text-muted-foreground 
             data-[state=active]:border-blue-600 hover:text-blue-700"
          >
            Driver-Specific Rules
          </TabsTrigger>

        </TabsList>



        {/* Tab 1: Route Payment Rules */}
        <TabsContent value="route-rules" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Route Payment Rules</CardTitle>
              <Button onClick={handleAddRouteRule}>
                <Plus className="mr-2 h-4 w-4" />
                Add New Route Rule
              </Button>
            </CardHeader>
            <CardContent>
              {routeRulesLoading ? (
                <div className="flex justify-center p-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service Name</TableHead>
                        <TableHead>Driver Batta</TableHead>
                        <TableHead>Driver Salary</TableHead>
                        <TableHead>Driver Halt Batta</TableHead>
                        <TableHead>Helper Batta</TableHead>
                        <TableHead>Helper Salary</TableHead>
                        <TableHead>Helper Halt Batta</TableHead>
                        <TableHead>Effective From</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {routeRules.map(rule => (
                        <TableRow key={rule.id}>
                          <TableCell>{rule.service_id}</TableCell>
                          <TableCell>₹{rule.batta_amount.toFixed(2)}</TableCell>
                          <TableCell>₹{rule.salary_component.toFixed(2)}</TableCell>
                          <TableCell>₹{rule.halt_batta_amount.toFixed(2)}</TableCell>
                          <TableCell>₹{(rule.helper_batta_amount || 0).toFixed(2)}</TableCell>
                          <TableCell>₹{(rule.helper_salary_component || 0).toFixed(2)}</TableCell>
                          <TableCell>₹{(rule.helper_halt_batta_amount || 0).toFixed(2)}</TableCell>
                          <TableCell>{format(new Date(rule.effective_from_date), 'dd/MM/yyyy', { locale: enUS })}</TableCell>
                          <TableCell>
                            <Badge className={getStatusBadgeClassName(rule.status)}>
                              {rule.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditRouteRule(rule)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteRouteRuleMutation.mutate(rule.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Driver-Specific Rules */}
        <TabsContent value="driver-rules" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Driver-Specific Rules</CardTitle>
              <Button onClick={handleAddDriverRule}>
                <Plus className="mr-2 h-4 w-4" />
                Add Driver-Specific Rule
              </Button>
            </CardHeader>
            <CardContent>
              {driverRulesLoading ? (
                <div className="flex justify-center p-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Driver Name</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Extra Amount</TableHead>
                        <TableHead>Applies to Routes</TableHead>
                        <TableHead>Start Date</TableHead>
                        <TableHead>End Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {driverRules.map(rule => (
                        <TableRow key={rule.id}>
                          <TableCell>{rule.staff_name || rule.staff_id}</TableCell>
                          <TableCell>{rule.description}</TableCell>
                          <TableCell>₹{rule.extra_amount.toFixed(2)}</TableCell>
                          <TableCell>{rule.service_ids ? `${rule.service_ids.length} Route(s)` : 'All Routes'}</TableCell>
                          <TableCell>{format(new Date(rule.start_date), 'dd/MM/yyyy', { locale: enUS })}</TableCell>
                          <TableCell>{rule.end_date ? format(new Date(rule.end_date), 'dd/MM/yyyy', { locale: enUS }) : '-'}</TableCell>
                          <TableCell>
                            <Badge className={getStatusBadgeClassName(rule.status)}>
                              {rule.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditDriverRule(rule)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteDriverRuleMutation.mutate(rule.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Route Rule Form */}
      <Sheet open={isRouteRuleFormOpen} onOpenChange={setIsRouteRuleFormOpen}>
        <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col">
          <RouteRuleForm
            rule={selectedRouteRule}
            onCancel={handleRouteRuleFormClose}
            onSuccess={handleRouteRuleFormClose}
          />
        </SheetContent>
      </Sheet>

      {/* Driver Rule Form */}
      <Sheet open={isDriverRuleFormOpen} onOpenChange={setIsDriverRuleFormOpen}>
        <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col">
          <DriverRuleForm
            rule={selectedDriverRule}
            onCancel={handleDriverRuleFormClose}
            onSuccess={handleDriverRuleFormClose}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default PaymentRulesPage;