import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter, SheetDescription, SheetClose } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { DatePicker } from '@/components/ui/date-picker';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

type StaffType = 'Driver' | 'Helper';

type Driver = {
  driver_id: string;
  full_name: string;
  phone_number: string;
  status: 'Active' | 'Inactive' | 'Fired' | 'Resigned';
  license_number: string;
  license_expiry_date: string;
  date_of_joining?: string;
  date_of_birth?: string;
  permanent_address?: string;
  photo_url?: string;
  bank_name?: string;
  bank_account_number?: string;
  ifsc_code?: string;
  license_class?: string;
  license_scan_url?: string;
  payment_option: string;
  staff_type: 'Driver';
};

type Helper = {
  helper_id: string;
  full_name: string;
  phone_number: string;
  status: 'Active' | 'Fired' | 'Inactive' | 'Resigned';
  date_of_joining?: string;
  date_of_birth?: string;
  permanent_address?: string;
  photo_url?: string;
  bank_name?: string;
  bank_account_number?: string;
  ifsc_code?: string;
  payment_option: string;
  aadhar_card_number: string;
  aadhar_scan_url?: string;
  staff_type: 'Helper';
};

type Staff = Driver | Helper;

// Base schema for both drivers and helpers
const baseStaffSchema = z.object({
  full_name: z.string().min(1, 'Full name is required'),
  phone_number: z.string().min(10, 'A valid phone number is required'),
  status: z.enum(['Active', 'Inactive', 'Fired', 'Resigned']),
  date_of_birth: z.string().optional().nullable(),
  permanent_address: z.string().optional().nullable(),
  bank_name: z.string().optional().nullable(),
  bank_account_number: z.string().optional().nullable(),
  ifsc_code: z.string().optional().nullable(),
  photo_file: z.instanceof(File).optional().nullable(),
  payment_option: z.string().min(1, 'Payment option is required'),
});

// Driver-specific schema
const driverSchema = baseStaffSchema.extend({
  license_number: z.string().min(1, 'License number is required'),
  license_expiry_date: z.string().refine((val) => !isNaN(Date.parse(val)), 'Invalid date'),
  license_class: z.string().optional().nullable(),
  license_file: z.instanceof(File).optional().nullable(),
});

// Helper-specific schema
const helperSchema = baseStaffSchema.extend({
  aadhaar_number: z.string().optional().nullable(),
  aadhaar_file: z.instanceof(File).optional().nullable(),
});

type DriverFormData = z.infer<typeof driverSchema>;
type HelperFormData = z.infer<typeof helperSchema>;
type StaffFormData = DriverFormData | HelperFormData;

interface StaffFormProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  staff: Staff | null;
  staffType: StaffType;
  focusField?: string;
}

const StaffForm: React.FC<StaffFormProps> = ({ isOpen, onOpenChange, staff, staffType, focusField }) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentOptions, setPaymentOptions] = useState<{key:string,label:string,description:string}[]>([]);
  const isEditMode = staff !== null;

  const schema = staffType === 'Driver' ? driverSchema : helperSchema;
  
  useEffect(() => {
    const load = async () => {
      try {
        const { data, error } = await supabase
          .from('driver_payment_option_meta' as any)
          .select('option_key,label,description');
        if (error) throw error;
        if (!data || data.length === 0) {
          throw new Error('No payment options configured.');
        }
        const mapped = (data as any[]).map((row) => ({
          key: String(row.option_key),
          label: String(row.label),
          description: String(row.description),
        }));
        setPaymentOptions(mapped);
      } catch (err: any) {
        const message = err?.message || 'Failed to load payment options';
        toast.error(message);
        setPaymentOptions([]);
      }
    };
    load();
  }, []);

  const form = useForm<StaffFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: '',
      phone_number: '',
      status: 'Active',
      date_of_birth: '',
      permanent_address: '',
      bank_name: '',
      bank_account_number: '',
      ifsc_code: '',
      photo_file: null,
      payment_option: staffType === 'Helper' ? 'ONLY_BATTA' : 'BATTA_AND_SALARY',
      ...(staffType === 'Driver' ? {
        license_number: '',
        license_expiry_date: '',
        license_class: '',
        license_file: null,
      } : {
        aadhaar_number: '',
        aadhaar_file: null,
      })
    }
  });

  // Focus on bank account number field when opened from alert
  useEffect(() => {
    if (isOpen && focusField === 'bank_account_number') {
      // Small delay to ensure the form is fully rendered
      setTimeout(() => {
        form.setFocus('bank_account_number');
        // Scroll to the field
        const element = document.querySelector('[name="bank_account_number"]') as HTMLElement;
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 200);
    }
  }, [isOpen, focusField, form]);

  useEffect(() => {
    if (staff) {
      const baseData = {
        full_name: staff.full_name,
        phone_number: staff.phone_number,
        status: staff.status,
        date_of_birth: staff.date_of_birth ? new Date(staff.date_of_birth).toISOString().split('T')[0] : '',
        permanent_address: staff.permanent_address || '',
        bank_name: staff.bank_name || '',
        bank_account_number: staff.bank_account_number || '',
        ifsc_code: staff.ifsc_code || '',
        photo_file: null,
        payment_option: staff.payment_option || (staffType === 'Helper' ? 'ONLY_BATTA' : 'BATTA_AND_SALARY'),
      };

      if (staffType === 'Driver' && staff.staff_type === 'Driver') {
        form.reset({
          ...baseData,
          license_number: staff.license_number,
          license_expiry_date: staff.license_expiry_date ? new Date(staff.license_expiry_date).toISOString().split('T')[0] : '',
          license_class: staff.license_class || '',
          license_file: null,
        });
      } else if (staffType === 'Helper' && staff.staff_type === 'Helper') {
        form.reset({
          ...baseData,
          aadhaar_number: staff.aadhar_card_number || '',
          aadhaar_file: null,
        });
      }
    } else {
      form.reset({
        full_name: '',
        phone_number: '',
        status: 'Active' as any,
        date_of_birth: '',
        permanent_address: '',
        bank_name: '',
        bank_account_number: '',
        ifsc_code: '',
        photo_file: null,
        payment_option: staffType === 'Helper' ? 'ONLY_BATTA' : 'BATTA_AND_SALARY',
        ...(staffType === 'Driver' ? {
          license_number: '',
          license_expiry_date: '',
          license_class: '',
          license_file: null,
        } : {
          aadhaar_number: '',
          aadhaar_file: null,
        })
      });
    }
  }, [staff, staffType, form.reset, isOpen]);

  const uploadFile = async (file: File, bucket: string, path: string): Promise<string | null> => {
    const { data, error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true });
    if (error) {
      toast.error(`Failed to upload file: ${error.message}`);
      return null;
    }
    const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(data.path);
    return publicUrl;
  };

  const onSubmit = async (data: StaffFormData) => {
    setIsSubmitting(true);
    let photo_url = staff?.photo_url;
    let license_scan_url = staffType === 'Driver' && staff?.staff_type === 'Driver' ? staff.license_scan_url : undefined;
    let aadhaar_scan_url = staffType === 'Helper' && staff?.staff_type === 'Helper' ? staff.aadhar_scan_url : undefined;

    try {
      if (data.photo_file) {
        const fileName = `public/${data.full_name.replace(/\s+/g, '_')}_photo_${Date.now()}`;
        photo_url = await uploadFile(data.photo_file, staffType === 'Driver' ? 'driver-photo' : 'helper-photo', fileName);
      }

      if (staffType === 'Driver') {
        const driverData = data as DriverFormData;
        if (driverData.license_file) {
          const fileName = `public/${data.full_name.replace(/\s+/g, '_')}_license_${Date.now()}`;
          license_scan_url = await uploadFile(driverData.license_file, 'driver-licenses', fileName);
        }

        const driverPayload = {
          full_name: data.full_name,
          phone_number: data.phone_number,
          status: data.status,
          license_number: driverData.license_number,
          license_expiry_date: driverData.license_expiry_date,
          photo_url,
          date_of_birth: data.date_of_birth || null,
          permanent_address: data.permanent_address || null,
          license_class: driverData.license_class || null,
          license_scan_url,
          bank_name: data.bank_name || null,
          bank_account_number: data.bank_account_number || null,
          ifsc_code: data.ifsc_code || null,
          payment_option: data.payment_option,
        };

        if (isEditMode && staff?.staff_type === 'Driver') {
          const { error } = await supabase.from('drivers').update(driverPayload as any).eq('driver_id', staff.driver_id);
          if (error) throw error;
          toast.success('Driver updated successfully!');
        } else {
          const { error } = await supabase.from('drivers').insert(driverPayload as any);
          if (error) throw error;
          toast.success('Driver added successfully!');
        }
        queryClient.invalidateQueries({ queryKey: ['drivers'] });
      } else {
        const helperData = data as HelperFormData;
        if (helperData.aadhaar_file) {
          const fileName = `public/${data.full_name.replace(/\s+/g, '_')}_aadhar_${Date.now()}`;
          aadhaar_scan_url = await uploadFile(helperData.aadhaar_file, 'helper-aadhar', fileName);
        }

        const helperPayload = {
          full_name: data.full_name,
          phone_number: data.phone_number,
          status: data.status,
          photo_url,
          date_of_birth: data.date_of_birth || null,
          permanent_address: data.permanent_address || null,
          bank_name: data.bank_name || null,
          bank_account_number: data.bank_account_number || null,
          ifsc_code: data.ifsc_code || null,
          payment_option: data.payment_option,
          aadhar_card_number: helperData.aadhaar_number,
          aadhar_scan_url: aadhaar_scan_url,
        };

        if (isEditMode && staff?.staff_type === 'Helper') {
          const { error } = await supabase.from('helpers').update(helperPayload as any).eq('helper_id', staff.helper_id);
          if (error) throw error;
          toast.success('Helper updated successfully!');
        } else {
          const { error } = await supabase.from('helpers').insert(helperPayload as any);
          if (error) throw error;
          toast.success('Helper added successfully!');
        }
        queryClient.invalidateQueries({ queryKey: ['helpers'] });
      }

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
          <SheetTitle>{isEditMode ? `Edit ${staffType}` : `Add New ${staffType}`}</SheetTitle>
          <SheetDescription>
            {isEditMode ? `Update the details of the existing ${staffType.toLowerCase()}.` : `Fill in the details to add a new ${staffType.toLowerCase()}.`}
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form id="staff-form" onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto">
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
                
                {staffType === 'Driver' && (
                  <>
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
                            setDate={(date) => field.onChange(date?.toISOString().split('T')[0])}
                            placeholderText="Select expiry date"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </>
                )}
                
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
                      {staffType === 'Helper' ? 'Helpers typically use ONLY_BATTA payment option' : 
                       paymentOptions.find(o=>o.key===field.value)?.description || 'Choose how payouts are split for this staff member.'}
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
                
                {staffType === 'Driver' && (
                  <FormField control={form.control} name="license_class" render={({ field }) => (
                    <FormItem>
                      <FormLabel>License Class</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
                
                {staffType === 'Helper' && (
                  <FormField control={form.control} name="aadhaar_number" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Aadhaar Number</FormLabel>
                    <FormControl><Input {...field} value={field.value ?? ''} placeholder="Enter 12-digit Aadhaar number (optional)" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
                
                <FormField control={form.control} name="photo_file" render={({ field: { onChange } }) => (
                  <FormItem>
                    <FormLabel>{staffType} Photo</FormLabel>
                    {staff?.photo_url ? (
                      <div className="space-y-2">
                        <Avatar className="h-20 w-20 rounded-md">
                          <AvatarImage src={staff.photo_url} alt={`${staffType} photo`} />
                          <AvatarFallback>{staff.full_name.charAt(0)}</AvatarFallback>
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
                
                {staffType === 'Driver' && (
                  <FormField control={form.control} name="license_file" render={({ field: { onChange } }) => (
                    <FormItem>
                      <FormLabel>License Scan</FormLabel>
                      {staff?.staff_type === 'Driver' && staff.license_scan_url ? (
                        <div className="text-sm">
                          <a href={staff.license_scan_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">View Existing License</a>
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
                )}
                
                {staffType === 'Helper' && (
                  <FormField control={form.control} name="aadhaar_file" render={({ field: { onChange } }) => (
                    <FormItem>
                      <FormLabel>Aadhaar Scan</FormLabel>
                      {staff?.staff_type === 'Helper' && staff.aadhar_scan_url ? (
                        <div className="text-sm">
                          <a href={staff.aadhar_scan_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">View Existing Aadhaar</a>
                          <p className="text-muted-foreground">Aadhaar already uploaded.</p>
                        </div>
                      ) : (
                        <FormControl>
                          <Input type="file" accept="image/*,application/pdf" onChange={e => onChange(e.target.files?.[0])} />
                        </FormControl>
                      )}
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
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
                    <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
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
          <Button type="submit" form="staff-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export default StaffForm;
