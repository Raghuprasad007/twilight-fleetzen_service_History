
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
import { MultiSelect } from '@/components/ui/multi-select';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const formSchema = z.object({
  driver_id: z.string().min(1, 'Driver is required'),
  description: z.string().min(1, 'Description is required'),
  extra_amount: z.number().min(0, 'Extra amount must be non-negative'),
  service_ids: z.array(z.string()).optional(),
  start_date: z.date({ required_error: 'Start date is required' }),
  end_date: z.date().optional(),
  status: z.enum(['Active', 'Inactive']),
});

type FormData = z.infer<typeof formSchema>;

interface DriverRuleFormProps {
  rule?: any;
  onCancel: () => void;
  onSuccess: () => void;
}

const DriverRuleForm = ({ rule, onCancel, onSuccess }: DriverRuleFormProps) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [driverSearchOpen, setDriverSearchOpen] = useState(false);

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('drivers')
        .select('driver_id, full_name')
        .eq('status', 'Active')
        .order('full_name');
      if (error) throw error;
      return data;
    },
  });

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
      driver_id: '',
      description: '',
      extra_amount: 0,
      service_ids: [],
      start_date: new Date(),
      end_date: undefined,
      status: 'Active',
    },
  });

  useEffect(() => {
    if (rule) {
      form.reset({
        driver_id: rule.staff_id, // Fixed: use staff_id from database
        description: rule.description,
        extra_amount: Number(rule.extra_amount),
        service_ids: rule.service_ids || [],
        start_date: new Date(rule.start_date),
        end_date: rule.end_date ? new Date(rule.end_date) : undefined,
        status: rule.status,
      });
    } else {
      // Reset to default values when creating new rule
      form.reset({
        driver_id: '',
        description: '',
        extra_amount: 0,
        service_ids: [],
        start_date: new Date(),
        end_date: undefined,
        status: 'Active',
      });
    }
  }, [rule, form]);

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const { error } = await supabase
        .from('dpay_staff_rules')
        .insert({
          staff_id: data.driver_id,
          staff_type: 'Driver',
          description: data.description,
          extra_amount: data.extra_amount,
          service_ids: data.service_ids && data.service_ids.length > 0 ? data.service_ids : null,
          start_date: data.start_date.toISOString().split('T')[0],
          end_date: data.end_date ? data.end_date.toISOString().split('T')[0] : null,
          status: data.status,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver_rules'] });
      toast({ title: 'Success', description: 'Driver rule created successfully' });
      onSuccess();
    },
    onError: (error) => {
      toast({ 
        title: 'Error', 
        description: error instanceof Error ? error.message : 'Failed to create driver rule',
        variant: 'destructive' 
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const { error } = await supabase
        .from('dpay_staff_rules')
        .update({
          staff_id: data.driver_id,
          staff_type: 'Driver',
          description: data.description,
          extra_amount: data.extra_amount,
          service_ids: data.service_ids && data.service_ids.length > 0 ? data.service_ids : null,
          start_date: data.start_date.toISOString().split('T')[0],
          end_date: data.end_date ? data.end_date.toISOString().split('T')[0] : null,
          status: data.status,
        })
        .eq('id', rule.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver_rules'] });
      toast({ title: 'Success', description: 'Driver rule updated successfully' });
      onSuccess();
    },
    onError: (error) => {
      toast({ 
        title: 'Error', 
        description: error instanceof Error ? error.message : 'Failed to update driver rule',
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

  const serviceOptions = services.map(service => ({
    value: service.service_id,
    label: service.service_name
  }));

  return (
    <div className="flex flex-col h-full">
      <SheetHeader className="px-6 py-4 border-b">
        <SheetTitle>{rule ? 'Edit Driver Rule' : 'Add Driver-Specific Rule'}</SheetTitle>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <Form {...form}>
          <form key={rule?.id || 'new'} onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="driver_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Driver *</FormLabel>
                  <Popover open={driverSearchOpen} onOpenChange={setDriverSearchOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={driverSearchOpen}
                          className="w-full justify-between"
                        >
                          {field.value
                            ? drivers.find((driver) => driver.driver_id === field.value)?.full_name
                            : "Select driver..."}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput placeholder="Search drivers..." />
                        <CommandList>
                          <CommandEmpty>No driver found.</CommandEmpty>
                          <CommandGroup>
                            {drivers.map((driver) => (
                              <CommandItem
                                key={driver.driver_id}
                                value={driver.full_name}
                                onSelect={() => {
                                  field.onChange(driver.driver_id);
                                  setDriverSearchOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    field.value === driver.driver_id ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {driver.full_name}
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
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description *</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Senior Driver Bonus" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="extra_amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Extra Amount *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Enter extra amount"
                      value={field.value || ''}
                      onChange={(e) => {
                        const value = e.target.value;
                        field.onChange(value === '' ? 0 : parseFloat(value) || 0);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="service_ids"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Applies to Routes</FormLabel>
                  <FormControl>
                    <MultiSelect
                      options={serviceOptions}
                      selected={field.value || []}
                      onChange={field.onChange}
                      placeholder="All Routes (or select specific routes)"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="start_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Start Date *</FormLabel>
                  <FormControl>
                    <DatePicker
                      date={field.value}
                      setDate={field.onChange}
                      placeholderText="Select start date"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="end_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>End Date</FormLabel>
                  <FormControl>
                    <DatePicker
                      date={field.value}
                      setDate={field.onChange}
                      placeholderText="Select end date (optional)"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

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

export default DriverRuleForm;
