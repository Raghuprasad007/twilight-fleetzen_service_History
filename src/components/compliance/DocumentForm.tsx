import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Upload, FileText, Check, ChevronsUpDown } from 'lucide-react';
import { DatePicker } from '@/components/ui/date-picker';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import type { Database } from '@/integrations/supabase/types';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

// Helper function to format document type names consistently
const formatDocumentType = (docType: string) => {
  return docType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
};

type VehicleDocument = Database['public']['Tables']['vehicle_documents']['Row'] & {
  document_type_details?: { name: string; is_renewable: boolean } | null;
};

type DocumentType = Database['public']['Tables']['document_types']['Row'];
type Vehicle = Database['public']['Tables']['vehicles']['Row'];

interface DocumentFormProps {
  document?: VehicleDocument | null;
  onClose: () => void;
  onSuccess: () => void;
  isRenewing?: boolean;
  prefilledVehicle?: string;
}

const DocumentForm: React.FC<DocumentFormProps> = ({
  document: initialDocument,
  onClose,
  onSuccess,
  isRenewing = false,
  prefilledVehicle
}) => {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [vehiclePopoverOpen, setVehiclePopoverOpen] = useState(false);
  const [documentTypePopoverOpen, setDocumentTypePopoverOpen] = useState(false);
  const [issueDate, setIssueDate] = useState<Date | undefined>(
    initialDocument?.issue_date ? new Date(initialDocument.issue_date) : new Date()
  );
  const [expiryDate, setExpiryDate] = useState<Date | undefined>(
    initialDocument?.expiry_date ? new Date(initialDocument.expiry_date) : undefined
  );

  // Form state
  const [formData, setFormData] = useState({
    vehicle_number: initialDocument?.vehicle_number || prefilledVehicle || '',
    document_type: initialDocument?.document_type || '',
    document_number: initialDocument?.document_number || '',
    vendor_name: initialDocument?.vendor_name || '',
    renewal_cost: initialDocument?.renewal_cost?.toString() || '',
    remarks: initialDocument?.remarks || ''
  });

  // Mock vehicles for development
  const mockVehicles = [
  ];

  // Fetch vehicles for dropdown using RPC function
  const { data: fetchedVehicles = [], error: vehiclesError, isLoading: vehiclesLoading } = useQuery({
    queryKey: ['vehicles-list'],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.rpc('get_vehicles_list');

        if (error) {
          const errorMsg = `Error fetching vehicles: ${error.message || JSON.stringify(error)}`;
          console.error(errorMsg);
          return mockVehicles;
        }

        return data as Vehicle[];
      } catch (err) {
        const errorMsg = err instanceof Error ? `Failed to fetch vehicles: ${err.message}` : `Failed to fetch vehicles: ${JSON.stringify(err)}`;
        console.error(errorMsg);
        return mockVehicles;
      }
    },
    retry: false
  });

  const vehicles = fetchedVehicles.length > 0 ? fetchedVehicles : mockVehicles;


  // Mock document types that match database schema
  const mockDocumentTypes: DocumentType[] = [
    { name: 'REGISTRATION_CERTIFICATE' as any, description: 'Registration Certificate', is_renewable: true },
    { name: 'FITNESS_CERTIFICATE' as any, description: 'Fitness Certificate', is_renewable: true },
    { name: 'STATE_TAX' as any, description: 'State Tax', is_renewable: true },
    { name: 'INSURANCE' as any, description: 'Insurance', is_renewable: true },
    { name: 'AITP_PERMIT' as any, description: 'AITP Permit', is_renewable: true },
    { name: 'PUC' as any, description: 'PUC Certificate', is_renewable: true },
    { name: 'CHASSIS_PURCHASE_INVOICE' as any, description: 'Chassis Purchase Invoice', is_renewable: false },
    { name: 'BODY_BUILDING_INVOICE' as any, description: 'Body Building Invoice', is_renewable: false },
    { name: 'NATIONAL_PERMIT' as any, description: 'National Permit', is_renewable: true },
    { name: 'ROUTE_PERMIT' as any, description: 'Route Permit', is_renewable: true }
  ];

  // Fetch document types from database using RPC function (fallback to mock if empty)
  const { data: fetchedDocumentTypes = [], isLoading: typesLoading, error: fetchError } = useQuery({
    queryKey: ['document-types'],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.rpc('get_document_types');

        if (error) {
          const errorMsg = `Error fetching document types: ${error.message || JSON.stringify(error)}`;
          console.error(errorMsg);
          return mockDocumentTypes;
        }

        return data && data.length > 0 ? data as DocumentType[] : mockDocumentTypes;
      } catch (err) {
        const errorMsg = err instanceof Error ? `Failed to fetch document types: ${err.message}` : `Failed to fetch document types: ${JSON.stringify(err)}`;
        console.error(errorMsg);
        return mockDocumentTypes;
      }
    },
    retry: false,
  });

  // Use fetched data or fall back to mock data
  const documentTypes = fetchedDocumentTypes;

  const selectedDocType = documentTypes.find(type => type.name === formData.document_type);

  // Show error notification if database fetch failed but continue with mock data
  useEffect(() => {
    if (fetchError && !typesLoading) {
      toast({
        title: "Database Notice",
        description: "Using built-in document types. Database connection may need setup.",
        variant: "default"
      });
    }
  }, [fetchError, typesLoading, toast]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Robust upload helper
  async function uploadFile(file: File, vehicleNumber: string) {
    // Verify bucket name matches your Supabase storage bucket
    const bucket = 'vehicle-documents'; // ensure this bucket exists in Supabase storage
    const timestamp = Date.now();
    const safeName = file.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-\.]/g, '');
    const path = `${vehicleNumber}/${timestamp}_${safeName}`; // no leading slash

    // quick size check
    const MAX_MB = 20;
    if (file.size > MAX_MB * 1024 * 1024) {
      throw new Error(`File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max ${MAX_MB} MB.`);
    }

    // perform upload
    const { data, error } = await supabase.storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      upsert: false
    });

    if (error) {
      // If Supabase returns a structured error, throw with message
      throw error;
    }

    // get public url (works if bucket is public)
    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(path);
    const publicUrl = (urlData as any)?.publicUrl || (urlData as any)?.public_url || null;

    return publicUrl;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    // Basic validation
    if (!formData.vehicle_number) {
      toast({
        title: "Validation Error",
        description: "Please select a vehicle",
        variant: "destructive"
      });
      setIsLoading(false);
      return;
    }

    if (!formData.document_type) {
      toast({
        title: "Validation Error",
        description: "Please select a document type",
        variant: "destructive"
      });
      setIsLoading(false);
      return;
    }

    try {
      let fileUrl = null;

      // Handle file upload if a file is selected
      if (selectedFile) {
        try {
          fileUrl = await uploadFile(selectedFile, formData.vehicle_number);
          if (fileUrl) {
            toast({
              title: "File Uploaded",
              description: `File ${selectedFile.name} uploaded successfully.`
            });
          } else {
            toast({
              title: "File Upload",
              description: "File uploaded but public URL could not be obtained (bucket may be private)."
            });
          }
        } catch (uploadErr: any) {
          console.error('File upload failed:', uploadErr);
          const msg = uploadErr?.message || JSON.stringify(uploadErr);
          if (msg.toLowerCase().includes('bucket')) {
            toast({
              title: "Storage Setup Required",
              description: "Please create or allow access to a 'vehicle-documents' storage bucket. Document will be saved without file.",
              variant: "default"
            });
          } else {
            toast({
              title: "File Upload Failed",
              description: `Upload error: ${msg}. Document will be saved without file.`,
              variant: "default"
            });
          }
          // continue without fileUrl
          fileUrl = null;
        }
      }

      const documentData = {
        vehicle_number: formData.vehicle_number,
        document_type: formData.document_type,
        issue_date: issueDate ? format(issueDate, 'yyyy-MM-dd') : null,
        expiry_date: expiryDate ? format(expiryDate, 'yyyy-MM-dd') : null,
        document_number: formData.document_number || null,
        vendor_name: formData.vendor_name || null,
        renewal_cost: formData.renewal_cost ? parseFloat(formData.renewal_cost) : null,
        status: 'Active' as const,
        file_url: fileUrl || initialDocument?.file_url || null,
        remarks: formData.remarks || null
      };


      try {
        if (isRenewing || !initialDocument) {
          // Insert new document (for both renewing and adding new)
          const { data: newId, error } = await supabase.rpc('insert_vehicle_document', {
            p_vehicle_number: documentData.vehicle_number,
            p_document_type: documentData.document_type as any,
            p_issue_date: documentData.issue_date,
            p_expiry_date: documentData.expiry_date,
            p_document_number: documentData.document_number,
            p_vendor_name: documentData.vendor_name,
            p_renewal_cost: documentData.renewal_cost,
            p_status: documentData.status as any,
            p_file_url: documentData.file_url,
            p_remarks: documentData.remarks
          });

          if (error) {
            const errorMsg = `Database error on ${isRenewing ? 'renewal' : 'insert'}: ${error.message || JSON.stringify(error)}`;
            console.error(errorMsg);
            toast({
              title: "Error",
              description: `Failed to ${isRenewing ? 'renew' : 'add'} document: ${error.message}`,
              variant: "destructive"
            });
            setIsLoading(false);
            return;
          } else {
            toast({
              title: isRenewing ? "Document Renewed" : "Document Added",
              description: isRenewing ? "New document has been created successfully" : "New document has been added successfully"
            });
          }
        } else {
          // Update existing document
          const { data: success, error } = await supabase.rpc('update_vehicle_document', {
            p_id: initialDocument.id,
            p_vehicle_number: documentData.vehicle_number,
            p_document_type: documentData.document_type as any,
            p_issue_date: documentData.issue_date,
            p_expiry_date: documentData.expiry_date,
            p_document_number: documentData.document_number,
            p_vendor_name: documentData.vendor_name,
            p_renewal_cost: documentData.renewal_cost,
            p_status: documentData.status as any,
            p_file_url: documentData.file_url,
            p_remarks: documentData.remarks
          });

          if (error || !success) {
            const errorMsg = `Database error on update: ${error?.message || 'Update failed'}`;
            console.error(errorMsg);
            toast({
              title: "Error",
              description: `Failed to update document: ${error?.message || 'Unknown error'}`,
              variant: "destructive"
            });
            setIsLoading(false);
            return;
          } else {
            toast({
              title: "Document Updated",
              description: "Document has been updated successfully"
            });
          }
        }
      } catch (dbError) {
        const errorMessage = dbError instanceof Error ? dbError.message : JSON.stringify(dbError);
        console.error('Database operation failed:', errorMessage);
        toast({
          title: "Error",
          description: `Database operation failed: ${errorMessage}`,
          variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

      onSuccess();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : JSON.stringify(error);
      console.error('Error saving document:', errorMessage);
      toast({
        title: "Error",
        description: `Failed to save document: ${errorMessage}`,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Explicit list for the "Add Document" dropdown: value stays DB-friendly, label is the exact text you requested
  const DOCUMENT_TYPE_OPTIONS = [
    { value: "REGISTRATION_CERTIFICATE", label: "Registration Certificate" },
    { value: "FITNESS_CERTIFICATE", label: "Fitness Certificate" },
    { value: "STATE_REGISTERED_PERMIT", label: "State Registered Permit" },
    { value: "STATE_TAX", label: "State Tax" },
    { value: "AITP_AUTHORISATION", label: "AITP Authorisation" },
    { value: "AITP_PERMIT", label: "AITP Permit" },
    { value: "PUC", label: "PUC (Pollution under Control)" },
    { value: "INSURANCE", label: "Insurance" },
    { value: "CHASSIS_PURCHASE_INVOICE", label: "Chassis Invoice" },
    { value: "BODY_BUILDING_INVOICE", label: "Body Building Invoice" },
    { value: "BODY_BUILDING_DOCUMENTS", label: "Body Building Documents" },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6 p-6">
      <div className="flex items-center gap-3 mb-6">
        <FileText className="h-6 w-6 text-primary" />
        <div className="flex-1">
          <p className="text-sm text-muted-foreground">
            {isRenewing ? 'Create a new entry for the renewed document' :
             initialDocument ? 'Update the document information' : 'Add a new compliance document'}
          </p>
        </div>
      </div>

      {isRenewing && initialDocument && (
        <Card className="bg-blue-50 border-blue-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-blue-800 flex items-center gap-2">
              <Badge variant="outline" className="bg-blue-100 text-blue-800">
                Renewing
              </Badge>
              Original Document
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-sm">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="font-medium">Type:</span> {formatDocumentType(initialDocument.document_type)}
              </div>
              <div>
                <span className="font-medium">Vehicle:</span> {initialDocument.vehicle_number}
              </div>
              <div>
                <span className="font-medium">Expiry:</span> {initialDocument.expiry_date ? format(new Date(initialDocument.expiry_date), 'PPP') : 'No expiry'}
              </div>
              <div>
                <span className="font-medium">Document #:</span> {initialDocument.document_number || 'N/A'}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Vehicle Selection */}
        <div className="space-y-2">
          <Label htmlFor="vehicle">Vehicle *</Label>
          <Popover open={vehiclePopoverOpen} onOpenChange={setVehiclePopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                disabled={isRenewing}
                className={cn(
                  "w-full justify-between",
                  !formData.vehicle_number && "text-muted-foreground"
                )}
              >
                <span className="truncate">
                  {formData.vehicle_number || "Choose a vehicle..."}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
              <Command>
                <CommandInput placeholder="Search vehicle..." />
                <CommandEmpty>No vehicle found.</CommandEmpty>
                <CommandList 
                  className="max-h-[200px] overflow-y-auto command-list-scrollable"
                  onWheel={(e) => {
                    e.currentTarget.scrollTop += e.deltaY;
                    e.preventDefault();
                  }}
                >
                  <CommandGroup>
                    {vehicles.length === 0 ? (
                      <CommandItem value="loading" disabled>
                        Loading vehicles...
                      </CommandItem>
                    ) : (
                      vehicles.map((vehicle) => (
                        <CommandItem
                          value={`${(vehicle as any).vehicle_number}`}
                          key={(vehicle as any).vehicle_number}
                          onSelect={() => {
                            handleInputChange('vehicle_number', (vehicle as any).vehicle_number);
                            setVehiclePopoverOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              formData.vehicle_number === (vehicle as any).vehicle_number
                                ? "opacity-100"
                                : "opacity-0"
                            )}
                          />
                          {(vehicle as any).vehicle_number}
                        </CommandItem>
                      ))
                    )}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        {/* Document Type Selection */}
        <div className="space-y-2">
          <Label htmlFor="document_type">Document Type *</Label>
          <Popover open={documentTypePopoverOpen} onOpenChange={setDocumentTypePopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                disabled={isRenewing}
                className={cn(
                  "w-full justify-between",
                  !formData.document_type && "text-muted-foreground"
                )}
              >
                <span className="truncate">
                  {formData.document_type 
                    ? DOCUMENT_TYPE_OPTIONS.find(opt => opt.value === formData.document_type)?.label 
                    : "Select Document Type"}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
              <Command>
                <CommandInput placeholder="Search document type..." />
                <CommandEmpty>No document type found.</CommandEmpty>
                <CommandList 
                  className="max-h-[200px] overflow-y-auto command-list-scrollable"
                  onWheel={(e) => {
                    e.currentTarget.scrollTop += e.deltaY;
                    e.preventDefault();
                  }}
                >
                  <CommandGroup>
                    {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                      <CommandItem
                        value={`${opt.value} ${opt.label}`}
                        key={opt.value}
                        onSelect={() => {
                          handleInputChange('document_type', opt.value);
                          setDocumentTypePopoverOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            formData.document_type === opt.value
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        {opt.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        {/* Issue Date */}
        <div className="space-y-2">
          <Label>Issue Date *</Label>
          <DatePicker
            date={issueDate}
            setDate={setIssueDate}
            placeholderText="Select issue date"
            showTime={false}
          />
        </div>

        {/* Expiry Date */}
        <div className="space-y-2">
          <Label>Expiry Date {selectedDocType?.is_renewable === false ? '(Optional for one-time docs)' : ''}</Label>
          <DatePicker
            date={expiryDate}
            setDate={setExpiryDate}
            placeholderText="Select expiry date"
            showTime={false}
          />
          {selectedDocType?.is_renewable === false && (
            <p className="text-xs text-muted-foreground">
              One-time documents typically don't have an expiry date, but you can set one if needed
            </p>
          )}
          {selectedDocType?.is_renewable === true && (
            <p className="text-xs text-muted-foreground">
              Renewable documents should have an expiry date for renewal tracking
            </p>
          )}
        </div>

        {/* Document Number */}
        <div className="space-y-2">
          <Label htmlFor="document_number">Document Number</Label>
          <Input
            id="document_number"
            value={formData.document_number}
            onChange={(e) => handleInputChange('document_number', e.target.value)}
            placeholder="Enter document number"
          />
        </div>

        {/* Vendor */}
        <div className="space-y-2">
          <Label htmlFor="vendor_name">Vendor/Issuer</Label>
          <Input
            id="vendor_name"
            value={formData.vendor_name}
            onChange={(e) => handleInputChange('vendor_name', e.target.value)}
            placeholder="Enter vendor or issuing authority"
          />
        </div>

        {/* Renewal Cost */}
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="renewal_cost">Renewal Cost (₹)</Label>
          <Input
            id="renewal_cost"
            type="number"
            step="0.01"
            value={formData.renewal_cost}
            onChange={(e) => handleInputChange('renewal_cost', e.target.value)}
            placeholder="Enter renewal cost"
          />
        </div>
      </div>

      {/* File Upload Section */}
            {/* File Upload Section */}
      <div className="flex items-center gap-4">
        <Label htmlFor="file-upload" className="whitespace-nowrap">Document File *</Label>
        <input
          type="file"
          id="file-upload"
          className="text-sm file:mr-4 file:py-2 file:px-4
                     file:rounded-full file:border-0
                     file:text-sm file:font-semibold
                     file:bg-primary file:text-white
                     hover:file:bg-primary/90"
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              setSelectedFile(e.target.files[0]);
              toast({
                title: "File Selected",
                description: `Selected: ${e.target.files[0].name}`
              });
            }
          }}
        />
      </div>


      {/* Action Buttons */}
      <div className="flex justify-end gap-3 pt-6 border-t">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Saving...' :
           isRenewing ? 'Create Renewal' :
           initialDocument ? 'Update Document' : 'Add Document'}
        </Button>
      </div>
    </form>
  );
};

export default DocumentForm;