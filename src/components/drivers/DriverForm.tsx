import React, { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toDateString } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter, SheetDescription, SheetClose } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { DatePicker } from '@/components/ui/date-picker';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';


import { Database } from '@/integrations/supabase/types';
type Driver = Database['public']['Tables']['drivers']['Row'];
type DriverInsert = Database['public']['Tables']['drivers']['Insert'];
type DriverUpdate = Database['public']['Tables']['drivers']['Update'];

// Extend schema with payment_option
const driverSchema = z.object({
  full_name: z.string().min(1, 'Full name is required'),
  phone_number: z.string().min(10, 'A valid phone number is required'),
  license_number: z.string().min(1, 'License number is required'),
  license_expiry_date: z.string().refine((val) => !isNaN(Date.parse(val)), 'Invalid date'),
  status: z.enum(['Active', 'On Leave', 'Inactive', 'Resigned']),
  date_of_birth: z.string().optional().nullable(),
  permanent_address: z.string().optional().nullable(),
  license_class: z.string().optional().nullable(),
  bank_name: z.string().optional().nullable(),
  bank_account_number: z.string().optional().nullable(),
  ifsc_code: z.string().optional().nullable(),
  photo_file: z.instanceof(File).optional().nullable(),
  license_file: z.instanceof(File).optional().nullable(),
  // Dynamically validate payment_option against options loaded from Supabase at runtime
  payment_option: z.string().min(1, 'Payment option is required'),
});

type DriverFormData = z.infer<typeof driverSchema>;

interface DriverFormProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  driver: Driver | null;
  focusField?: 'bank_account_number';
}

const DriverForm: React.FC<DriverFormProps> = ({ isOpen, onOpenChange, driver, focusField }) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentOptions, setPaymentOptions] = useState<{key:string,label:string,description:string}[]>([]);
  const [highlightBankAccount, setHighlightBankAccount] = useState(false);
  const bankAccountInputRef = useRef<HTMLInputElement | null>(null);
  const isEditMode = driver !== null;

  useEffect(() => {
    // Load options strictly from table; no fallbacks
    const load = async () => {
      try {
        const { data, error } = await supabase
          .from('driver_payment_option_meta' as any)
          .select('option_key,label,description');
        if (error) throw error;
        if (!data || data.length === 0) {
          throw new Error('No driver payment options configured.');
        }
        const mapped = (data as any[]).map((row) => ({
          key: String(row.option_key),
          label: String(row.label),
          description: String(row.description),
        }));
        setPaymentOptions(mapped);
      } catch (err: any) {
        const message = err?.message || 'Failed to load driver payment options';
        toast.error(message);
        // Intentionally do not set any fallback
        setPaymentOptions([]);
      }
    };
    load();
  }, []);

  const form = useForm<DriverFormData>({
    resolver: zodResolver(driverSchema),
    defaultValues: {
        full_name: '',
        phone_number: '',
        license_number: '',
        license_expiry_date: '',
        status: 'Active',
        date_of_birth: '',
        permanent_address: '',
        license_class: '',
        bank_name: '',
        bank_account_number: '',
        ifsc_code: '',
        photo_file: null,
        license_file: null,
        payment_option: 'BATTA_AND_SALARY',
      }
  });

  useEffect(() => {
    if (driver) {
      form.reset({
        ...driver,
        status: driver.status as any,
        license_expiry_date: driver.license_expiry_date ? new Date(driver.license_expiry_date).toISOString().split('T')[0] : '',
        date_of_birth: driver.date_of_birth ? new Date(driver.date_of_birth).toISOString().split('T')[0] : '',
        payment_option: (driver as any).payment_option || 'BATTA_AND_SALARY',
      });
    } else {
      form.reset({
        full_name: '',
        phone_number: '',
        license_number: '',
        license_expiry_date: '',
        status: 'Active',
        date_of_birth: '',
        permanent_address: '',
        license_class: '',
        bank_name: '',
        bank_account_number: '',
        ifsc_code: '',
        photo_file: null,
        license_file: null,
        payment_option: 'BATTA_AND_SALARY',
      });
    }
  }, [driver, form.reset, isOpen]);

  // Focus/highlight bank account field when requested (used by Settlement / Payout flows)
  useEffect(() => {
    if (!isOpen) return;
    if (focusField !== 'bank_account_number') return;

    const t = window.setTimeout(() => {
      const el = bankAccountInputRef.current;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
        setHighlightBankAccount(true);
        window.setTimeout(() => setHighlightBankAccount(false), 2000);
      }
    }, 150);

    return () => window.clearTimeout(t);
  }, [isOpen, focusField]);

  const uploadFile = async (file: File, bucket: string, path: string): Promise<string | null> => {
      const { data, error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true });
      if (error) {
        toast.error(`Failed to upload file: ${error.message}`);
        return null;
      }
      const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(data.path);
      return publicUrl;
  };

  const onSubmit = async (data: DriverFormData) => {
    setIsSubmitting(true);
    let photo_url = driver?.photo_url;
    let license_scan_url = driver?.license_scan_url;

    try {
        if (data.photo_file) {
            const fileName = `public/${data.full_name.replace(/\s+/g, '_')}_photo_${Date.now()}`;
            photo_url = await uploadFile(data.photo_file, 'driver-photo', fileName);
        }
        if (data.license_file) {
            const fileName = `public/${data.full_name.replace(/\s+/g, '_')}_license_${Date.now()}`;
            license_scan_url = await uploadFile(data.license_file, 'drivers-licenses', fileName);
        }

        const driverData = {
            full_name: data.full_name,
            phone_number: data.phone_number,
            status: data.status,
            license_number: data.license_number,
            license_expiry_date: data.license_expiry_date,
            photo_url,
            date_of_birth: data.date_of_birth || null,
            permanent_address: data.permanent_address || null,
            license_class: data.license_class || null,
            license_scan_url,
            bank_name: data.bank_name || null,
            bank_account_number: data.bank_account_number || null,
            ifsc_code: data.ifsc_code || null,
            payment_option: data.payment_option,
        } as any;

        if (isEditMode) {
            const { error } = await supabase.from('drivers').update(driverData as DriverUpdate).eq('driver_id', driver!.driver_id);
            if (error) throw error;
            toast.success('Driver updated successfully!');
        } else {
            const { error } = await supabase.from('drivers').insert(driverData as DriverInsert);
            if (error) throw error;
            toast.success('Driver added successfully!');
        }

        queryClient.invalidateQueries({ queryKey: ['drivers'] });
        onOpenChange(false);
    } catch (error: any) {
        toast.error(`Error: ${error.message}`);
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b">
          <SheetTitle>{isEditMode ? 'Edit Driver' : 'Add New Driver'}</SheetTitle>
          <SheetDescription>
            {isEditMode ? 'Update the details of the existing driver.' : 'Fill in the details to add a new driver. Fields with ' }
            {!isEditMode && <span className="text-destructive">*</span>}
            {!isEditMode && ' are required.'}
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
            <form id="driver-form" onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
                <h4 className="text-md font-semibold text-foreground">Mandatory Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="full_name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name *</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="phone_number" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number *</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="license_number" render={({ field }) => (
                    <FormItem>
                      <FormLabel>License Number *</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="license_expiry_date" render={({ field }) => (
                    <FormItem>
                      <FormLabel>License Expiry Date *</FormLabel>
                      <FormControl>
                        <DatePicker 
                            date={field.value ? new Date(field.value) : undefined} 
                            setDate={(date) => field.onChange(toDateString(date))}
                            placeholderText="Select expiry date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {['Active','On Leave','Inactive','Resigned'].map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="payment_option" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Payment Option *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select payment option" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {paymentOptions.map(opt => (
                            <SelectItem key={opt.key} value={opt.key}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">
                        {paymentOptions.find(o=>o.key===field.value)?.description || 'Choose how payouts are split for this driver.'}
                      </p>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <h4 className="text-md font-semibold text-foreground pt-4">Personal Details (Optional)</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={form.control} name="date_of_birth" render={({ field }) => (
                        <FormItem className="flex flex-col">
                            <FormLabel>Date of Birth</FormLabel>
                            <FormControl>
                                <DatePicker 
                                    date={field.value ? new Date(field.value) : undefined} 
                                    setDate={(date) => field.onChange(date?.toISOString().split('T')[0])}
                                    placeholderText="Select date of birth"
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="permanent_address" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Address</FormLabel>
                            <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="license_class" render={({ field }) => (
                        <FormItem>
                            <FormLabel>License Class</FormLabel>
                            <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="photo_file" render={({ field: { onChange } }) => (
                        <FormItem>
                            <FormLabel>Driver Photo</FormLabel>
                            {driver?.photo_url ? (
                                <div className="space-y-2">
                                    <Avatar className="h-20 w-20 rounded-md">
                                        <AvatarImage src={driver.photo_url} alt="Driver photo" />
                                        <AvatarFallback>{driver.full_name.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <p className="text-sm text-muted-foreground">Photo already uploaded.</p>
                                </div>
                            ) : (
                                <FormControl>
                                    <Input type="file" accept="image/*" onChange={e => onChange(e.target.files?.[0])} />
                                </FormControl>
                            )}
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="license_file" render={({ field: { onChange } }) => (
                         <FormItem>
                            <FormLabel>License Scan</FormLabel>
                             {driver?.license_scan_url ? (
                                <div className="text-sm">
                                    <a href={driver.license_scan_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">View Existing License</a>
                                    <p className="text-muted-foreground">License already uploaded.</p>
                                </div>
                            ) : (
                                <FormControl>
                                    <Input type="file" accept="image/*,application/pdf" onChange={e => onChange(e.target.files?.[0])} />
                                </FormControl>
                             )}
                            <FormMessage />
                        </FormItem>
                    )} />
                </div>

                <h4 className="text-md font-semibold text-foreground pt-4">Bank Details (Optional)</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={form.control} name="bank_name" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Bank Name</FormLabel>
                            <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="bank_account_number" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Bank Account Number</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                id="bank_account_number"
                                ref={(el) => {
                                  field.ref(el);
                                  bankAccountInputRef.current = el;
                                }}
                                value={field.value ?? ''}
                                className={highlightBankAccount ? 'ring-2 ring-amber-500' : undefined}
                              />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="ifsc_code" render={({ field }) => (
                        <FormItem>
                            <FormLabel>IFSC Code</FormLabel>
                            <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                </div>

            </div>
            </form>
        </Form>
        <SheetFooter className="p-6 pt-4 border-t bg-background shrink-0">
            <SheetClose asChild>
                <Button type="button" variant="outline">Cancel</Button>
            </SheetClose>
            <Button type="submit" form="driver-form" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save Changes'}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export default DriverForm;