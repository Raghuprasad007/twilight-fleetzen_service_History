import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { calculateStorageAmount } from '@/utils/transaction-utils';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { DatePicker } from '@/components/ui/date-picker';

const formSchema = z.object({
  transaction_type: z.enum(['Incentive', 'Advance_Given', 'Penalty_Deduction']),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  notes: z.string().optional(),
  transaction_date: z.date({ required_error: 'Transaction date is required' }),
});

type FormData = z.infer<typeof formSchema>;

interface ManualTransactionFormProps {
  staffId: string;
  staffType: 'Driver' | 'Helper';
  onCancel: () => void;
  onSuccess: () => void;
}

const ManualTransactionForm = ({ staffId, staffType, onCancel, onSuccess }: ManualTransactionFormProps) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      transaction_type: 'Advance_Given',
      notes: '',
      transaction_date: new Date(),
    },
  });

  const getDisplayAmount = (transactionType: string, amount: number) => {
    // For UI display: show negative for deductions, positive for incentives
    const isDeduction = transactionType === 'Advance_Given' || transactionType === 'Penalty_Deduction';
    return isDeduction ? -Math.abs(amount) : Math.abs(amount);
  };

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      // Ensure amount is a valid number
      if (!data.amount || data.amount <= 0) {
        throw new Error('Amount must be greater than 0');
      }

      // Calculate the correct amount for storage using utility function
      const storageAmount = calculateStorageAmount(data.amount, data.transaction_type);
      
      console.log('Submitting transaction:', {
        staff_id: staffId,
        staff_type: staffType,
        transaction_type: data.transaction_type,
        amount: storageAmount,
        notes: data.notes,
        transaction_date: data.transaction_date.toISOString(),
        status: 'Unsettled',
      });

      const { error } = await supabase
        .from('dpay_transactions')
        .insert({
          staff_id: staffId,
          staff_type: staffType,
          transaction_type: data.transaction_type,
          amount: storageAmount,
          notes: data.notes,
          transaction_date: data.transaction_date.toISOString().slice(0, 19),
          status: 'Unsettled',
        });

      if (error) {
        console.error('Database error:', error);
        throw error;
      }

      toast({ 
        title: 'Success', 
        description: 'Manual transaction added successfully' 
      });

      // Invalidate queries for both drivers and staff
      queryClient.invalidateQueries({ queryKey: ['driver_transactions', staffId] });
      queryClient.invalidateQueries({ queryKey: ['staff_transactions', staffId] });
      onSuccess();
    } catch (error) {
      console.error('Error adding manual transaction:', error);
      toast({ 
        title: 'Error', 
        description: error instanceof Error ? error.message : 'Failed to add transaction',
        variant: 'destructive' 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <SheetHeader className="px-6 py-4 border-b">
        <SheetTitle>Add Manual Transaction</SheetTitle>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="transaction_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Transaction Type *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select transaction type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-background">
                      <SelectItem value="Incentive">Incentive</SelectItem>
                      <SelectItem value="Advance_Given">Advance Given</SelectItem>
                      <SelectItem value="Penalty_Deduction">Penalty Deduction</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Amount * 
                    <span className="text-sm text-muted-foreground ml-2">
                      {form.watch('transaction_type') === 'Incentive' && '(Will be added as +ve amount)'}
                      {form.watch('transaction_type') === 'Advance_Given' && '(Will be stored as -ve amount)'}
                      {form.watch('transaction_type') === 'Penalty_Deduction' && '(Will be stored as -ve amount)'}
                    </span>
                  </FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="Enter amount"
                        value={field.value === undefined || field.value === null ? '' : field.value}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Allow empty string, only convert to number when there's actual input
                          if (value === '' || value === null || value === undefined) {
                            field.onChange(undefined);
                          } else {
                            const numValue = parseFloat(value);
                            // Only update if it's a valid number
                            if (!isNaN(numValue)) {
                              field.onChange(numValue);
                            }
                          }
                        }}
                        onKeyDown={(e) => {
                          // Prevent arrow keys from incrementing/decrementing
                          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                            e.preventDefault();
                            e.stopPropagation();
                          }
                        }}
                        onWheel={(e) => {
                          // Prevent mouse wheel/touchpad from changing the input value
                          e.preventDefault();
                          e.stopPropagation();
                          e.currentTarget.blur();
                        }}
                        className="[&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield] pr-12"
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                        {form.watch('transaction_type') === 'Incentive' && '+₹'}
                        {(form.watch('transaction_type') === 'Advance_Given' || form.watch('transaction_type') === 'Penalty_Deduction') && '-₹'}
                      </div>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="transaction_date"
              render={({ field }) => (
                <FormItem>
                                     <FormLabel>Transaction Date & Time *</FormLabel>
                  <FormControl>
                                         <DatePicker
                       date={field.value}
                       setDate={field.onChange}
                       showTime={true}
                       placeholderText="Select transaction date & time"
                     />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes/Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Enter notes or description"
                      {...field}
                      rows={3}
                    />
                  </FormControl>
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
            {isSubmitting ? 'Adding...' : 'Add Transaction'}
          </Button>
        </div>
      </SheetFooter>
    </div>
  );
};

export default ManualTransactionForm;
