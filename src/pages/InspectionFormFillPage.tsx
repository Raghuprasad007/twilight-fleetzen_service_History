import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ArrowLeft, Save, CheckCircle, XCircle, MinusCircle, AlertCircle, Search, ChevronDown, Plus, X, Pause, Camera } from 'lucide-react';
import { 
  getInspectionForm,
  loadSections,
  loadItems,
  submitInspectionForm,
  InspectionForm,
  InspectionFormSection,
  InspectionFormItem,
  DropdownOption
} from '@/utils/inspectionApi';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { ImageUpload } from '@/components/ImageUpload';
import { DatePicker } from '@/components/ui/date-picker';
import { ExternalLink, AlertTriangle } from 'lucide-react';

interface FormData {
  [itemId: string]: {
    value: string;
    status: 'pass' | 'fail' | 'na';
    notes?: string;
    photo_url?: string | string[];
  };
}

interface Vehicle {
  vehicle_number: string;
  make_model?: string;
  status?: string;
}

interface ExistingIssue {
  id: string;
  issue_number: number;
  summary: string;
  status: 'Open' | 'In_Progress' | 'Resolved' | 'Closed' | 'Reopened';
  reported_at: string;
}

// Function to fetch vehicles from database
const fetchVehicles = async (): Promise<Vehicle[]> => {
  const { data, error } = await supabase
    .from('vehicles')
    .select('vehicle_number, make_model, status')
    .eq('status', 'Active')
    .order('vehicle_number');

  if (error) throw new Error(error.message);
  return data || [];
};

// Function to fetch existing issues for a vehicle and item
const fetchExistingIssues = async (vehicleNumber: string, itemId: string, itemName?: string): Promise<ExistingIssue[]> => {
  if (!vehicleNumber || !itemId) return [];
  
  
  // Since item IDs change across form versions, we need to match by item name in the summary
  // Look for issues where the summary contains the item name
  let { data, error } = await supabase
    .from('issues' as any)
    .select('id, issue_number, summary, status, reported_at, source_item_id')
    .eq('vehicle_number', vehicleNumber)
    .in('status', ['Open', 'In_Progress', 'Reopened', 'Resolved'])
    .order('reported_at', { ascending: false });

  if (error) {
    console.error('Error fetching existing issues:', error);
    return [];
  }

  // Filter by item name in the summary
  let filteredData = data as any[];
  if (itemName && filteredData) {
    filteredData = filteredData.filter(issue => 
      issue.summary && issue.summary.toLowerCase().includes(itemName.toLowerCase())
    );
  }

  return filteredData || [];
};

/*
===============================================================================
INSPECTION FORM SUBMISSION FLOW - COMPLETE DATA FLOW DIAGRAM
===============================================================================

USER INTERACTION FLOW:
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. User fills form fields → formData state updated                         │
│ 2. User clicks "Submit Inspection" button                                  │
│ 3. handleSubmit() function called                                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│ VALIDATION PHASE:                                                           │
│ • validateForm() checks required fields                                     │
│ • Check opsTeamId exists (authentication)                                  │
│ • If validation fails → show error, stop                                   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│ DATA TRANSFORMATION PHASE:                                                  │
│ • Object.entries(formData) → convert to itemResults array                  │
│ • Map each item: {                                                         │
│   - item_id: itemId                                                        │
│   - result_value: data.value                                               │
│   - result_status: 'Pass'/'Fail'/'N/A' (mapped from 'pass'/'fail'/'na')   │
│   - notes: data.notes                                                      │
│ }                                                                           │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│ API CALL PHASE:                                                             │
│ • submitInspectionForm() called with:                                      │
│   - vehicle_number, trip_id, form_version_id                               │
│   - submitted_by: opsTeamId (from AuthContext)                             │
│   - submitted_at: current timestamp                                        │
│   - item_results: transformed array                                        │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│ DATABASE OPERATIONS (inspectionApi.ts):                                     │
│                                                                             │
│ 1. GENERATE SUBMISSION ID:                                                  │
│    • crypto.randomUUID() → submissionId                                    │
│                                                                             │
│ 2. CREATE MAIN SUBMISSION RECORD:                                           │
│    • INSERT INTO inspection_submissions:                                   │
│      - submission_id: generated UUID                                       │
│      - vehicle_number: from form                                           │
│      - trip_id: from form (optional)                                       │
│      - form_version_id: from form                                          │
│      - completed_by: opsTeamId (FK to ops_team.id)                         │
│      - completed_at: timestamp                                             │
│      - status: 'Completed'                                                 │
│                                                                             │
│ 3. CREATE ITEM RESULTS:                                                     │
│    • FOR EACH item_result:                                                 │
│      - Generate UUID for each result                                       │
│      - INSERT INTO inspection_item_results:                                │
│        * id: generated UUID                                                │
│        * submission_id: main submission ID                                  │
│        * item_id: form item ID                                             │
│        * result_value: user input (stored as JSONB)                        │
│        * result_status: 'Pass'/'Fail'/'N/A'                                │
│        * notes: user notes                                                 │
│                                                                             │
│ 4. PROCESS VIA RPC:                                                         │
│    • process_inspection_submission() RPC called                             │
│    • Server-side workflow processing                                        │
│    • Automatic workflow trigger checking                                    │
│    • Server-side workflow action execution                                  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│ SUCCESS/ERROR HANDLING:                                                     │
│ • If successful → navigate to /inspections/schedules with success message  │
│ • If error → show error message, stay on form                              │
│ • Always → setSubmitting(false)                                            │
└─────────────────────────────────────────────────────────────────────────────┘

KEY FUNCTIONS INVOLVED:
┌─────────────────────────────────────────────────────────────────────────────┐
│ Frontend (InspectionFormFillPage.tsx):                                     │
│ • handleSubmit() - Main submission handler                                 │
│ • validateForm() - Form validation                                         │
│ • handleValueChange() - Updates formData state                             │
│ • handleStatusChange() - Updates item status                               │
│ • handleNotesChange() - Updates item notes                                 │
│                                                                             │
│ Backend (inspectionApi.ts):                                                │
│ • submitInspectionForm() - Main API function                               │
│ • process_inspection_submission() RPC - Server-side processing             │
│ • loadWorkflows() - Load form workflows                                    │
│                                                                             │
│ Database Tables:                                                            │
│ • inspection_submissions - Main submission record                          │
│ • inspection_item_results - Individual item results                        │
│ • inspection_workflows - Workflow definitions                              │
│ • inspection_workflow_actions - Workflow actions                           │
│ • ops_team - Team member authentication                                    │
└─────────────────────────────────────────────────────────────────────────────┘

DATA TRANSFORMATION EXAMPLES:
┌─────────────────────────────────────────────────────────────────────────────┐
│ formData (React State):                                                    │
│ {                                                                           │
│   "item-123": { value: "Pass", status: "pass", notes: "Good condition" },  │
│   "item-456": { value: "50", status: "pass", notes: "" }                   │
│ }                                                                           │
│                                    ↓                                       │
│ itemResults (API Payload):                                                 │
│ [                                                                           │
│   {                                                                         │
│     item_id: "item-123",                                                   │
│     result_value: "Pass",                                                  │
│     result_status: "Pass",                                                 │
│     notes: "Good condition"                                                │
│   },                                                                        │
│   {                                                                         │
│     item_id: "item-456",                                                   │
│     result_value: "50",                                                    │
│     result_status: "Pass",                                                 │
│     notes: ""                                                              │
│   }                                                                         │
│ ]                                                                           │
└─────────────────────────────────────────────────────────────────────────────┘

ERROR HANDLING:
┌─────────────────────────────────────────────────────────────────────────────┐
│ • Foreign Key Violations: opsTeamId must exist in ops_team table           │
│ • Validation Errors: Required fields must be filled                        │
│ • Database Errors: Network/connection issues                               │
│ • Workflow Errors: Workflow execution failures                             │
└─────────────────────────────────────────────────────────────────────────────┘
===============================================================================
*/

// Helper function to parse trip_id format (e.g., "980_20250920")
const parseTripId = (tripId: string) => {
  if (!tripId || !tripId.includes('_')) {
    return null;
  }
  
  const [serviceId, dateStr] = tripId.split('_');
  
  if (!serviceId || !dateStr || dateStr.length !== 8) {
    return null;
  }
  
  // Parse date from YYYYMMDD format
  const year = dateStr.substring(0, 4);
  const month = dateStr.substring(4, 6);
  const day = dateStr.substring(6, 8);
  
  const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  
  if (isNaN(date.getTime())) {
    return null;
  }
  
  // Format date as "20 September 2025"
  const formattedDate = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  
  return {
    serviceId,
    date: formattedDate
  };
};

export default function InspectionFormFillPage() {
  const { formVersionId } = useParams<{ formVersionId: string }>();
  const navigate = useNavigate();
  const { user, opsTeamId } = useAuth();
  const { toast } = useToast();
  
  // Get URL search parameters
  const urlParams = new URLSearchParams(window.location.search);
  const vehicleNumberFromUrl = urlParams.get('vehicle_number');
  const tripIdFromUrl = urlParams.get('trip_id');
  const submissionIdFromUrl = urlParams.get('submission_id');
  const [form, setForm] = useState<InspectionForm | null>(null);
  const [sections, setSections] = useState<InspectionFormSection[]>([]);
  const [items, setItems] = useState<InspectionFormItem[]>([]);
  const [formData, setFormData] = useState<FormData>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [vehicleNumber, setVehicleNumber] = useState(vehicleNumberFromUrl || '');
  const [tripId, setTripId] = useState(tripIdFromUrl || '');
  const [notes, setNotes] = useState('');

  // Helper function to get localStorage key for this form
  const getStorageKey = () => {
    if (!formVersionId) return null;
    return `inspection_form_${formVersionId}_${vehicleNumber || 'no_vehicle'}_${tripId || 'no_trip'}`;
  };

  // Save form state to localStorage
  const saveFormState = () => {
    const storageKey = getStorageKey();
    if (!storageKey) return;
    
    try {
      const stateToSave = {
        formData,
        notes,
        vehicleNumber,
        tripId,
        timestamp: Date.now()
      };
      localStorage.setItem(storageKey, JSON.stringify(stateToSave));
    } catch (error) {
      console.error('Error saving form state to localStorage:', error);
    }
  };

  // Load form state from localStorage
  const loadFormState = (): { formData: FormData; notes: string; vehicleNumber: string; tripId: string } | null => {
    const storageKey = getStorageKey();
    if (!storageKey) return null;
    
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Only restore if saved within last 24 hours
        const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
        if (parsed.timestamp && parsed.timestamp > oneDayAgo) {
          return {
            formData: parsed.formData || {},
            notes: parsed.notes || '',
            vehicleNumber: parsed.vehicleNumber || '',
            tripId: parsed.tripId || ''
          };
        }
      }
    } catch (error) {
      console.error('Error loading form state from localStorage:', error);
    }
    return null;
  };

  // Clear form state from localStorage
  const clearFormState = () => {
    const storageKey = getStorageKey();
    if (!storageKey) return;
    
    try {
      localStorage.removeItem(storageKey);
    } catch (error) {
      console.error('Error clearing form state from localStorage:', error);
    }
  };
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [vehicleSearchQuery, setVehicleSearchQuery] = useState('');
  const [isVehicleDropdownOpen, setIsVehicleDropdownOpen] = useState(false);
  const [existingIssues, setExistingIssues] = useState<{[itemId: string]: ExistingIssue[]}>({});
  
  // Halt feature state
  const [isHalted, setIsHalted] = useState(false);
  
  // Status update dialog states
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<ExistingIssue | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [closingNote, setClosingNote] = useState('');

  // Debounced search query for better performance
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');

  // Debounce the search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(vehicleSearchQuery);
    }, 150); // 150ms debounce

    return () => clearTimeout(timer);
  }, [vehicleSearchQuery]);

  // Filter vehicles based on debounced search query
  const filteredVehicles = React.useMemo(() => {
    if (!debouncedSearchQuery.trim()) return vehicles;
    const searchLower = debouncedSearchQuery.toLowerCase();
    return vehicles.filter(vehicle => 
      vehicle.vehicle_number.toLowerCase().includes(searchLower) ||
      (vehicle.make_model && vehicle.make_model.toLowerCase().includes(searchLower))
    );
  }, [vehicles, debouncedSearchQuery]);

  useEffect(() => {
    if (formVersionId) {
      loadFormData();
    }
  }, [formVersionId]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (isVehicleDropdownOpen && !target.closest('.vehicle-dropdown-container')) {
        setIsVehicleDropdownOpen(false);
        setVehicleSearchQuery('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isVehicleDropdownOpen]);

  // Load vehicles on component mount
  useEffect(() => {
    loadVehicles();
  }, []);

  // Save form state to localStorage whenever formData, notes, vehicleNumber, or tripId changes
  useEffect(() => {
    if (formVersionId && Object.keys(formData).length > 0) {
      // Use a ref to avoid stale closure issues
      const timer = setTimeout(() => {
        const storageKey = getStorageKey();
        if (!storageKey) return;
        
        try {
          const stateToSave = {
            formData,
            notes,
            vehicleNumber,
            tripId,
            timestamp: Date.now()
          };
          localStorage.setItem(storageKey, JSON.stringify(stateToSave));
        } catch (error) {
          console.error('Error saving form state to localStorage:', error);
        }
      }, 100); // Small delay to batch updates
      
      return () => clearTimeout(timer);
    }
  }, [formData, notes, vehicleNumber, tripId, formVersionId]);

  // Load existing issues when vehicle number or items change
  useEffect(() => {
    if (vehicleNumber && items.length > 0) {
      loadExistingIssues(vehicleNumber);
    }
  }, [vehicleNumber, items]);

  // Debug function to test issue fetching
  const debugFetchIssues = async () => {
    const { data, error } = await supabase
      .from('issues' as any)
      .select('*')
      .eq('vehicle_number', vehicleNumber)
      .in('status', ['Open', 'In_Progress', 'Reopened']); // Only show non-closed issues
    
    
    // Show the source_item_id values to understand the mismatch
    if (data && data.length > 0) {
      const issuesData = data as any[];
    }
  };

  // Call debug function when vehicle changes
  useEffect(() => {
    if (vehicleNumber) {
      debugFetchIssues();
    }
  }, [vehicleNumber]);

  const loadVehicles = async () => {
    try {
      setVehiclesLoading(true);
      const vehiclesData = await fetchVehicles();
      setVehicles(vehiclesData);
    } catch (error) {
      console.error('Error loading vehicles:', error);
      toast({
        title: "Error",
        description: "Failed to load vehicles. Please try again.",
        variant: "destructive",
      });
    } finally {
      setVehiclesLoading(false);
    }
  };

  const loadFormData = async () => {
    try {
      setLoading(true);
      
      const [formData, sectionsData, itemsData] = await Promise.all([
        getInspectionForm(formVersionId!),
        loadSections(formVersionId!),
        loadItems(formVersionId!)
      ]);
      
      if (!formData) {
        throw new Error('Form not found');
      }
      
      setForm(formData);
      setSections(sectionsData);
      setItems(itemsData);
      
      // Try to restore saved form state from localStorage
      // Need to get storage key with current vehicleNumber and tripId
      const storageKey = `inspection_form_${formVersionId}_${vehicleNumber || 'no_vehicle'}_${tripId || 'no_trip'}`;
      let savedState = null;
      
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          // Only restore if saved within last 24 hours
          const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
          if (parsed.timestamp && parsed.timestamp > oneDayAgo) {
            savedState = {
              formData: parsed.formData || {},
              notes: parsed.notes || '',
              vehicleNumber: parsed.vehicleNumber || '',
              tripId: parsed.tripId || ''
            };
          }
        }
      } catch (error) {
        console.error('Error loading form state from localStorage:', error);
      }
      
      if (savedState && Object.keys(savedState.formData).length > 0) {
        // Restore saved state - merge with items to ensure all items exist
        const restoredFormData: FormData = {};
        itemsData.forEach(item => {
          if (savedState.formData[item.item_id]) {
            restoredFormData[item.item_id] = savedState.formData[item.item_id];
          } else {
            // Item not in saved data, initialize with defaults
            restoredFormData[item.item_id] = {
              value: '',
              status: 'pass',
              notes: ''
            };
          }
        });
        setFormData(restoredFormData);
        setNotes(savedState.notes);
        if (savedState.vehicleNumber && !vehicleNumberFromUrl) {
          setVehicleNumber(savedState.vehicleNumber);
        }
        if (savedState.tripId && !tripIdFromUrl) {
          setTripId(savedState.tripId);
        }
      } else {
        // Initialize form data with default values
        const initialFormData: FormData = {};
        itemsData.forEach(item => {
          initialFormData[item.item_id] = {
            value: '',
            status: 'pass',
            notes: ''
          };
        });
        setFormData(initialFormData);
      }
    } catch (error) {
      console.error('Error loading form data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Function to load existing issues for all items when vehicle changes
  const loadExistingIssues = async (vehicleNumber: string) => {
    if (!vehicleNumber || items.length === 0) return;
    
    
    const issuesMap: {[itemId: string]: ExistingIssue[]} = {};
    
    // Load issues for each item
    for (const item of items) {
      const issues = await fetchExistingIssues(vehicleNumber, item.item_id, item.item_name);
      if (issues.length > 0) {
        issuesMap[item.item_id] = issues;
      }
    }
    
    setExistingIssues(issuesMap);
  };

  const handleItemChange = (itemId: string, value: string, status?: 'pass' | 'fail' | 'na', notes?: string, photo_url?: string | string[]) => {
    setFormData(prev => {
      const updated = {
        ...prev,
        [itemId]: {
          ...prev[itemId],
          value,
          ...(status && { status }),
          ...(notes && { notes }),
          ...(photo_url && { photo_url })
        }
      };
      // Save to localStorage after state update
      setTimeout(() => saveFormState(), 0);
      return updated;
    });
  };

  const handleStatusChange = (itemId: string, status: 'pass' | 'fail' | 'na') => {
    setFormData(prev => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        status
      }
    }));
  };

  const handleNotesChange = (itemId: string, notes: string) => {
    setFormData(prev => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        notes
      }
    }));
  };

  const getItemStatusColor = (status: 'pass' | 'fail' | 'na') => {
    switch (status) {
      case 'pass':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'fail':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'na':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getItemStatusIcon = (status: 'pass' | 'fail' | 'na') => {
    switch (status) {
      case 'pass':
        return <CheckCircle className="w-4 h-4" />;
      case 'fail':
        return <XCircle className="w-4 h-4" />;
      case 'na':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <AlertCircle className="w-4 h-4" />;
    }
  };

  // Helper function to determine if photo is required for an item
  const isPhotoRequired = (item: InspectionFormItem, itemData: any) => {
    const value = itemData.value;
    const options = item.options;
    const rules = item.rules;

    // For Number items
    if (item.item_type === 'Number') {
      const numericValue = parseFloat(value);
      if (isNaN(numericValue)) return false;

      const minValue = options?.min_value || rules?.range?.min;
      const maxValue = options?.max_value || rules?.range?.max;
      
      // Check if value is outside range (fail condition)
      const isOutOfRange = (minValue !== null && minValue !== undefined && numericValue < minValue) ||
                          (maxValue !== null && maxValue !== undefined && numericValue > maxValue);
      
      if (isOutOfRange && options?.require_photo_fail) {
        return true;
      }
      
      // Check if value is within range (pass condition)
      const isInRange = (minValue === null || minValue === undefined || numericValue >= minValue) &&
                       (maxValue === null || maxValue === undefined || numericValue <= maxValue);
      
      if (isInRange && options?.require_photo_pass) {
        return true;
      }
    }

    // For Dropdown items
    if (item.item_type === 'Dropdown') {
      const choices = options?.choices || [];
      const selectedChoice = choices.find((choice: any) => choice.value === value);
      
      if (selectedChoice) {
        // Check if selected choice is marked as fail
        if (selectedChoice.fail_if_chosen && options?.require_photo_fail) {
          return true;
        }
        
        // Check if selected choice is not marked as fail (pass condition)
        if (!selectedChoice.fail_if_chosen && options?.require_photo_pass) {
          return true;
        }
      }
    }

    // For Pass/Fail items
    if (item.item_type === 'Pass/Fail') {
      if (value === 'pass' && options?.require_photo_pass) {
        return true;
      }
      if (value === 'fail' && options?.require_photo_fail) {
        return true;
      }
    }

    return false;
  };

  // Function to update issue status
  const updateIssueStatus = async (issueId: string, newStatus: string, notes?: string) => {
    try {
      // Build update object without foreign key references that might fail
      const updateData: any = { 
        status: newStatus
      };

      // Only add timestamp fields, skip the user ID references to avoid foreign key issues
      if (newStatus === 'Resolved') {
        updateData.resolved_at = new Date().toISOString();
      }
      if (newStatus === 'Closed') {
        updateData.closed_at = new Date().toISOString();
      }

      // Add notes if provided
      if (notes && notes.trim()) {
        updateData.closing_remarks = notes.trim();
      }

      const { error } = await supabase
        .from('issues' as any)
        .update(updateData)
        .eq('id', issueId);

      if (error) throw error;

      // Reload existing issues to reflect the change
      if (vehicleNumber) {
        await loadExistingIssues(vehicleNumber);
      }

      toast({
        title: "Success",
        description: `Issue status updated to ${newStatus}`,
      });
    } catch (error) {
      console.error('Error updating issue status:', error);
      toast({
        title: "Error",
        description: "Failed to update issue status",
        variant: "destructive",
      });
    }
  };

  // Status update handlers
  const handleResolveWithNote = (issue: ExistingIssue) => {
    setSelectedIssue(issue);
    setResolutionNote('');
    setResolveDialogOpen(true);
  };

  const handleCloseWithNote = (issue: ExistingIssue) => {
    setSelectedIssue(issue);
    setClosingNote('');
    setCloseDialogOpen(true);
  };

  const confirmResolveWithNote = async () => {
    if (!selectedIssue || !resolutionNote.trim()) {
      alert('Please provide a resolution note.');
      return;
    }

    try {
      await updateIssueStatus(selectedIssue.id, 'Resolved', resolutionNote);
      setResolveDialogOpen(false);
      setSelectedIssue(null);
      setResolutionNote('');
    } catch (error) {
      console.error('Error resolving issue:', error);
    }
  };

  const confirmCloseWithNote = async () => {
    if (!selectedIssue || !closingNote.trim()) {
      alert('Please provide a closing note.');
      return;
    }

    try {
      await updateIssueStatus(selectedIssue.id, 'Closed', closingNote);
      setCloseDialogOpen(false);
      setSelectedIssue(null);
      setClosingNote('');
    } catch (error) {
      console.error('Error closing issue:', error);
    }
  };

  // Status color coding function (same as IssuesPage)
  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'Open': return 'bg-gray-100 text-gray-800';
      case 'In_Progress': return 'bg-blue-100 text-blue-800';
      case 'Resolved': return 'bg-green-100 text-green-800';
      case 'Closed': return 'bg-gray-100 text-gray-600';
      case 'Reopened': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  // Component to display existing issues for an item
  const renderExistingIssues = (itemId: string) => {
    const issues = existingIssues[itemId] || [];
    if (issues.length === 0) return null;

    return (
      <div className="mt-3 space-y-3">
        {issues.map((issue) => {
            // Remove prefixes if they exist
            let itemName = issue.summary || 'Item';
            if (itemName.includes('Inspection Item Failed:')) {
              itemName = itemName.replace('Inspection Item Failed:', '').trim();
            }
            if (itemName.includes('Driver Complaints:')) {
              itemName = itemName.replace('Driver Complaints:', '').trim();
            }
            
            // Create a shorter title - just show the item name
            const shortTitle = itemName.length > 20 
              ? `${itemName.substring(0, 20)}...`
              : itemName;

            return (
              <div key={issue.id} className="p-2 bg-gray-50 rounded-lg border">
                {/* Line 1: Issue heading and Reported date - side by side */}
                <div className="flex items-center justify-between mb-0.5">
                  <button
                    onClick={() => {
                      // Save form state before navigating
                      const storageKey = `inspection_form_${formVersionId}_${vehicleNumber || 'no_vehicle'}_${tripId || 'no_trip'}`;
                      try {
                        const stateToSave = {
                          formData,
                          notes,
                          vehicleNumber,
                          tripId,
                          timestamp: Date.now()
                        };
                        localStorage.setItem(storageKey, JSON.stringify(stateToSave));
                      } catch (error) {
                        console.error('Error saving form state before navigation:', error);
                      }
                      navigate(`/issues/${issue.issue_number}`, { 
                        state: { 
                          fromInspectionFormFill: true, 
                          formVersionId: formVersionId,
                          vehicleNumber: vehicleNumber,
                          tripId: tripId,
                          submissionId: submissionIdFromUrl
                        } 
                      });
                    }}
                    className="text-sm font-bold text-black hover:text-blue-800 underline cursor-pointer text-left"
                  >
                    #{issue.issue_number} {shortTitle}
                  </button>
                  <p className="text-xs text-gray-600 font-bold">
                    Rep: {new Date(issue.reported_at).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </p>
                </div>
                
                {/* Line 3: Status field with dropdown */}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600 font-medium">Status:</span>
                    <Select
                      value={issue.status}
                      onValueChange={(value) => {
                        if (value === 'Resolved') {
                          handleResolveWithNote(issue);
                        } else if (value === 'Closed') {
                          handleCloseWithNote(issue);
                        } else {
                          updateIssueStatus(issue.id, value);
                        }
                      }}
                    >
                      <SelectTrigger className={`h-7 flex-1 text-xs font-medium ${
                        issue.status === 'Open' ? 'bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-200' :
                        issue.status === 'In_Progress' ? 'bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200' :
                        issue.status === 'Resolved' ? 'bg-green-100 text-green-800 border-green-200 hover:bg-green-200' :
                        issue.status === 'Closed' ? 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200' :
                        issue.status === 'Reopened' ? 'bg-red-100 text-red-800 border-red-200 hover:bg-red-200' :
                        'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'
                      }`}>
                        <SelectValue placeholder={`Current: ${issue.status.replace('_', ' ')}`} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Open">Open</SelectItem>
                        <SelectItem value="In_Progress">In Progress</SelectItem>
                        <SelectItem value="Resolved">Resolved</SelectItem>
                        <SelectItem value="Closed">Closed</SelectItem>
                        <SelectItem value="Reopened">Reopened</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            );
          })}
      </div>
    );
  };

  const renderItemInput = (item: InspectionFormItem) => {
    const itemData = formData[item.item_id] || { value: '', status: 'pass', notes: '' };
    const isReadOnly = isHalted; // Disable when halt is enabled

    switch (item.item_type) {
      case 'Free Text':
        return (
          <Input
            value={itemData.value}
            onChange={(e) => handleItemChange(item.item_id, e.target.value)}
            placeholder="Enter description..."
            className="w-full"
            disabled={isReadOnly}
          />
        );

      case 'Number':
        return (
          <Input
            type="number"
            value={itemData.value}
            onChange={(e) => handleItemChange(item.item_id, e.target.value)}
            placeholder="Enter number..."
            className="w-full"
            disabled={isReadOnly}
          />
        );

      case 'Dropdown':
        const options = item.options?.choices as DropdownOption[] || [];
        return (
          <Select value={itemData.value} onValueChange={(value) => {
            // Find the selected option to determine if it's a fail condition
            const selectedOption = options.find(option => option.label === value);
            const status = selectedOption?.fail_if_chosen ? 'fail' : 'pass';
            handleItemChange(item.item_id, value, status);
          }} disabled={isReadOnly}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select an option..." />
            </SelectTrigger>
            <SelectContent>
              {options.map((option, index) => (
                <SelectItem key={index} value={option.label}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case 'Pass/Fail':
        const passLabel = item.options?.pass_label || 'Pass';
        const failLabel = item.options?.fail_label || 'Fail';
        const enableNA = item.options?.enable_NA || false;
        
        return (
          <div className="flex flex-wrap gap-2 sm:gap-4">
            <Button
              variant={itemData.value === 'pass' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleItemChange(item.item_id, 'pass', 'pass')}
              className={`flex-1 sm:flex-none ${itemData.value === 'pass' ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
              disabled={isReadOnly}
            >
              <CheckCircle className="w-4 h-4 mr-1" />
              {passLabel}
            </Button>
            <Button
              variant={itemData.value === 'fail' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleItemChange(item.item_id, 'fail', 'fail')}
              className={`flex-1 sm:flex-none ${itemData.value === 'fail' ? 'bg-red-600 hover:bg-red-700' : ''}`}
              disabled={isReadOnly}
            >
              <XCircle className="w-4 h-4 mr-1" />
              {failLabel}
            </Button>
            {enableNA && (
              <Button
                variant={itemData.value === 'N/A' ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleItemChange(item.item_id, 'N/A', 'na')}
                className={`flex-1 sm:flex-none ${itemData.value === 'N/A' ? 'bg-gray-600 hover:bg-gray-700' : ''}`}
                disabled={isReadOnly}
              >
                <MinusCircle className="w-4 h-4 mr-1" />
                N/A
              </Button>
            )}
          </div>
        );

      case 'DateTime':
        const datetimeType = item.rules?.datetime_type || item.options?.datetime_type || 'date_only';
        
        // Check if field name indicates time should be included
        const fieldNameLower = item.item_name.toLowerCase();
        const timeKeywords = ['time', 'arrival', 'departure', 'start', 'end', 'schedule'];
        const hasTimeKeyword = timeKeywords.some(keyword => fieldNameLower.includes(keyword));
        
        // Show time if explicitly configured or if field name suggests time is needed
        const showTime = datetimeType === 'date_and_time' || hasTimeKeyword;
        
        // Convert string value to Date object for DatePicker
        const dateValue = itemData.value ? new Date(itemData.value) : undefined;
        
        return (
          <DatePicker
            date={dateValue}
            setDate={(date) => {
              if (date) {
                // Convert Date object back to string format
                let dateString: string;
                if (showTime) {
                  // For date and time, use ISO string format
                  dateString = date.toISOString();
                } else {
                  // For date only, use YYYY-MM-DD format
                  dateString = date.toISOString().split('T')[0];
                }
                handleItemChange(item.item_id, dateString);
              } else {
                handleItemChange(item.item_id, '');
              }
            }}
            showTime={showTime}
            placeholderText={showTime ? "Select date & time" : "Select date"}
            disabled={isReadOnly}
          />
        );

      case 'Signature':
        return (
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
            <Input
              value={itemData.value}
              onChange={(e) => handleItemChange(item.item_id, e.target.value)}
              placeholder="Enter your name"
              className="w-full mt-2"
              disabled={isReadOnly}
            />
          </div>
        );

      case 'Meter Entry':
        return (
          <Input
            type="number"
            value={itemData.value}
            onChange={(e) => handleItemChange(item.item_id, e.target.value)}
            placeholder="Enter odometer reading..."
            className="w-full"
            disabled={isReadOnly}
          />
        );

      case 'Number':
        return (
          <Input
            type="number"
            min="0"
            max="100"
            value={itemData.value}
            onChange={(e) => handleItemChange(item.item_id, e.target.value)}
            placeholder="Enter percentage (0-100)..."
            className="w-full"
            disabled={isReadOnly}
          />
        );

      case 'Number':
        return (
          <Input
            value={itemData.value}
            onChange={(e) => handleItemChange(item.item_id, e.target.value)}
            placeholder="Enter fraction (e.g., 1/2)..."
            className="w-full"
            disabled={isReadOnly}
          />
        );

      case 'Photo':
        return (
          <ImageUpload
            onImageUploaded={(urls) => handleItemChange(item.item_id, itemData.value, undefined, undefined, urls)}
            currentImages={Array.isArray(itemData.photo_url) ? itemData.photo_url : (itemData.photo_url ? [itemData.photo_url] : [])}
            disabled={isReadOnly}
            itemId={item.item_id}
            submissionId={formVersionId}
          />
        );

      case 'Complaints':
        const complaints = itemData.value ? JSON.parse(itemData.value) : [];
        const maxComplaints = item.options?.max_complaints || 10;
        const placeholderText = item.options?.placeholder_text || 'Enter complaint details...';
        const enablePhotos = item.options?.enable_photos || false;

        const addComplaint = () => {
          if (complaints.length < maxComplaints && !isReadOnly) {
            const newComplaints = [...complaints, { text: '', photos: [] }];
            // Only set status to 'fail' if there are actual complaints with text
            const hasComplaints = newComplaints.some((complaint: any) => 
              (typeof complaint === 'string' ? complaint : complaint.text) && 
              (typeof complaint === 'string' ? complaint : complaint.text).trim()
            );
            const status = hasComplaints ? 'fail' : 'pass';
            handleItemChange(item.item_id, JSON.stringify(newComplaints), status);
          }
        };

        const removeComplaint = (index: number) => {
          if (isReadOnly) return;
          const newComplaints = complaints.filter((_: any, i: number) => i !== index);
          // Check if there are still complaints after removal
          const hasComplaints = newComplaints.some((complaint: any) => 
            (typeof complaint === 'string' ? complaint : complaint.text) && 
            (typeof complaint === 'string' ? complaint : complaint.text).trim()
          );
          const status = hasComplaints ? 'fail' : 'pass';
          handleItemChange(item.item_id, JSON.stringify(newComplaints), status);
        };

        const updateComplaint = (index: number, value: string) => {
          if (isReadOnly) return;
          const newComplaints = [...complaints];
          if (typeof newComplaints[index] === 'string') {
            // Convert old string format to new object format
            newComplaints[index] = { text: value, photos: [] };
          } else {
            newComplaints[index] = { ...newComplaints[index], text: value };
          }
          
          // Always keep the complaint in the array while user is editing
          // The filtering will happen on form submission to prevent empty issues
          const hasComplaints = newComplaints.some((complaint: any) => {
            const complaintText = typeof complaint === 'string' ? complaint : complaint.text || '';
            return complaintText && complaintText.trim();
          });
          const status = hasComplaints ? 'fail' : 'pass';
          handleItemChange(item.item_id, JSON.stringify(newComplaints), status);
        };

        const updateComplaintPhotos = (index: number, photos: string[]) => {
          if (isReadOnly) return;
          const newComplaints = [...complaints];
          if (typeof newComplaints[index] === 'string') {
            // Convert old string format to new object format
            newComplaints[index] = { text: newComplaints[index], photos };
          } else {
            newComplaints[index] = { ...newComplaints[index], photos };
          }
          handleItemChange(item.item_id, JSON.stringify(newComplaints));
        };

        return (
          <div className="space-y-3">
            {complaints.map((complaint: any, index: number) => {
              const complaintText = typeof complaint === 'string' ? complaint : complaint.text || '';
              const complaintPhotos = typeof complaint === 'string' ? [] : complaint.photos || [];
              
              return (
                <div key={index} className="space-y-2">
                  <div className="flex gap-2 items-start">
                    <div className="flex-1">
                      <Textarea
                        value={complaintText}
                        onChange={(e) => updateComplaint(index, e.target.value)}
                        placeholder={`${placeholderText} ${index + 1}`}
                        className="min-h-[40px] resize-none"
                        rows={1}
                        disabled={isReadOnly}
                      />
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      {/* Photo Upload Dropdown Button */}
                      <div className="relative">
                         <input
                           type="file"
                           accept="image/*"
                           capture="environment"
                           onChange={(e) => {
                             e.preventDefault();
                             e.stopPropagation();
                             const files = e.target.files;
                             if (files && files.length > 0) {
                               // Handle camera capture
                               const file = files[0];
                               const reader = new FileReader();
                               reader.onload = (event) => {
                                 const imageUrl = event.target?.result as string;
                                 const newPhotos = [...complaintPhotos, imageUrl];
                                 updateComplaintPhotos(index, newPhotos);
                               };
                               reader.readAsDataURL(file);
                             }
                             // Clear the input to allow selecting the same file again
                             e.target.value = '';
                           }}
                           className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                           id={`camera-${item.item_id}-${index}`}
                         />
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const files = e.target.files;
                            if (files && files.length > 0) {
                              // Handle gallery upload
                              const newPhotos = [...complaintPhotos];
                              Array.from(files).forEach((file) => {
                                const reader = new FileReader();
                                reader.onload = (event) => {
                                  const imageUrl = event.target?.result as string;
                                  newPhotos.push(imageUrl);
                                  updateComplaintPhotos(index, newPhotos);
                                };
                                reader.readAsDataURL(file);
                              });
                            }
                            // Clear the input to allow selecting the same file again
                            e.target.value = '';
                          }}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          id={`gallery-${item.item_id}-${index}`}
                        />
                        
                        <div className="relative">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="px-2 h-8 w-8"
                            disabled={isReadOnly}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              // Create a simple dropdown menu
                              const menu = document.createElement('div');
                              menu.className = 'absolute top-8 right-0 bg-white border border-gray-200 rounded-md shadow-lg z-50 min-w-[120px]';
                              menu.innerHTML = `
                                <button class="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2" onclick="document.getElementById('camera-${item.item_id}-${index}').click(); this.parentElement.remove();">
                                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                  </svg>
                                  Camera
                                </button>
                                <button class="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2" onclick="document.getElementById('gallery-${item.item_id}-${index}').click(); this.parentElement.remove();">
                                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                  </svg>
                                  Gallery
                                </button>
                              `;
                              
                              // Remove any existing menu
                              const existingMenu = document.querySelector(`[data-menu="${item.item_id}-${index}"]`);
                              if (existingMenu) existingMenu.remove();
                              
                              // Add menu to button's parent
                              menu.setAttribute('data-menu', `${item.item_id}-${index}`);
                              document.querySelector(`[data-button="${item.item_id}-${index}"]`)?.parentElement?.appendChild(menu);
                              
                              // Close menu when clicking outside
                              setTimeout(() => {
                                const closeMenu = (e: Event) => {
                                  if (!menu.contains(e.target as Node) && !(e.target as Element).closest(`[data-button="${item.item_id}-${index}"]`)) {
                                    menu.remove();
                                    document.removeEventListener('click', closeMenu);
                                  }
                                };
                                document.addEventListener('click', closeMenu);
                              }, 0);
                            }}
                            data-button={`${item.item_id}-${index}`}
                          >
                            <Camera className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      
                      {/* Remove Button */}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => removeComplaint(index)}
                        className="px-2 h-8 w-8 border-red-300 text-red-600 hover:bg-red-50 hover:border-red-400"
                        title="Remove complaint"
                        disabled={isReadOnly}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  
                  {/* Photo Previews */}
                  {complaintPhotos.length > 0 && (
                    <div className="flex flex-wrap gap-2 items-center">
                      {complaintPhotos.map((photo: string, photoIndex: number) => (
                        <div key={photoIndex} className="relative group">
                          <img
                            src={photo}
                            alt={`Complaint photo ${photoIndex + 1}`}
                            className="w-12 h-12 object-cover rounded border border-gray-200"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const newPhotos = complaintPhotos.filter((_, idx) => idx !== photoIndex);
                              updateComplaintPhotos(index, newPhotos);
                            }}
                            className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center text-xs hover:bg-red-600 transition-colors opacity-0 group-hover:opacity-100"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            
            {complaints.length < maxComplaints && (
              <Button
                type="button"
                variant="outline"
                onClick={addComplaint}
                className="w-full border-dashed border-2 border-gray-300 hover:border-gray-400 bg-transparent hover:bg-gray-50"
                disabled={isReadOnly}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Complaint
              </Button>
            )}
            
            {complaints.length > 0 && (
              <div className="text-sm text-gray-500 text-center">
                {complaints.length} of {maxComplaints} complaints added
              </div>
            )}
          </div>
        );

      default:
        return (
          <Input
            value={itemData.value}
            onChange={(e) => handleItemChange(item.item_id, e.target.value)}
            placeholder="Enter value..."
            className="w-full"
            disabled={isReadOnly}
          />
        );
    }
  };

  const validateForm = (): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];
    
    // Skip validation if form is halted
    if (isHalted) {
      return {
        isValid: true,
        errors: []
      };
    }
    
    if (!vehicleNumber.trim()) {
      errors.push('Vehicle number is required');
    }
    
    // Check required form items
    items.forEach(item => {
      const isRequired = item.options?.required;
      const itemData = formData[item.item_id];
      
      if (isRequired) {
        // Check if the field has a value based on item type
        let hasValue = false;
        
        if (itemData?.value !== undefined && itemData.value !== null) {
          // For text-based fields, check if not empty after trimming
          if (typeof itemData.value === 'string') {
            hasValue = itemData.value.trim() !== '';
          } else if (typeof itemData.value === 'number') {
            // For numbers, check if it's not NaN
            hasValue = !isNaN(itemData.value);
          } else if (typeof itemData.value === 'boolean') {
            // For booleans, they're always valid if they exist
            hasValue = true;
          } else {
            // For other types (objects, arrays), consider them valid if they exist
            hasValue = true;
          }
        }
        
        if (!hasValue) {
          errors.push(`${item.item_name} is required`);
        }
      }

      // Check photo requirements
      if (isPhotoRequired(item, itemData)) {
        const photoUrl = itemData?.photo_url;
        if (!photoUrl || 
            (typeof photoUrl === 'string' && photoUrl.trim() === '') ||
            (Array.isArray(photoUrl) && photoUrl.length === 0)) {
          errors.push(`${item.item_name} requires a photo`);
        } else {
        }
      }
    });
    
    return {
      isValid: errors.length === 0,
      errors
    };
  };

  // Note: processComplaints function removed - now handled by backend RPC function

  // Note: fixComplaintsStatus function removed - now handled by backend RPC function

  // Note: createIssueFromComplaint function removed - now handled by backend RPC function

  const handleSubmit = async () => {
    const validation = validateForm();
    
    if (!validation.isValid) {
      toast({
        title: "Validation Error",
        description: (
          <div>
            {validation.errors.map((err, idx) => (
              <div key={idx}>{err}</div>
            ))}
          </div>
        ),
        variant: "destructive",
        duration: 3000, // Show toast for 5 seconds
      });
      return;
    }

    // Check if we have a valid opsTeamId for submission
    if (!opsTeamId) {
      toast({
        title: "Authentication Error",
        description: "Unable to identify your team member ID. Please contact support.",
        variant: "destructive",
      });
      return;
    }

    try {
      setSubmitting(true);
      
      const itemResults = Object.entries(formData).map(([itemId, data]) => {
        const item = items.find(i => i.item_id === itemId);
        
        // For complaints fields, if there are complaints entered, status should be Fail
        let resultStatus = data.status === 'pass' ? 'Pass' : data.status === 'fail' ? 'Fail' : 'N/A';
        
        if (item?.item_type === 'Complaints' && data.value) {
          try {
            const complaints = JSON.parse(data.value);
            const hasComplaints = complaints.some((complaint: any) => {
              const complaintText = typeof complaint === 'string' ? complaint : complaint.text || '';
              return complaintText && complaintText.trim();
            });
            if (hasComplaints) {
              resultStatus = 'Fail';
            }
          } catch (parseError) {
            console.error('Error parsing complaints for status check:', parseError);
          }
        }
        
        // Handle result_value properly - don't double-encode strings
        let resultValue = data.value;
        if (data.value && typeof data.value === 'string') {
          // Check if the value looks like JSON (starts with [ or {)
          if (data.value.trim().startsWith('[') || data.value.trim().startsWith('{')) {
            try {
              resultValue = JSON.parse(data.value);
            } catch (parseError) {
              // If JSON parsing fails, keep the original string value
              resultValue = data.value;
            }
          } else {
            // For simple strings like "fail", "pass", "N/A", keep them as plain strings
            resultValue = data.value;
          }
        }

        const itemResult = {
          item_id: itemId,
          result_value: resultValue,
          result_status: resultStatus,
          notes: data.notes,
          photo_url: Array.isArray(data.photo_url) ? JSON.stringify(data.photo_url) : data.photo_url
        };
        
        
        return itemResult;
      });


      const result = await submitInspectionForm({
        vehicle_number: vehicleNumber,
        trip_id: tripId || undefined,
        form_version_id: form.form_version_id,
        submitted_by: opsTeamId || user?.id || 'unknown',
        submitted_at: new Date().toISOString(),
        notes: notes || undefined,
        status: isHalted ? 'Skipped' : 'Completed',
        item_results: itemResults
      });

      // Note: Driver complaint issues are now automatically created by the backend RPC function
      // No need for frontend processing - the save_submissions RPC handles this

      // Add a small delay to ensure database updates are complete
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Clear saved form state after successful submission
      clearFormState();
      
      // Navigate to the submission view page
      navigate(`/inspections/submissions/${result.submission_id}/view`, { 
        state: { 
          message: 'Inspection submitted successfully!',
          type: 'success'
        }
      });
    } catch (error) {
      console.error('Error submitting inspection:', error);
      alert('Failed to submit inspection. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading inspection form...</p>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="text-center py-12">
        <h3 className="text-lg font-medium text-gray-900 mb-2">Form not found</h3>
        <p className="text-gray-600 mb-4">The requested inspection form could not be found.</p>
        <Button onClick={() => navigate('/inspections/schedules')}>
          Back to Schedules
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="relative">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/inspections/schedules')}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="text-2xl font-semibold">{form.name}</h1>
            <div className="flex items-center justify-between">
              <p className="text-gray-600">{form.description}</p>
              {/* Halt Toggle - Positioned aside description */}
              <div className="flex items-center space-x-2 ml-4">
                <span className="text-sm font-medium text-gray-600">Halt</span>
                <button
                  onClick={() => setIsHalted(!isHalted)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 flex-shrink-0 ${
                    isHalted ? 'bg-red-600' : 'bg-gray-200'
                  }`}
                  style={{ minWidth: '44px', minHeight: '24px' }}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform flex-shrink-0 ${
                      isHalted ? 'translate-x-6' : 'translate-x-1'
                    }`}
                    style={{ minWidth: '16px', minHeight: '16px' }}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Halt Mode Banner */}
      {isHalted && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center space-x-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <div>
              <h3 className="text-sm font-medium text-red-800">Vehicle Inspection Halted</h3>
              <p className="text-sm text-red-600">
                This inspection will be marked as "Skipped".
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Vehicle Information */}
      <Card>
        <CardHeader>
          <CardTitle>Vehicle Information</CardTitle>
          <CardDescription>Enter the vehicle details for this inspection</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="vehicleNumber">Vehicle Number *</Label>
            <div className="relative vehicle-dropdown-container">
              {/* Custom Dropdown Trigger */}
              <button
                type="button"
                onClick={() => setIsVehicleDropdownOpen(!isVehicleDropdownOpen)}
                disabled={vehiclesLoading || !!vehicleNumberFromUrl}
                className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className={vehicleNumber ? "text-foreground" : "text-muted-foreground"}>
                  {vehiclesLoading 
                    ? "Loading vehicles..." 
                    : vehicleNumber 
                      ? vehicles.find(v => v.vehicle_number === vehicleNumber)?.vehicle_number + 
                        (vehicles.find(v => v.vehicle_number === vehicleNumber)?.make_model 
                          ? ` - ${vehicles.find(v => v.vehicle_number === vehicleNumber)?.make_model}` 
                          : '')
                      : "Select a vehicle..."
                  }
                </span>
                <ChevronDown className="h-4 w-4 opacity-50" />
              </button>

              {/* Custom Dropdown Content */}
              {isVehicleDropdownOpen && !vehicleNumberFromUrl && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg">
                  {/* Search Input */}
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                      <Input
                        placeholder="Search vehicles..."
                        value={vehicleSearchQuery}
                        onChange={(e) => setVehicleSearchQuery(e.target.value)}
                        className="pl-8"
                        autoFocus
                      />
                    </div>
                  </div>
                  
                  {/* Vehicle List */}
                  <div className="max-h-60 overflow-y-auto">
                    {vehicles.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-gray-500">
                        No vehicles found
                      </div>
                    ) : filteredVehicles.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-gray-500">
                        No vehicles match your search
                      </div>
                    ) : (
                      filteredVehicles.map((vehicle) => (
                        <button
                          key={vehicle.vehicle_number}
                          type="button"
                          onClick={() => {
                            setVehicleNumber(vehicle.vehicle_number);
                            setIsVehicleDropdownOpen(false);
                            setVehicleSearchQuery('');
                          }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
                        >
                          {vehicle.vehicle_number}
                          {vehicle.make_model && ` - ${vehicle.make_model}`}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Trip ID Information - Readonly */}
          {tripId && (() => {
            const tripInfo = parseTripId(tripId);
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Service ID</Label>
                  <Input
                    value={tripInfo?.serviceId || tripId}
                    readOnly
                    className="bg-gray-50 text-gray-700"
                  />
                </div>
                <div>
                  <Label>Trip Date</Label>
                  <Input
                    value={tripInfo?.date || 'Invalid date format'}
                    readOnly
                    className="bg-gray-50 text-gray-700"
                  />
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* Default Section Items (without section heading) */}
      {(() => {
        const defaultSection = sections.find(section => section.name === 'Default Section');
        if (defaultSection) {
          const defaultSectionItems = items.filter(item => item.section_id === defaultSection.id);
          if (defaultSectionItems.length > 0) {
            return (
              <div className="space-y-2">
                {defaultSectionItems.map((item) => {
                  const itemData = formData[item.item_id] || { value: '', status: 'pass', notes: '' };
                  const isRequired = item.options?.required;
                  
                  return (
                    <Card key={item.item_id} className="mb-3">
                      <CardContent className="pt-4 pb-4">
                        <div className="grid grid-cols-1 md:grid-cols-[12rem,1fr,8rem] gap-3 md:gap-4 items-start">
                          <div className="md:w-48 w-full">
                            <Label className={`text-lg font-semibold break-words ${isRequired ? 'text-blue-600' : 'text-gray-700'}`}>
                              {item.item_name}
                              {isRequired && <span className="text-blue-500 ml-1">*</span>}
                            </Label>
                          </div>
                          <div className="w-full space-y-3">
                            {renderItemInput(item)}
                            {renderExistingIssues(item.item_id)}
                            {isPhotoRequired(item, itemData) && (
                              <div className="mt-3">
                                <Label className="text-sm font-medium text-red-600 mb-2 block">
                                  Photo Required *
                                </Label>
                                <ImageUpload
                                  onImageUploaded={(urls) => {
                                    const currentData = formData[item.item_id] || { value: '', status: 'pass', notes: '' };
                                    handleItemChange(item.item_id, currentData.value, currentData.status, currentData.notes, urls);
                                  }}
                                  currentImages={Array.isArray(itemData.photo_url) ? itemData.photo_url : (itemData.photo_url ? [itemData.photo_url] : [])}
                                  disabled={false}
                                  itemId={item.item_id}
                                  submissionId={formVersionId}
                                />
                              </div>
                            )}
                          </div>
                          <div className="md:w-32 w-full">
                            <Textarea
                              id={`notes-${item.item_id}`}
                              value={itemData.notes || ''}
                              onChange={(e) => handleNotesChange(item.item_id, e.target.value)}
                              placeholder="Notes..."
                              rows={1}
                              className="text-xs"
                              disabled={isHalted}
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            );
          }
        }
        return null;
      })()}

      {/* Other Form Sections */}
      {sections
        .filter(section => section.name !== 'Default Section')
        .map((section) => {
        const sectionItems = items.filter(item => item.section_id === section.id);
        
        return (
          <Card key={section.id}>
            <CardHeader>
              <CardTitle>{section.name}</CardTitle>
              {section.description && (
                <CardDescription>{section.description}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              {sectionItems.map((item) => {
                const itemData = formData[item.item_id] || { value: '', status: 'pass', notes: '' };
                const isRequired = item.options?.required;
                
                return (
                  <Card key={item.item_id} className="mb-3">
                    <CardContent className="pt-4 pb-4">
                      <div className="grid grid-cols-1 md:grid-cols-[12rem,1fr,8rem] gap-3 md:gap-4 items-start">
                        <div className="md:w-48 w-full">
                          <Label className={`text-lg font-semibold break-words ${isRequired ? 'text-blue-600' : 'text-gray-700'}`}>
                            {item.item_name}
                            {isRequired && <span className="text-blue-500 ml-1">*</span>}
                          </Label>
                        </div>
                        <div className="w-full space-y-3">
                          {renderItemInput(item)}
                          {renderExistingIssues(item.item_id)}
                          {isPhotoRequired(item, itemData) && (
                            <div className="mt-3">
                              <Label className="text-sm font-medium text-red-600 mb-2 block">
                                Photo Required *
                              </Label>
                              <ImageUpload
                                onImageUploaded={(urls) => {
                                  const currentData = formData[item.item_id] || { value: '', status: 'pass', notes: '' };
                                  handleItemChange(item.item_id, currentData.value, currentData.status, currentData.notes, urls);
                                }}
                                currentImages={Array.isArray(itemData.photo_url) ? itemData.photo_url : (itemData.photo_url ? [itemData.photo_url] : [])}
                                disabled={false}
                                itemId={item.item_id}
                                submissionId={formVersionId}
                              />
                            </div>
                          )}
                        </div>
                        <div className="md:w-32 w-full">
                          <Textarea
                            id={`notes-${item.item_id}`}
                            value={itemData.notes || ''}
                            onChange={(e) => handleNotesChange(item.item_id, e.target.value)}
                            placeholder="Notes..."
                            rows={1}
                            className="text-xs"
                            disabled={isHalted}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </CardContent>
          </Card>
        );
      })}


      {/* Submit Button */}
      <div className="flex justify-end space-x-4 pb-6">
        <Button
          variant="outline"
          onClick={() => navigate('/inspections/forms')}
        >
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={submitting || !vehicleNumber.trim()}
          className={isHalted ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"}
        >
          {submitting ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              {isHalted ? 'Skipping...' : 'Submitting...'}
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              {isHalted ? 'Skip Inspection' : 'Submit Inspection'}
            </>
          )}
        </Button>
      </div>

      {/* Resolve Issue Dialog */}
      <Dialog open={resolveDialogOpen} onOpenChange={setResolveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve Issue #{selectedIssue?.issue_number}</DialogTitle>
            <DialogDescription>
              Please provide resolution details to mark this issue as resolved.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700">Resolution Note *</label>
              <Textarea
                placeholder="Enter the resolution details or how the issue was fixed..."
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                className="mt-1"
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={confirmResolveWithNote}
              disabled={!resolutionNote.trim()}
              className="bg-green-600 hover:bg-green-700"
            >
              Resolve Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Issue Dialog */}
      <Dialog open={closeDialogOpen} onOpenChange={setCloseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close Issue #{selectedIssue?.issue_number}</DialogTitle>
            <DialogDescription>
              Please provide closing remarks to finalize this issue.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700">Closing Note *</label>
              <Textarea
                placeholder="Enter the resolution details or closing note..."
                value={closingNote}
                onChange={(e) => setClosingNote(e.target.value)}
                className="mt-1"
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={confirmCloseWithNote}
              disabled={!closingNote.trim()}
              className="bg-red-600 hover:bg-red-700"
            >
              Close Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}