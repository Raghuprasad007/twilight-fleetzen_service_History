import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEnums } from '@/contexts/EnumContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const schema = z.object({
  reason: z.string().min(1, 'Reason is required'),
  payment_decision: z.enum(['NO_PAYMENT', 'ONLY_HALT_BATTA', 'FULL_PAYMENT'] as const),
  notes: z.string().min(5, 'Notes are required'),
});

export type PaymentDecision = z.infer<typeof schema>['payment_decision'];

export interface TripExceptionDetails {
  reason: string;
  payment_decision: PaymentDecision;
  notes: string;
}

interface TripExceptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventType: 'Cancellation' | 'Breakdown';
  initialReason?: string;
  initialNotes?: string;
  initialPaymentDecision?: PaymentDecision;
  onSubmit: (details: TripExceptionDetails) => Promise<void> | void;
}

const TripExceptionDialog: React.FC<TripExceptionDialogProps> = ({
  open,
  onOpenChange,
  eventType,
  initialReason,
  initialNotes,
  initialPaymentDecision,
  onSubmit,
}) => {
  const { enums } = useEnums();

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      reason: initialReason || '',
      payment_decision: initialPaymentDecision || 'NO_PAYMENT',
      notes: initialNotes || '',
    },
  });

  // Reset form with initial values whenever the dialog opens or initial values change
  React.useEffect(() => {
    if (open) {
      console.log('Dialog opened with values:', {
        initialReason,
        initialPaymentDecision,
        initialNotes
      });
      
      // Use setTimeout to ensure the form is fully rendered before resetting
      setTimeout(() => {
        form.reset({
          reason: initialReason || '',
          payment_decision: initialPaymentDecision || 'NO_PAYMENT',
          notes: initialNotes || '',
        });
      }, 0);
    }
  }, [open, initialReason, initialPaymentDecision, initialNotes, form]);

  const watchedReason = form.watch('reason');

  const { data: defaultDecision } = useQuery<PaymentDecision | null>({
    queryKey: ['defaultPaymentDecision', eventType, watchedReason],
    queryFn: async () => {
      if (!watchedReason) return null;
      if (eventType === 'Cancellation') {
        // Try new column first; fall back to legacy boolean
        const { data, error } = await (supabase as any)
          .from('dpay_cancellation_rules' as any)
          .select('*')
          .eq('reason', watchedReason)
          .single();
        if (error) throw error;
        if (!data) return null;
        if (data.default_payment_decision) return data.default_payment_decision as PaymentDecision;
        if (typeof data.default_pays_halt_batta === 'boolean') {
          return (data.default_pays_halt_batta ? 'ONLY_HALT_BATTA' : 'NO_PAYMENT') as PaymentDecision;
        }
        return null;
      } else {
        const { data, error } = await (supabase as any)
          .from('dpay_breakdown_rules' as any)
          .select('default_payment_decision')
          .eq('reason', watchedReason)
          .single();
        if (error) throw error;
        return (data?.default_payment_decision as PaymentDecision) || null;
      }
    },
    enabled: !!watchedReason,
  });

  React.useEffect(() => {
    // Only apply default decision if:
    // 1. We have a default decision from the DB
    // 2. No initial payment decision was provided (meaning this is a new entry)
    // 3. The dialog is open and form is active
    if (defaultDecision && !initialPaymentDecision && open) {
      form.setValue('payment_decision', defaultDecision);
    }
  }, [defaultDecision, form, initialPaymentDecision, open]);

  const onLocalSubmit = async (values: z.infer<typeof schema>) => {
    // Form validation ensures all fields are filled before submission
    await onSubmit(values as TripExceptionDetails);
    // Only close if submission is successful (no error thrown)
    onOpenChange(false);
  };

  const reasonOptions = eventType === 'Cancellation'
    ? (enums.trip_cancellation_reason_enum || [])
    : (enums.trip_breakdown_reason_enum || ['ACCIDENT', 'MECHANICAL_FAILURE', 'OTHERS']);

  const paymentOptions = enums.dpay_payment_decision_enum || [
    'NO_PAYMENT',
    'ONLY_HALT_BATTA',
    'FULL_PAYMENT',
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{eventType} Details</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4" onSubmit={form.handleSubmit(onLocalSubmit)}>
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <p className="text-xs text-muted-foreground mb-2">Required</p>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={`Select ${eventType.toLowerCase()} reason`} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {reasonOptions.map((r: string) => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="payment_decision"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment decision</FormLabel>
                  <p className="text-xs text-muted-foreground mb-2">Required</p>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select payment decision" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {paymentOptions.map((p: string) => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <p className="text-xs text-muted-foreground mb-2">Required</p>
                  <FormControl>
                    <Textarea placeholder={`Provide details for this ${eventType.toLowerCase()}...`} className="min-h-[80px]" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default TripExceptionDialog; 