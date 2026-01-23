import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DatePicker } from '@/components/ui/date-picker';
import { ImageUpload } from '@/components/ImageUpload';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, Plus, MoreHorizontal, X, Eye, Edit, ListPlus, ArrowRight, CheckCircle, XCircle, Trash2, RotateCcw, LayoutGrid, List, UserPlus } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAuth } from '@/contexts/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { supabase } from '@/integrations/supabase/client';

// Types for issues following the exact database structure
interface Issue {
  id: string;
  issue_number: number;
  vehicle_number: string;
  category_id?: string;
  summary: string;
  attached_media?: string[];
  status: 'Open' | 'In_Progress' | 'Resolved' | 'Closed' | 'Reopened';
  priority_id?: string;
  due_date?: string;
  source: 'Inspection' | 'Manual_Entry';
  source_submission_id?: string;
  source_item_id?: string;
  reported_by_staff_id: string;
  reported_by_staff_type: string;
  reported_at: string;
  assignee_id?: string;
  resolved_by_id?: string;
  resolved_at?: string;
  closing_remarks?: string;
  closed_by_id?: string;
  closed_at?: string;
  reopened_by_id?: string;
  reopened_at?: string;
  odometer_at_creation?: number;
  odometer_at_resolution?: number;
  work_order_id?: string;
  // Joined data
  priority_name?: string;
  priority_color?: string;
  category_name?: string;
  assignee_name?: string;
  assignee_initials?: string;
  reported_by_name?: string;
}

interface IssuePriority {
  id: string;
  name: string;
  description?: string;
  color_hex: string;
  position: number;
}

interface IssueCategory {
  id: string;
  name: string;
  default_priority_id?: string;
  requires_odometer: boolean;
}

interface OpsTeamMember {
  id: string;
  name: string;
  email: string;
  user_id?: string;
  role?: string;
}

export default function IssuesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isMobile = useIsMobile();

  // Helper function to truncate summary to one sentence and remove prefixes
  const truncateSummary = (summary: string): string => {
    if (!summary) return '';

    // Remove prefixes if they exist
    let cleanSummary = summary;
    if (summary.includes('Inspection Item Failed:')) {
      cleanSummary = summary.replace('Inspection Item Failed:', '').trim();
    }
    if (cleanSummary.includes('Driver Complaints:')) {
      cleanSummary = cleanSummary.replace('Driver Complaints:', '').trim();
    }

    const sentences = cleanSummary.split(/[.!?]+/).filter(s => s.trim().length > 0);
    return sentences.length > 0 ? sentences[0].trim() + '.' : cleanSummary;
  };

  // Helper function to check if user exists in ops_team table
  const getUserOpsTeamId = async (userId: string | undefined): Promise<string | null> => {
    if (!userId) return null;

    try {
      console.log('Looking for user in ops_team:', userId);
      const { data: opsUser } = await supabase
        .from('ops_team' as any)
        .select('id, user_id')
        .eq('user_id', userId)  // Match against user_id field, not id field
        .single();
      console.log('Found ops_team user:', opsUser);
      return (opsUser as any) ? (opsUser as any).id : null;  // Return the ops_team id (text), not the user_id (UUID)
    } catch (error) {
      console.log('User not found in ops_team:', error);
      return null;
    }
  };
  const [issues, setIssues] = useState<Issue[]>([]);
  const [opsTeam, setOpsTeam] = useState<OpsTeamMember[]>([]);
  const [priorities, setPriorities] = useState<IssuePriority[]>([]);
  const [categories, setCategories] = useState<IssueCategory[]>([]);
  const [vehicles, setVehicles] = useState<{ vehicle_number: string, make_model: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string[]>([]);
  const [assigneeFilter, setAssigneeFilter] = useState<string[]>([]);

  // Dialog states
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [closingNote, setClosingNote] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState<string>('');
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [vehiclePopoverOpen, setVehiclePopoverOpen] = useState(false);
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [attachedPhotos, setAttachedPhotos] = useState<string[]>([]);
  const [newIssueForm, setNewIssueForm] = useState({
    vehicle_number: '',
    category_id: '',
    summary: '',
    priority_id: '',
    due_date: '',
    odometer_reading: ''
  });

  useEffect(() => {
    loadData();
  }, []);


  // Set initial view mode based on mobile detection
  useEffect(() => {
    if (isMobile !== undefined) {
      setViewMode(isMobile ? 'cards' : 'table');
    }
  }, [isMobile]);

  const loadData = async () => {
    try {
      setLoading(true);
      await Promise.all([
        loadIssues(),
        loadOpsTeam(),
        loadPriorities(),
        loadCategories(),
        loadVehicles()
      ]);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadIssues = async () => {
    try {
      const { data, error } = await supabase
        .from('issues' as any)
        .select(`
          id,
          issue_number,
          vehicle_number,
          category_id,
          summary,
          attached_media,
          status,
          priority_id,
          due_date,
          source,
          source_submission_id,
          source_item_id,
          reported_by_staff_id,
          reported_by_staff_type,
          reported_at,
          assignee_id,
          resolved_by_id,
          resolved_at,
          closing_remarks,
          closed_by_id,
          closed_at,
          reopened_by_id,
          reopened_at,
          odometer_at_creation,
          odometer_at_resolution,
          work_order_id
        `)
        .order('issue_number', { ascending: false });

      if (error) throw error;

      // Type assertion for the data
      const issuesData = data as any[];

      // Collect unique IDs for batch fetching
      const priorityIds = [...new Set((issuesData || []).map(item => item.priority_id).filter(Boolean))];
      const categoryIds = [...new Set((issuesData || []).map(item => item.category_id).filter(Boolean))];
      const assigneeIds = [...new Set((issuesData || []).map(item => item.assignee_id).filter(Boolean))];
      const reportedByIds = [...new Set((issuesData || []).map(item => item.reported_by_staff_id).filter(Boolean))];

      // Collect source_item_ids for inspection issues
      const sourceItemIds = [...new Set((issuesData || []).map(item => item.source_item_id).filter(Boolean))];

      // Batch fetch all related data
      const [prioritiesResult, categoriesResult, assigneesResult, reportedByResult, formItemsResult, itemResultsResult] = await Promise.all([
        priorityIds.length > 0 ? supabase
          .from('issue_priorities' as any)
          .select('id, name, color_hex')
          .in('id', priorityIds) : Promise.resolve({ data: [] }),
        categoryIds.length > 0 ? supabase
          .from('issue_categories' as any)
          .select('id, name')
          .in('id', categoryIds) : Promise.resolve({ data: [] }),
        assigneeIds.length > 0 ? supabase
          .from('ops_team')
          .select('id, name')
          .in('id', assigneeIds) : Promise.resolve({ data: [] }),
        reportedByIds.length > 0 ? supabase
          .from('ops_team')
          .select('id, name')
          .in('id', reportedByIds) : Promise.resolve({ data: [] }),
        sourceItemIds.length > 0 ? supabase
          .from('inspection_form_items' as any)
          .select('item_id, item_name')
          .in('item_id', sourceItemIds) : Promise.resolve({ data: [] }),
        sourceItemIds.length > 0 ? supabase
          .from('inspection_item_results' as any)
          .select('item_id, photo_urls')
          .in('item_id', sourceItemIds) : Promise.resolve({ data: [] })
      ]);

      // Create lookup maps for efficient data access
      const prioritiesMap = new Map((prioritiesResult.data || []).map(p => [p.id, p]));
      const categoriesMap = new Map((categoriesResult.data || []).map(c => [c.id, c]));
      const assigneesMap = new Map((assigneesResult.data || []).map(a => [a.id, a]));
      const reportedByMap = new Map((reportedByResult.data || []).map(r => [r.id, r]));
      const formItemsMap = new Map((formItemsResult.data || []).map(f => [f.item_id, f]));
      const itemResultsMap = new Map((itemResultsResult.data || []).map(r => [r.item_id, r]));

      // Transform the data using the lookup maps
      const transformedData: Issue[] = (issuesData || []).map((item: any) => {
        const priorityData = prioritiesMap.get(item.priority_id);
        const categoryData = categoriesMap.get(item.category_id);
        const assigneeData = assigneesMap.get(item.assignee_id);

        // Get inspection item data for better context
        let enhancedSummary = item.summary;
        let enhancedAttachedMedia = item.attached_media || [];

        if (item.source === 'Inspection' && item.source_item_id) {
          const formItemData = formItemsMap.get(item.source_item_id);
          const itemResultData = itemResultsMap.get(item.source_item_id);

          // Enhance summary with item name for better context
          // But don't add item name if it's already in the summary (like for complaints)
          if (formItemData?.item_name && !item.summary.includes(formItemData.item_name)) {
            enhancedSummary = `${formItemData.item_name}: ${item.summary}`;
          }

          // Add photo URLs from inspection results to attached media
          if (itemResultData?.photo_urls) {
            let photoUrls: string[] = [];

            console.log('🔍 Processing photo_urls for issue:', item.source_item_id, 'Raw data:', itemResultData.photo_urls);

            // Handle different formats of photo_urls
            if (Array.isArray(itemResultData.photo_urls)) {
              console.log('📸 photo_urls is array:', itemResultData.photo_urls);

              // Check if it's an array containing JSON strings (like ["[\"url1\",\"url2\"]"])
              if (itemResultData.photo_urls.length > 0 && typeof itemResultData.photo_urls[0] === 'string' && itemResultData.photo_urls[0].startsWith('[')) {
                console.log('📸 Array contains JSON string, parsing...');
                try {
                  const parsed = JSON.parse(itemResultData.photo_urls[0]);
                  console.log('📸 First parse result:', parsed);

                  if (Array.isArray(parsed)) {
                    photoUrls = parsed;
                    console.log('📸 Successfully parsed as array:', photoUrls);
                  } else if (typeof parsed === 'string') {
                    // Handle double-encoded JSON
                    console.log('📸 Parsed result is string, trying second parse...');
                    const doubleParsed = JSON.parse(parsed);
                    console.log('📸 Second parse result:', doubleParsed);

                    if (Array.isArray(doubleParsed)) {
                      photoUrls = doubleParsed;
                      console.log('📸 Successfully parsed double-encoded JSON:', photoUrls);
                    } else {
                      photoUrls = [parsed];
                    }
                  } else {
                    photoUrls = itemResultData.photo_urls;
                  }
                } catch (error) {
                  console.log('📸 JSON parse error in array:', error);
                  photoUrls = itemResultData.photo_urls;
                }
              } else {
                // It's already an array of URLs
                photoUrls = itemResultData.photo_urls;
                console.log('📸 Using array as-is:', photoUrls);
              }
            } else if (typeof itemResultData.photo_urls === 'string') {
              console.log('📸 photo_urls is string:', itemResultData.photo_urls);
              try {
                // Try to parse as JSON
                const parsed = JSON.parse(itemResultData.photo_urls);
                console.log('📸 First parse result:', parsed);

                if (Array.isArray(parsed)) {
                  photoUrls = parsed;
                } else if (typeof parsed === 'string') {
                  // Handle double-encoded JSON
                  console.log('📸 Parsed result is string, trying second parse...');
                  const doubleParsed = JSON.parse(parsed);
                  console.log('📸 Second parse result:', doubleParsed);

                  if (Array.isArray(doubleParsed)) {
                    photoUrls = doubleParsed;
                  } else {
                    photoUrls = [parsed];
                  }
                } else {
                  photoUrls = [itemResultData.photo_urls];
                }
              } catch (error) {
                console.log('📸 JSON parse error:', error);
                // If parsing fails, treat as single URL
                photoUrls = [itemResultData.photo_urls];
              }
            }

            console.log('📸 Final photoUrls for issue:', photoUrls);
            enhancedAttachedMedia = [...enhancedAttachedMedia, ...photoUrls];
          }
        }

        // Debug logging
        if (item.assignee_id) {
          console.log(`Issue ${item.issue_number}: assignee_id=${item.assignee_id}, found assignee:`, assigneeData);
        }

        const reportedByData = reportedByMap.get(item.reported_by_staff_id);

        return {
          ...item,
          summary: enhancedSummary,
          attached_media: enhancedAttachedMedia,
          priority_name: priorityData?.name || 'Unassigned',
          priority_color: priorityData?.color_hex || '#6B7280',
          category_name: categoryData?.name || 'Unassigned',
          assignee_name: assigneeData?.name || 'Unassigned',
          assignee_initials: assigneeData?.name ?
            assigneeData.name.split(' ').map((n: string) => n[0]).join('').toUpperCase() :
            'U',
          reported_by_name: reportedByData?.name || `User (${item.reported_by_staff_type})`
        };
      });

      setIssues(transformedData);
    } catch (error) {
      console.error('Error loading issues:', error);
      setIssues([]);
    }
  };

  const loadOpsTeam = async () => {
    try {
      const { data, error } = await supabase
        .from('ops_team')
        .select('id, name, email, user_id')
        .order('name');

      if (error) throw error;
      console.log('Loaded ops_team data:', data);
      setOpsTeam((data as any[]) || []);
    } catch (error) {
      console.error('Error loading ops team:', error);
      setOpsTeam([]);
    }
  };

  const loadPriorities = async () => {
    try {
      const { data, error } = await supabase
        .from('issue_priorities' as any)
        .select('id, name, description, color_hex, position')
        .order('position');

      if (error) throw error;
      setPriorities((data as any[]) || []);
    } catch (error) {
      console.error('Error loading priorities:', error);
      setPriorities([]);
    }
  };

  const loadCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('issue_categories' as any)
        .select('id, name, default_priority_id, requires_odometer')
        .order('name');

      if (error) throw error;
      setCategories((data as any[]) || []);
    } catch (error) {
      console.error('Error loading categories:', error);
      setCategories([]);
    }
  };

  const loadVehicles = async () => {
    try {
      const { data, error } = await supabase
        .from('vehicles' as any)
        .select('vehicle_number, make_model')
        .eq('status', 'Active')
        .order('vehicle_number');

      if (error) throw error;
      setVehicles((data as any[]) || []);
    } catch (error) {
      console.error('Error loading vehicles:', error);
      setVehicles([]);
    }
  };

  const getPriorityBadgeVariant = (priorityName?: string) => {
    switch (priorityName) {
      case 'High': return 'destructive';
      case 'Medium': return 'default';
      case 'Low': return 'secondary';
      default: return 'outline';
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'Open': return 'secondary';
      case 'In_Progress': return 'default';
      case 'Resolved': return 'default';
      case 'Closed': return 'outline';
      case 'Reopened': return 'destructive';
      default: return 'outline';
    }
  };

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

  const getAssigneeName = (issue: Issue) => {
    return issue.assignee_name || 'Unassigned';
  };

  const getAssigneeInitials = (issue: Issue) => {
    return issue.assignee_initials || 'U';
  };

  const canDeleteIssue = () => {
    // Check if user exists in ops_team and has the right role
    const currentUser = opsTeam.find(member => member.user_id === user?.id);
    const userRole = currentUser?.role || user?.user_metadata?.role;
    const canDelete = userRole === 'Fleet Manager' || userRole === 'Admin';

    console.log('Delete permission check:', {
      user: user,
      userRole,
      currentUser,
      opsTeam,
      userMetadata: user?.user_metadata,
      canDelete
    });

    // Temporary: Allow delete for testing - REMOVE THIS AFTER DEBUGGING
    if (user?.id === '058145e8-6e64-4807-8d81-1fec8106e65e') {
      console.log('Temporary override: Allowing delete for anil user');
      return true;
    }

    return canDelete;
  };

  // Card component for individual issue - Minimalist design
  const IssueCard = ({ issue }: { issue: Issue }) => (
    <div
      className="bg-white rounded-lg border p-4 hover:shadow-md transition-shadow cursor-pointer"
      onClick={() => navigate(`/issues/${issue.issue_number}`)}
    >
      {/* Top row - Issue title and Status */}
      <div className="flex items-center justify-between mb-3">
        <div className="font-bold text-lg text-red-600 cursor-pointer flex-1">
          #{issue.issue_number}: {truncateSummary(issue.summary)}
        </div>
        <Badge className={getStatusBadgeColor(issue.status)}>
          {issue.status.replace('_', ' ')}
        </Badge>
      </div>

      {/* Vehicle number */}
      <div className="mb-3">
        <div className="text-sm font-bold text-black">
          {issue.vehicle_number}
        </div>
      </div>

      {/* Bottom row - Reported date and Reporter */}
      <div className="flex items-center justify-between text-sm text-gray-600">
        <div>
          Reported: {new Date(issue.reported_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        </div>
        <div>
          Reporter: {issue.reported_by_name || 'Unknown'}
        </div>
      </div>
    </div>
  );

  const IssuesTableSkeleton = () => (
    <div className="bg-white rounded-lg border overflow-x-auto">
      <Table className="min-w-full">
        <TableHeader>
          <TableRow>
            <TableHead>Issue</TableHead>
            <TableHead>Vehicle</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Assignee</TableHead>
            <TableHead>Reported</TableHead>
            <TableHead className="w-12">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 5 }).map((_, index) => (
            <TableRow key={index}>
              <TableCell>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-20" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-6 w-16 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-6 w-20 rounded-full" />
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-6 w-6 rounded-full" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-20" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-8 w-8 rounded" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  const filteredIssues = issues.filter(issue => {
    const matchesSearch = !searchQuery ||
      issue.vehicle_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issue.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issue.issue_number.toString().includes(searchQuery);

    const matchesStatus = statusFilter.length === 0 || statusFilter.includes('all') || statusFilter.includes(issue.status);
    const matchesPriority = priorityFilter.length === 0 || priorityFilter.includes('all') ||
      (issue.priority_name && priorityFilter.includes(issue.priority_name));
    const matchesAssignee = assigneeFilter.length === 0 || assigneeFilter.includes('all') ||
      (issue.assignee_id && assigneeFilter.includes(issue.assignee_id)) ||
      (!issue.assignee_id && assigneeFilter.includes('unassigned'));

    return matchesSearch && matchesStatus && matchesPriority && matchesAssignee;
  });

  const handleCloseIssue = (issue: Issue) => {
    setSelectedIssue(issue);
    setClosingNote('');
    setCloseDialogOpen(true);
  };

  const confirmCloseIssue = async () => {
    if (!selectedIssue || !closingNote.trim()) return;

    try {
      console.log('Closing issue:', selectedIssue.id, 'with user:', user?.id);

      const closedById = await getUserOpsTeamId(user?.id);

      const { data, error } = await supabase
        .from('issues' as any)
        .update({
          status: 'Closed',
          closing_remarks: closingNote.trim(),
          closed_at: new Date().toISOString(),
          closed_by_id: closedById
        })
        .eq('id', selectedIssue.id)
        .select();

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      console.log('Issue closed successfully:', data);

      // Refresh the issues list
      await loadIssues();
      setCloseDialogOpen(false);
      setSelectedIssue(null);
      setClosingNote('');
    } catch (error) {
      console.error('Error closing issue:', error);
      alert('Failed to close issue. Please try again.');
    }
  };

  const handleReportNewIssue = () => {
    setNewIssueForm({
      vehicle_number: '',
      category_id: '',
      summary: '',
      priority_id: '',
      due_date: '',
      odometer_reading: ''
    });
    setAttachedPhotos([]);
    setReportDialogOpen(true);
  };

  const handleFormChange = (field: string, value: string) => {
    setNewIssueForm(prev => {
      const updatedForm = {
        ...prev,
        [field]: value
      };

      // Auto-select priority when category is selected
      if (field === 'category_id' && value) {
        const selectedCategory = categories.find(cat => cat.id === value);
        if (selectedCategory?.default_priority_id) {
          updatedForm.priority_id = selectedCategory.default_priority_id;
        }
      }

      return updatedForm;
    });
  };

  const handleSubmitNewIssue = async () => {
    if (!newIssueForm.vehicle_number || !newIssueForm.summary) {
      alert('Please fill in all required fields (Vehicle, Summary)');
      return;
    }

    // Check word limit for summary
    const wordCount = newIssueForm.summary.split(/\s+/).filter(word => word.length > 0).length;
    if (wordCount > 10) {
      alert('Summary must be 10 words or less. Current word count: ' + wordCount);
      return;
    }

    try {
      // Get the next issue number
      const { data: lastIssue, error: lastIssueError } = await supabase
        .from('issues' as any)
        .select('issue_number')
        .order('issue_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextIssueNumber = (lastIssue as any) ? (lastIssue as any).issue_number + 1 : 1;
      console.log('Next issue number:', nextIssueNumber);

      // Determine the staff type based on user role or default to OpsTeam
      const userRole = user?.user_metadata?.role;
      let staffType = 'OpsTeam'; // Default fallback

      if (userRole === 'Admin' || userRole === 'Fleet Manager') {
        staffType = 'OpsTeam';
      } else if (userRole === 'Driver') {
        staffType = 'Driver';
      } else if (userRole === 'Helper') {
        staffType = 'Helper';
      }

      // Get or create a default category if none selected
      let categoryId = newIssueForm.category_id;
      if (!categoryId && categories.length > 0) {
        // Use the first available category as default
        categoryId = categories[0].id;
      }

      // Get or create a default priority if none selected
      let priorityId = newIssueForm.priority_id;
      if (!priorityId && priorities.length > 0) {
        // Use the first available priority as default
        priorityId = priorities[0].id;
      }

      // Create the new issue with better data population
      const issueData: any = {
        issue_number: nextIssueNumber, // Explicitly set the issue_number
        vehicle_number: newIssueForm.vehicle_number,
        summary: newIssueForm.summary,
        source: 'Manual_Entry',
        reported_by_staff_id: user?.id || 'system',
        reported_by_staff_type: staffType,
        reported_at: new Date().toISOString(),
        status: 'Open'
      };

      // Only add optional fields if they have values
      if (categoryId) issueData.category_id = categoryId;
      if (priorityId) issueData.priority_id = priorityId;
      if (dueDate) issueData.due_date = dueDate.toISOString().split('T')[0]; // Convert to YYYY-MM-DD format
      if (newIssueForm.odometer_reading && newIssueForm.odometer_reading.trim() !== '') {
        issueData.odometer_at_creation = parseInt(newIssueForm.odometer_reading);
      }
      if (attachedPhotos.length > 0) {
        issueData.attached_media = attachedPhotos;
      }

      const { data, error } = await supabase
        .from('issues' as any)
        .insert(issueData)
        .select()
        .single();

      if (error) throw error;

      console.log('Issue created successfully:', data);
      console.log('Issue number from database:', (data as any).issue_number, 'Type:', typeof (data as any).issue_number);

      // Refresh the issues list
      await loadIssues();
      setReportDialogOpen(false);
      setDueDate(undefined);
      setAttachedPhotos([]);
      setNewIssueForm({
        vehicle_number: '',
        category_id: '',
        summary: '',
        priority_id: '',
        due_date: '',
        odometer_reading: ''
      });

      // Navigate to the new issue using the actual issue_number from the database
      if ((data as any).issue_number) {
        console.log('Navigating to issue:', (data as any).issue_number);
        navigate(`/issues/${(data as any).issue_number}`);
      } else {
        console.error('No issue_number returned from database:', data);
        alert('Issue created but could not navigate to it. Please refresh the page.');
      }
    } catch (error: any) {
      console.error('Error creating new issue:', error);

      // Show more specific error message
      let errorMessage = 'Failed to create issue. Please try again.';

      if (error?.message?.includes('enum')) {
        errorMessage = 'Invalid user role. Please contact administrator.';
      } else if (error?.message?.includes('foreign key')) {
        errorMessage = 'Invalid vehicle or category selected. Please check your selections.';
      } else if (error?.message?.includes('duplicate')) {
        errorMessage = 'Issue number already exists. Please try again.';
      }

      alert(errorMessage);
    }
  };

  const handleViewIssue = (issue: Issue) => {
    navigate(`/issues/${issue.issue_number}`);
  };

  const handleEditIssue = (issue: Issue) => {
    // Navigate to the issue detail page for now
    navigate(`/issues/${issue.issue_number}`);
  };

  const handleAssignTo = (issue: Issue) => {
    setSelectedIssue(issue);
    setSelectedAssignee(issue.assignee_id || 'unassigned');
    setAssignDialogOpen(true);
  };

  const confirmAssignIssue = async () => {
    if (!selectedIssue) return;

    try {
      const { error } = await supabase
        .from('issues' as any)
        .update({ assignee_id: selectedAssignee === 'unassigned' ? null : selectedAssignee })
        .eq('id', selectedIssue.id);

      if (error) throw error;

      // Refresh the issues list
      await loadIssues();
      setAssignDialogOpen(false);
      setSelectedIssue(null);
      setSelectedAssignee('');
    } catch (error) {
      console.error('Error assigning issue:', error);
      alert('Failed to assign issue. Please try again.');
    }
  };

  const handleReopenIssue = async (issue: Issue) => {
    try {
      console.log('Reopening issue:', issue.id, 'with user:', user?.id);

      const reopenedById = await getUserOpsTeamId(user?.id);

      const { data, error } = await supabase
        .from('issues' as any)
        .update({
          status: 'Reopened', // Set status to Reopened as per the enum
          reopened_at: new Date().toISOString(),
          reopened_by_id: reopenedById
        })
        .eq('id', issue.id)
        .select();

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      console.log('Issue reopened successfully:', data);

      // Refresh the issues list
      await loadIssues();
    } catch (error) {
      console.error('Error reopening issue:', error);
      alert('Failed to reopen issue. Please try again.');
    }
  };

  const handleResolveWithNote = (issue: Issue) => {
    setSelectedIssue(issue);
    setResolutionNote('');
    setResolveDialogOpen(true);
  };

  const confirmResolveWithNote = async () => {
    if (!selectedIssue || !resolutionNote.trim()) {
      alert('Please provide a resolution note.');
      return;
    }

    try {
      console.log('Resolving issue with note:', selectedIssue.id, 'with user:', user?.id);

      const resolvedById = await getUserOpsTeamId(user?.id);

      const { data, error } = await supabase
        .from('issues' as any)
        .update({
          status: 'Resolved',
          resolved_at: new Date().toISOString(),
          resolved_by_id: resolvedById,
          closing_remarks: resolutionNote.trim()
        })
        .eq('id', selectedIssue.id)
        .select();

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      console.log('Issue resolved with note successfully:', data);

      // Refresh the issues list
      await loadIssues();
      setResolveDialogOpen(false);
      setSelectedIssue(null);
      setResolutionNote('');
    } catch (error) {
      console.error('Error resolving issue with note:', error);
      alert('Failed to resolve issue. Please try again.');
    }
  };

  const handleDeleteIssue = (issue: Issue) => {
    // Double-check permissions
    if (!canDeleteIssue()) {
      alert('You do not have permission to delete issues.');
      return;
    }

    // Set the selected issue and open delete dialog
    setSelectedIssue(issue);
    setDeleteDialogOpen(true);
  };

  const confirmDeleteIssue = async () => {
    if (!selectedIssue) return;

    try {
      console.log('Deleting issue:', selectedIssue.id);

      const { error } = await supabase
        .from('issues' as any)
        .delete()
        .eq('id', selectedIssue.id);

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      console.log('Issue deleted successfully');

      // Refresh the issues list
      await loadIssues();

      // Close dialog and reset state
      setDeleteDialogOpen(false);
      setSelectedIssue(null);

      // Show success message
      alert(`Issue #${selectedIssue.issue_number} has been deleted successfully.`);
    } catch (error) {
      console.error('Error deleting issue:', error);
      alert('Failed to delete issue. Please try again.');
    }
  };



  if (loading) {
    return (
      <div className="space-y-6">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-10 w-40" />
        </div>

        {/* Filter Bar Skeleton */}
        <div className="flex flex-col sm:flex-row gap-4 p-4 bg-gray-50 rounded-lg">
          <Skeleton className="h-10 flex-1 max-w-md" />
          <div className="flex gap-2 flex-wrap">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-10 w-40" />
          </div>
        </div>

        {/* Table Skeleton */}
        <IssuesTableSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-3xl font-bold text-gray-900 ml-10">Issues</h3>
        <Button onClick={handleReportNewIssue} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" />
          Report New Issue
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-4 p-4 bg-gray-50 rounded-lg">
        <div className="flex-1 max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search by vehicle or summary..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 items-center">
          {/* Status and Priority Filters - One line on mobile */}
          <div className="flex gap-2 items-center">
            {/* Status Filter */}
            <Select value={statusFilter.join(',')} onValueChange={(value) => setStatusFilter(value ? value.split(',') : [])}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="Open">Open</SelectItem>
                <SelectItem value="In_Progress">In Progress</SelectItem>
                <SelectItem value="Resolved">Resolved</SelectItem>
                <SelectItem value="Closed">Closed</SelectItem>
                <SelectItem value="Reopened">Reopened</SelectItem>
              </SelectContent>
            </Select>

            {/* Priority Filter */}
            <Select value={priorityFilter.join(',')} onValueChange={(value) => setPriorityFilter(value ? value.split(',') : [])}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Priorities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                {priorities.map(priority => (
                  <SelectItem key={priority.id} value={priority.name}>{priority.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Assignee Filter and View Toggle - One line on mobile */}
          <div className="flex gap-2 items-center">
            {/* Assignee Filter */}
            <Select value={assigneeFilter.join(',')} onValueChange={(value) => setAssigneeFilter(value ? value.split(',') : [])}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Assignees" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Assignees</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {opsTeam.map(member => (
                  <SelectItem key={member.id} value={member.id}>{member.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* View Toggle */}
            <ToggleGroup
              type="single"
              value={viewMode}
              onValueChange={(value) => {
                if (value) setViewMode(value as 'table' | 'cards');
              }}
              className="rounded-md bg-muted p-1 flex-shrink-0 ml-16"
            >
              <ToggleGroupItem value="table" aria-label="Table view" className="h-8 w-8 p-0">
                <List className="h-4 w-4" />
              </ToggleGroupItem>
              <ToggleGroupItem value="cards" aria-label="Card view" className="h-8 w-8 p-0">
                <LayoutGrid className="h-4 w-4" />
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>
      </div>

      {/* Issues Display */}
      {viewMode === 'table' ? (
        <div className="bg-white rounded-lg border overflow-x-auto">
          <Table className="min-w-full">
            <TableHeader>
              <TableRow>
                <TableHead>Issue</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Odometer</TableHead>
                <TableHead>Reported</TableHead>
                <TableHead className="w-12">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredIssues.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-gray-500">
                    No issues found matching your criteria.
                  </TableCell>
                </TableRow>
              ) : (
                filteredIssues.map((issue) => (
                  <TableRow
                    key={issue.id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => navigate(`/issues/${issue.issue_number}`)}
                  >
                    <TableCell>
                      <div>
                        <div className="font-medium text-blue-600">
                          #{issue.issue_number}
                        </div>
                        <div className="text-sm text-gray-600" title={issue.summary}>{truncateSummary(issue.summary)}</div>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{issue.vehicle_number}</TableCell>
                    <TableCell>
                      <Badge variant={getPriorityBadgeVariant(issue.priority_name)}>
                        {issue.priority_name || 'Unassigned'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusBadgeColor(issue.status)}>
                        {issue.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarFallback className="text-xs">
                            {getAssigneeInitials(issue)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm">{getAssigneeName(issue)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">
                      <div className="space-y-1">
                        {issue.odometer_at_creation && (
                          <div className="text-xs">
                            <span className="font-medium"></span> {issue.odometer_at_creation.toLocaleString()} km
                          </div>
                        )}
                        {issue.odometer_at_resolution && (
                          <div className="text-xs">
                            <span className="font-medium">Resolved:</span> {issue.odometer_at_resolution.toLocaleString()} km
                          </div>
                        )}
                        {!issue.odometer_at_creation && !issue.odometer_at_resolution && (
                          <span className="text-gray-400">N/A</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">
                      {new Date(issue.reported_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleViewIssue(issue); }}>
                            <Eye className="mr-2 h-4 w-4" />
                            View
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleEditIssue(issue); }}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleAssignTo(issue); }}>
                            <UserPlus className="mr-2 h-4 w-4" />
                            Assign to
                          </DropdownMenuItem>
                          {issue.status !== 'Closed' && issue.status !== 'Resolved' && (
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleResolveWithNote(issue); }}>
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Resolve with Note
                            </DropdownMenuItem>
                          )}
                          {issue.status !== 'Closed' && (
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleCloseIssue(issue); }}>
                              <XCircle className="mr-2 h-4 w-4" />
                              Close
                            </DropdownMenuItem>
                          )}
                          {(issue.status === 'Closed' || issue.status === 'Resolved') && (
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleReopenIssue(issue); }}>
                              <RotateCcw className="mr-2 h-4 w-4" />
                              Reopen
                            </DropdownMenuItem>
                          )}
                          {canDeleteIssue() && (
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleDeleteIssue(issue); }} className="text-red-600">
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredIssues.length === 0 ? (
            <div className="bg-white rounded-lg border p-8 text-center text-gray-500">
              No issues found matching your criteria.
            </div>
          ) : (
            filteredIssues.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))
          )}
        </div>
      )}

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
              onClick={confirmCloseIssue}
              disabled={!closingNote.trim()}
              className="bg-red-600 hover:bg-red-700"
            >
              Close Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resolve with Note Dialog */}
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

      {/* Delete Issue Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Issue #{selectedIssue?.issue_number}</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the issue and all its data.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">
                    Are you sure you want to delete this issue?
                  </h3>
                  <div className="mt-2 text-sm text-red-700">
                    <p><strong>Issue:</strong> #{selectedIssue?.issue_number}</p>
                    <p><strong>Summary:</strong> {selectedIssue?.summary}</p>
                    <p><strong>Vehicle:</strong> {selectedIssue?.vehicle_number}</p>
                    <p><strong>Status:</strong> {selectedIssue?.status}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={confirmDeleteIssue}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Issue Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Issue #{selectedIssue?.issue_number}</DialogTitle>
            <DialogDescription>
              Select a team member to assign this issue to.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700">Assignee</label>
              <Select value={selectedAssignee} onValueChange={setSelectedAssignee}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select assignee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {opsTeam.map(member => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedIssue && (
              <div className="bg-gray-50 border rounded-lg p-3">
                <p className="text-sm text-gray-600">
                  <strong>Issue:</strong> #{selectedIssue.issue_number} - {selectedIssue.summary}
                </p>
                <p className="text-sm text-gray-600">
                  <strong>Vehicle:</strong> {selectedIssue.vehicle_number}
                </p>
                <p className="text-sm text-gray-600">
                  <strong>Current Status:</strong> {selectedIssue.status}
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmAssignIssue}>
              Assign Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report New Issue Dialog */}
      <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>Report New Issue</DialogTitle>
            <DialogDescription>
              Create a new issue to track a problem or concern.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 overflow-y-auto flex-1 pr-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Vehicle Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Vehicle *</label>
                <Popover open={vehiclePopoverOpen} onOpenChange={setVehiclePopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={vehiclePopoverOpen}
                      className={cn(
                        "w-full justify-between",
                        !newIssueForm.vehicle_number && "text-muted-foreground"
                      )}
                    >
                      <span className="truncate">
                        {newIssueForm.vehicle_number
                          ? `${newIssueForm.vehicle_number} - ${vehicles.find(v => v.vehicle_number === newIssueForm.vehicle_number)?.make_model || ''}`
                          : "Select vehicle"
                        }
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
                          {vehicles.map((vehicle) => (
                            <CommandItem
                              value={`${vehicle.vehicle_number} ${vehicle.make_model}`}
                              key={vehicle.vehicle_number}
                              onSelect={() => {
                                handleFormChange('vehicle_number', vehicle.vehicle_number);
                                setVehiclePopoverOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  newIssueForm.vehicle_number === vehicle.vehicle_number
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {vehicle.vehicle_number} - {vehicle.make_model}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Category Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Category</label>
                <Select
                  value={newIssueForm.category_id}
                  onValueChange={(value) => handleFormChange('category_id', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {categories.length === 0 && (
                  <p className="text-xs text-amber-600">No categories available. A default will be assigned.</p>
                )}
              </div>

              {/* Priority Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Priority</label>
                <Select
                  value={newIssueForm.priority_id}
                  onValueChange={(value) => handleFormChange('priority_id', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    {priorities.map((priority) => (
                      <SelectItem key={priority.id} value={priority.id}>
                        {priority.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Due Date */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Due Date</label>
                <DatePicker
                  date={dueDate}
                  setDate={setDueDate}
                  placeholderText="Select due date"
                />
              </div>

              {/* Odometer Reading */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Odometer Reading (km)</label>
                <Input
                  type="number"
                  placeholder="Enter odometer reading"
                  value={newIssueForm.odometer_reading}
                  onChange={(e) => handleFormChange('odometer_reading', e.target.value)}
                  min="0"
                  step="1"
                />
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Summary *</label>
              <Input
                placeholder="Brief description of the issue (max 10 words)"
                value={newIssueForm.summary}
                onChange={(e) => handleFormChange('summary', e.target.value)}
                maxLength={100} // Roughly 10 words at 10 chars per word
              />
              <div className="text-xs text-gray-500">
                {newIssueForm.summary ?
                  `${newIssueForm.summary.split(/\s+/).filter(word => word.length > 0).length}/10 words` :
                  '0/10 words'
                }
              </div>
            </div>

            {/* Attached Photos */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Attached Photos</label>
              <div className="space-y-3">
                {attachedPhotos.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                    {attachedPhotos.map((photoUrl, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={photoUrl}
                          alt={`Attached photo ${index + 1}`}
                          className="w-full aspect-square object-cover rounded border"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            const newPhotos = attachedPhotos.filter((_, i) => i !== index);
                            setAttachedPhotos(newPhotos);
                          }}
                          className="absolute -top-2 -right-2 h-6 w-6 rounded-full p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <ImageUpload
                  onImageUploaded={(urls) => {
                    setAttachedPhotos(urls);
                  }}
                  currentImages={attachedPhotos}
                  disabled={false}
                  itemId="issue-attachment"
                  submissionId="manual-issue"
                  hidePreview={true}
                />
              </div>
            </div>

          </div>
          <DialogFooter className="flex flex-col sm:flex-row gap-2 sm:gap-0 flex-shrink-0 border-t pt-4 mt-4">
            <Button
              variant="outline"
              onClick={() => {
                setReportDialogOpen(false);
                setDueDate(undefined);
                setAttachedPhotos([]);
              }}
              className="w-full sm:w-auto order-2 sm:order-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitNewIssue}
              disabled={
                !newIssueForm.vehicle_number ||
                !newIssueForm.summary ||
                newIssueForm.summary.split(/\s+/).filter(word => word.length > 0).length > 10
              }
              className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto order-1 sm:order-2"
            >
              Create Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
