import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { DatePicker } from '@/components/ui/date-picker';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const formSchema = z.object({
  service_id: z.string().min(1, 'Service is required'),
  effective_from_date: z.date({ required_error: 'Effective from date is required' }),
  batta_amount: z.number().min(0, 'Batta amount must be non-negative'),
  salary_component: z.number().min(0, 'Salary component must be non-negative'),
  halt_batta_amount: z.number().min(0, 'Halt batta amount must be non-negative'),
  helper_batta_amount: z.number().min(0, 'Helper batta amount must be non-negative'),
  helper_salary_component: z.number().min(0, 'Helper salary component must be non-negative'),
  helper_halt_batta_amount: z.number().min(0, 'Helper halt batta amount must be non-negative'),
  status: z.enum(['Active', 'Inactive']),
});

type FormData = z.infer<typeof formSchema>;

interface RouteRuleFormProps {
  rule?: any;
  onCancel: () => void;
  onSuccess: () => void;
}

const RouteRuleForm = ({ rule, onCancel, onSuccess }: RouteRuleFormProps) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serviceSearchOpen, setServiceSearchOpen] = useState(false);

  const { data: services = [] } = useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('services')
        .select('service_id, service_name')
        .eq('status', 'Active')
        .order('service_id');
      if (error) throw error;
      return data;
    },
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      service_id: '',
      effective_from_date: new Date(),
      batta_amount: 0,
      salary_component: 0,
      halt_batta_amount: 400,
      helper_batta_amount: 0,
      helper_salary_component: 0,
      helper_halt_batta_amount: 200,
      status: 'Active',
    },
  });

  useEffect(() => {
    if (rule) {
      form.reset({
        service_id: rule.service_id,
        effective_from_date: new Date(rule.effective_from_date),
        batta_amount: Number(rule.batta_amount),
        salary_component: Number(rule.salary_component),
        halt_batta_amount: Number(rule.halt_batta_amount),
        helper_batta_amount: Number(rule.helper_batta_amount || 0),
        helper_salary_component: Number(rule.helper_salary_component || 0),
        helper_halt_batta_amount: Number(rule.helper_halt_batta_amount || 200),
        status: rule.status,
      });
    } else {
      // Reset to default values when creating new rule
      form.reset({
        service_id: '',
        effective_from_date: new Date(),
        batta_amount: 0,
        salary_component: 0,
        halt_batta_amount: 400,
        helper_batta_amount: 0,
        helper_salary_component: 0,
        helper_halt_batta_amount: 200,
        status: 'Active',
      });
    }
  }, [rule, form]);

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const total_payment = data.batta_amount + data.salary_component;
      const { error } = await supabase
        .from('dpay_route_rules')
        .insert({
          service_id: data.service_id,
          effective_from_date: data.effective_from_date.toISOString().split('T')[0],
          batta_amount: data.batta_amount,
          salary_component: data.salary_component,
          halt_batta_amount: data.halt_batta_amount,
          helper_batta_amount: data.helper_batta_amount,
          helper_salary_component: data.helper_salary_component,
          helper_halt_batta_amount: data.helper_halt_batta_amount,
          total_payment: total_payment,
          status: data.status,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['route_rules'] });
      toast({ title: 'Success', description: 'Route rule created successfully' });
      onSuccess();
    },
    onError: (error) => {
      toast({ 
        title: 'Error', 
        description: error instanceof Error ? error.message : 'Failed to create route rule',
        variant: 'destructive' 
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const total_payment = data.batta_amount + data.salary_component;
      const helper_total_payment = data.helper_batta_amount + data.helper_salary_component;
      const { error } = await supabase
        .from('dpay_route_rules')
        .update({
          service_id: data.service_id,
          effective_from_date: data.effective_from_date.toISOString().split('T')[0],
          batta_amount: data.batta_amount,
          salary_component: data.salary_component,
          halt_batta_amount: data.halt_batta_amount,
          helper_batta_amount: data.helper_batta_amount,
          helper_salary_component: data.helper_salary_component,
          helper_halt_batta_amount: data.helper_halt_batta_amount,
          total_payment: total_payment,
          helper_total_payment: helper_total_payment,
          status: data.status,
        })
        .eq('id', rule.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['route_rules'] });
      toast({ title: 'Success', description: 'Route rule updated successfully' });
      onSuccess();
    },
    onError: (error) => {
      toast({ 
        title: 'Error', 
        description: error instanceof Error ? error.message : 'Failed to update route rule',
        variant: 'destructive' 
      });
    },
  });

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      if (rule) {
        await updateMutation.mutateAsync(data);
      } else {
        await createMutation.mutateAsync(data);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <SheetHeader className="px-6 py-4 border-b">
        <SheetTitle>{rule ? 'Edit Route Rule' : 'Add New Route Rule'}</SheetTitle>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <Form {...form}>
          <form key={rule?.id || 'new'} onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="service_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Service/Route *</FormLabel>
                  <Popover open={serviceSearchOpen} onOpenChange={setServiceSearchOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={serviceSearchOpen}
                          className="w-full justify-between"
                        >
                          {field.value
                            ? services.find((service) => service.service_id === field.value)?.service_name
                            : "Select service..."}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput placeholder="Search services..." />
                        <CommandList>
                          <CommandEmpty>No service found.</CommandEmpty>
                          <CommandGroup>
                            {services.map((service) => (
                              <CommandItem
                                key={service.service_id}
                                value={service.service_name}
                                onSelect={() => {
                                  field.onChange(service.service_id);
                                  setServiceSearchOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    field.value === service.service_id ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {service.service_name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="effective_from_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Effective From Date *</FormLabel>
                  <FormControl>
                    <DatePicker
                      date={field.value}
                      setDate={field.onChange}
                      placeholderText="Select effective date"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="batta_amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Batta Amount *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Enter batta amount"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="salary_component"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Salary Component *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Enter salary component"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="halt_batta_amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Halt Batta Amount *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Enter halt batta amount"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="pt-4 border-t">
              <h4 className="text-md font-semibold text-foreground mb-4">Helper Payment Rules</h4>

              <FormField
                control={form.control}
                name="helper_batta_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Helper Batta Amount</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Enter helper batta amount"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        value={field.value || ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="helper_salary_component"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Helper Salary Component</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Enter helper salary component"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        value={field.value || ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="helper_halt_batta_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Helper Halt Batta Amount</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Enter helper halt batta amount"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        value={field.value || ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-background">
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </div>

      <SheetFooter className="px-6 py-4 border-t mt-auto">
        <div className="flex gap-2 w-full">
          <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
            Cancel
          </Button>
          <Button 
            type="submit" 
            onClick={form.handleSubmit(onSubmit)}
            disabled={isSubmitting}
            className="flex-1"
          >
            {isSubmitting ? (rule ? 'Updating...' : 'Creating...') : (rule ? 'Update Rule' : 'Create Rule')}
          </Button>
        </div>
      </SheetFooter>
    </div>
  );
};

export default RouteRuleForm;