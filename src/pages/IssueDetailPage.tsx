import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  ArrowLeft, 
  Calendar, 
  User, 
  Car, 
  FileText, 
  MessageSquare, 
  Paperclip,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle,
  RotateCcw,
  Plus,
  X
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// Types for issue detail
interface IssueDetail {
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
  reported_by_initials?: string;
}

interface TimelineEvent {
  id: string;
  type: 'comment' | 'status_change' | 'assignment' | 'creation';
  content: string;
  user_name: string;
  user_initials: string;
  timestamp: string;
  icon: React.ReactNode;
}

interface OpsTeamMember {
  id: string;
  name: string;
  email: string;
}

export default function IssueDetailPage() {
  const { issue_number } = useParams<{ issue_number: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [issue, setIssue] = useState<IssueDetail | null>(null);
  const [opsTeam, setOpsTeam] = useState<OpsTeamMember[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [commentDialogOpen, setCommentDialogOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<string>('');
  const [statusNote, setStatusNote] = useState('');
  const [imagePreviewOpen, setImagePreviewOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string>('');

  // Handle back navigation based on where user came from
  const handleBackNavigation = () => {
    const navigationState = location.state as { 
      fromInspectionSubmission?: boolean; 
      inspectionSubmissionId?: string;
      fromInspectionFormFill?: boolean;
      formVersionId?: string;
      vehicleNumber?: string;
      tripId?: string;
      submissionId?: string;
    } | null;
    
    if (navigationState?.fromInspectionFormFill && navigationState?.formVersionId) {
      // Navigate back to the inspection form fill page
      const params = new URLSearchParams();
      if (navigationState.vehicleNumber) {
        params.set('vehicle_number', navigationState.vehicleNumber);
      }
      if (navigationState.tripId) {
        params.set('trip_id', navigationState.tripId);
      }
      if (navigationState.submissionId) {
        params.set('submission_id', navigationState.submissionId);
      }
      
      const queryString = params.toString();
      const url = `/inspections/schedules/${navigationState.formVersionId}/fill${queryString ? `?${queryString}` : ''}`;
      navigate(url);
    } else if (navigationState?.fromInspectionSubmission && navigationState?.inspectionSubmissionId) {
      // Navigate back to the inspection submission page
      navigate(`/inspections/submissions/${navigationState.inspectionSubmissionId}/view`);
    } else {
      // Default navigation to issues page
      navigate('/issues');
    }
  };

  useEffect(() => {
    if (issue_number) {
      loadIssueDetail();
      loadOpsTeam();
    }
  }, [issue_number]);

  const loadIssueDetail = async () => {
    try {
      setLoading(true);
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
        .eq('issue_number', parseInt(issue_number!))
        .single();

      if (error) throw error;
      
      // Type assertion for the data
      const issueData = data as any;

      // Fetch related data separately
      let priorityData = null;
      let categoryData = null;
      let assigneeData = null;
      let reportedByData = null;
      let formItemData = null;
      let itemResultData = null;

      // Fetch priority data
      if (issueData.priority_id) {
        try {
          const { data: priority } = await supabase
            .from('issue_priorities' as any)
            .select('name, color_hex')
            .eq('id', issueData.priority_id)
            .single();
          priorityData = priority;
        } catch (error) {
          console.log('Priority not found, using default');
        }
      }

      // Fetch category data
      if (issueData.category_id) {
        try {
          const { data: category } = await supabase
            .from('issue_categories' as any)
            .select('name')
            .eq('id', issueData.category_id)
            .single();
          categoryData = category;
        } catch (error) {
          console.log('Category not found, using default');
        }
      }

      // Fetch assignee data
      if (issueData.assignee_id) {
        try {
          const { data: assignee } = await supabase
            .from('ops_team' as any)
            .select('id, name')
            .eq('id', issueData.assignee_id)  // assignee_id should be the ops_team id (text)
            .single();
          assigneeData = assignee;
        } catch (error) {
          console.log('Assignee not found in ops_team');
        }
      }

      // Fetch reported by data - try multiple approaches based on staff_type
      if (issueData.reported_by_staff_id) {
        try {
          console.log('🔍 Fetching reported_by data for user_id:', issueData.reported_by_staff_id);
          // Query ops_team using id field (since reported_by_staff_id contains the id from ops_team)
          const { data: reportedBy, error: reportedByError } = await supabase
            .from('ops_team' as any)
            .select('id, name')
            .eq('id', issueData.reported_by_staff_id)  // Match against id field (not user_id)
            .single();
          
          if (reportedByError) {
            console.log('❌ Reported by error:', reportedByError);
            // Try alternative query without .single()
            const { data: reportedByAlt, error: reportedByAltError } = await supabase
              .from('ops_team' as any)
              .select('id, name')
              .eq('id', issueData.reported_by_staff_id);
            
            if (reportedByAltError) {
              console.log('❌ Alternative reported by error:', reportedByAltError);
            } else {
              console.log('✅ Alternative reported by success:', reportedByAlt);
              reportedByData = reportedByAlt?.[0] || null;
            }
          } else {
            console.log('✅ Reported by success:', reportedBy);
            reportedByData = reportedBy;
          }
        } catch (error) {
          console.log('❌ Reported by exception:', error);
        }
      }

      // Fetch inspection item data for better context
      if (issueData.source === 'Inspection' && issueData.source_item_id) {
        try {
          // Fetch form item data
          const { data: formItem } = await supabase
            .from('inspection_form_items' as any)
            .select('item_id, item_name')
            .eq('item_id', issueData.source_item_id)
            .single();
          formItemData = formItem;
        } catch (error) {
          console.log('Form item not found:', error);
        }

        try {
          // Fetch item result data for photo URLs - get the record from the same submission that created the issue
          console.log('🔍 Fetching inspection_item_results for item_id:', issueData.source_item_id);
          console.log('🔍 Source submission ID:', issueData.source_submission_id);
          
          const { data: itemResults, error: itemResultError } = await supabase
            .from('inspection_item_results' as any)
            .select('item_id, photo_urls, id, submission_id')
            .eq('item_id', issueData.source_item_id)
            .eq('submission_id', issueData.source_submission_id);
          
          if (itemResultError) {
            console.log('❌ Item result error:', itemResultError);
            itemResultData = null;
          } else {
            console.log('✅ Item result success:', itemResults);
            itemResultData = itemResults?.[0] || null;
            console.log('📸 Using record from same submission:', itemResultData);
          }
        } catch (error) {
          console.log('❌ Item result exception:', error);
        }
      }

      // Enhance summary and attached media with inspection item data
      let enhancedSummary = issueData.summary;
      let enhancedAttachedMedia = issueData.attached_media || [];
      
      console.log('🔍 Issue data:', {
        source: issueData.source,
        source_item_id: issueData.source_item_id,
        formItemData,
        itemResultData,
        original_attached_media: issueData.attached_media
      });
      
      if (issueData.source === 'Inspection' && issueData.source_item_id) {
        // Enhance summary with item name for better context
        // But don't add item name if it's already in the summary (like for complaints)
        if (formItemData?.item_name && !issueData.summary.includes(formItemData.item_name)) {
          enhancedSummary = `${formItemData.item_name}: ${issueData.summary}`;
        }
        
        // Add photo URLs from inspection results to attached media
      if (itemResultData?.photo_urls) {
          let photoUrls: string[] = [];
          
          console.log('🔍 Processing photo_urls for issue detail:', issueData.source_item_id, 'Raw data:', itemResultData.photo_urls);
          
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
          
          console.log('📸 Final photoUrls for issue detail:', photoUrls);
          console.log('📸 Enhanced attached media before adding photos:', enhancedAttachedMedia);
          enhancedAttachedMedia = [...enhancedAttachedMedia, ...photoUrls];
          console.log('📸 Enhanced attached media after adding photos:', enhancedAttachedMedia);
        }
      }

      // Transform the data with better fallbacks
      const transformedIssue: IssueDetail = {
        ...issueData,
        summary: enhancedSummary,
        attached_media: enhancedAttachedMedia,
        priority_name: priorityData?.name || 'Unassigned',
        priority_color: priorityData?.color_hex || '#6B7280',
        category_name: categoryData?.name || 'Unassigned',
        assignee_name: assigneeData?.name || 'Unassigned',
        assignee_initials: assigneeData?.name ? 
          assigneeData.name.split(' ').map((n: string) => n[0]).join('').toUpperCase() : 
          'U',
        reported_by_name: reportedByData?.name || `User (${issueData.reported_by_staff_type})`,
        reported_by_initials: reportedByData?.name ? 
          reportedByData.name.split(' ').map((n: string) => n[0]).join('').toUpperCase() : 
          issueData.reported_by_staff_type?.charAt(0)?.toUpperCase() || 'U'
      };

      console.log('🎯 Final transformed issue:', {
        issue_number: transformedIssue.issue_number,
        summary: transformedIssue.summary,
        attached_media: transformedIssue.attached_media,
        attached_media_length: transformedIssue.attached_media?.length || 0
      });

      console.log('🎯 Final transformed issue attached_media:', transformedIssue.attached_media);
      setIssue(transformedIssue);
      await loadTimeline(transformedIssue);
    } catch (error) {
      console.error('Error loading issue detail:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadOpsTeam = async () => {
    try {
      const { data, error } = await supabase
        .from('ops_team')
        .select('id, name, email')
        .order('name');

      if (error) throw error;
      setOpsTeam((data as any[]) || []);
    } catch (error) {
      console.error('Error loading ops team:', error);
      setOpsTeam([]);
    }
  };

  const loadTimeline = async (issueData: IssueDetail) => {
    try {
      const events: TimelineEvent[] = [];

      // Add creation event
      events.push({
        id: 'creation',
        type: 'creation',
        content: `Issue Opened by Workflow from ${issueData.source} ${issueData.source_submission_id || 'Manual Entry'}`,
        user_name: issueData.reported_by_name || 'System',
        user_initials: issueData.reported_by_initials || 'S',
        timestamp: issueData.reported_at,
        icon: <AlertCircle className="w-4 h-4" />
      });

      // Add assignment event if assigned
      if (issueData.assignee_name) {
        events.push({
          id: 'assignment',
          type: 'assignment',
          content: `Issue assigned to ${issueData.assignee_name}`,
          user_name: issueData.reported_by_name || 'System',
          user_initials: issueData.reported_by_initials || 'S',
          timestamp: issueData.reported_at,
          icon: <User className="w-4 h-4" />
        });
      }

      // Add status change events
      if (issueData.resolved_at) {
        events.push({
          id: 'resolved',
          type: 'status_change',
          content: `Issue resolved${issueData.closing_remarks ? `: ${issueData.closing_remarks}` : ''}`,
          user_name: issueData.assignee_name || 'System',
          user_initials: issueData.assignee_initials || 'S',
          timestamp: issueData.resolved_at,
          icon: <CheckCircle className="w-4 h-4" />
        });
      }

      if (issueData.closed_at) {
        events.push({
          id: 'closed',
          type: 'status_change',
          content: `Issue closed${issueData.closing_remarks ? `: ${issueData.closing_remarks}` : ''}`,
          user_name: issueData.assignee_name || 'System',
          user_initials: issueData.assignee_initials || 'S',
          timestamp: issueData.closed_at,
          icon: <XCircle className="w-4 h-4" />
        });
      }

      if (issueData.reopened_at) {
        events.push({
          id: 'reopened',
          type: 'status_change',
          content: 'Issue reopened',
          user_name: issueData.assignee_name || 'System',
          user_initials: issueData.assignee_initials || 'S',
          timestamp: issueData.reopened_at,
          icon: <RotateCcw className="w-4 h-4" />
        });
      }

      // Sort by timestamp (newest first)
      events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setTimeline(events);
    } catch (error) {
      console.error('Error loading timeline:', error);
    }
  };

  const handleAssigneeChange = async (newAssigneeId: string) => {
    if (!issue) return;

    try {
      const { error } = await supabase
        .from('issues' as any)
        .update({ assignee_id: newAssigneeId === 'unassigned' ? null : newAssigneeId })
        .eq('id', issue.id);

      if (error) throw error;

      // Refresh issue data
      await loadIssueDetail();
    } catch (error) {
      console.error('Error updating assignee:', error);
    }
  };

  const handleImagePreview = (imageUrl: string) => {
    setSelectedImage(imageUrl);
    setImagePreviewOpen(true);
  };

  const handleAddComment = async () => {
    if (!issue || !comment.trim()) return;

    try {
      // Add comment to timeline (you might want to store this in a separate comments table)
      const newEvent: TimelineEvent = {
        id: `comment-${Date.now()}`,
        type: 'comment',
        content: comment.trim(),
        user_name: user?.user_metadata?.name || 'Current User',
        user_initials: user?.user_metadata?.name ? 
          user.user_metadata.name.split(' ').map((n: string) => n[0]).join('').toUpperCase() : 
          'U',
        timestamp: new Date().toISOString(),
        icon: <MessageSquare className="w-4 h-4" />
      };

      setTimeline(prev => [newEvent, ...prev]);
      setComment('');
      setCommentDialogOpen(false);
    } catch (error) {
      console.error('Error adding comment:', error);
    }
  };

  const handleStatusUpdate = async () => {
    if (!issue || !newStatus) return;

    // Check if note is required for this status
    const requiresNote = newStatus === 'Resolved' || newStatus === 'Reopened' || newStatus === 'Closed';
    if (requiresNote && !statusNote.trim()) {
      alert('Please provide a note for this status change.');
      return;
    }

    try {
      // Get current user's ops_team ID
      const currentUserOpsTeam = opsTeam.find(member => member.email === user?.email);
      if (!currentUserOpsTeam) {
        alert('User not found in ops team. Please contact administrator.');
        return;
      }

      const updateData: any = {
        status: newStatus
      };

      // For resolved and closed, always update the closing_remarks (overwrite)
      if (newStatus === 'Resolved' || newStatus === 'Closed') {
        updateData.closing_remarks = statusNote.trim() || '';
      } else if (statusNote.trim()) {
        // For other statuses, only add note if provided
        updateData.closing_remarks = statusNote.trim();
      }

      // Set appropriate timestamps and user IDs based on status
      if (newStatus === 'Resolved') {
        updateData.resolved_at = new Date().toISOString();
        updateData.resolved_by_id = currentUserOpsTeam.id;
      } else if (newStatus === 'Closed') {
        updateData.closed_at = new Date().toISOString();
        updateData.closed_by_id = currentUserOpsTeam.id;
      } else if (newStatus === 'Reopened') {
        updateData.reopened_at = new Date().toISOString();
        updateData.reopened_by_id = currentUserOpsTeam.id;
      } else if (newStatus === 'In_Progress') {
        // Clear any previous resolution/closure data when moving to In Progress
        updateData.resolved_at = null;
        updateData.resolved_by_id = null;
        updateData.closed_at = null;
        updateData.closed_by_id = null;
        updateData.reopened_at = null;
        updateData.reopened_by_id = null;
      }

      const { error } = await supabase
        .from('issues' as any)
        .update(updateData)
        .eq('id', issue.id);

      if (error) throw error;

      // Refresh issue data
      await loadIssueDetail();
      setStatusDialogOpen(false);
      setNewStatus('');
      setStatusNote('');
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status. Please try again.');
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

  const getPriorityBadgeColor = (priorityName?: string) => {
    switch (priorityName) {
      case 'High': return 'bg-red-100 text-red-800 border-red-200';
      case 'Medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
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

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours} hours ago`;
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const isOverdue = (dueDate?: string) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  const IssueDetailSkeleton = () => (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header Skeleton */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <Skeleton className="h-8 w-24" />
              <div className="space-y-2">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-5 w-64" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-10 w-32" />
            </div>
          </div>
          <div className="mt-4">
            <Skeleton className="h-8 w-32 rounded-full" />
          </div>
        </div>

        {/* Two Column Layout Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column Skeleton */}
          <div className="lg:col-span-1 space-y-6">
            {/* Details Card Skeleton */}
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-20" />
              </CardHeader>
              <CardContent className="space-y-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <Skeleton className="h-4 w-4" />
                    <div className="space-y-1">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Context Card Skeleton */}
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-20" />
              </CardHeader>
              <CardContent className="space-y-4">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <Skeleton className="h-8 w-8 rounded-full" />
                    <div className="space-y-1 flex-1">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-4 w-32" />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Right Column Skeleton */}
          <div className="lg:col-span-2 space-y-6">
            {/* Attachments Card Skeleton */}
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-24" />
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <Skeleton key={index} className="aspect-square rounded-lg" />
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Timeline Card Skeleton */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-8 w-32" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="flex gap-3">
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-4 w-20" />
                          <Skeleton className="h-3 w-16" />
                        </div>
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-3/4" />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return <IssueDetailSkeleton />;
  }

  if (!issue) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Issue Not Found</h2>
        <p className="text-gray-600 mb-6">The issue you're looking for doesn't exist.</p>
        <Button onClick={handleBackNavigation}>
          <ArrowLeft className="w-4 h-4 mr-2" />
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 lg:max-w-5xl">
        {/* Header */}
        <div className="mb-3">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBackNavigation}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 truncate">
                    Issue #{issue.issue_number}
                  </h1>
                  <Badge className={`text-sm sm:text-base px-2 sm:px-3 py-1 flex-shrink-0 ${getPriorityBadgeColor(issue.priority_name)}`}>
                    {issue.priority_name || 'Unassigned'} Priority
                  </Badge>
                </div>
                <p className="text-sm sm:text-base lg:text-lg text-gray-600 mt-1">
                  {(() => {
                    let cleanSummary = issue.summary;
                    if (cleanSummary.includes('Inspection Item Failed:')) {
                      cleanSummary = cleanSummary.replace('Inspection Item Failed:', '').trim();
                    }
                    if (cleanSummary.includes('Driver Complaints:')) {
                      cleanSummary = cleanSummary.replace('Driver Complaints:', '').trim();
                    }
                    const words = cleanSummary.split(' ');
                    return words.slice(0, 10).join(' ') + (words.length > 10 ? '...' : '');
                  })()}
                </p>
              </div>
            </div>
            <div className="hidden sm:flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
              <Button 
                onClick={() => setStatusDialogOpen(true)}
                className="w-full sm:w-auto"
              >
                Update Status
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile-First Layout */}
        <div className="space-y-3 pb-20 sm:pb-3 lg:space-y-4">
          {/* Details Card */}
            <Card>
              <CardHeader className="lg:pb-3">
                <CardTitle className="flex items-center justify-between lg:text-lg">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    Details
                  </div>
                  <Badge className={`${getStatusBadgeColor(issue.status)} text-sm px-3 py-1`}>
                    {issue.status.replace('_', ' ')}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-0 lg:space-y-1">
                {issue.source_submission_id && (
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-gray-500 flex-shrink-0" />
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-500 flex-shrink-0">Source:</p>
                      <button 
                        className="text-blue-600 hover:text-blue-800 font-bold text-sm underline"
                        onClick={() => navigate(`/inspections/submissions/${issue.source_submission_id}/view`)}
                      >
                        {issue.source} #{issue.source_submission_id.slice(0, 8)}...
                      </button>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Car className="w-4 h-4 text-gray-500 flex-shrink-0" />
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-gray-500 flex-shrink-0">Vehicle:</p>
                    <button 
                      className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                      onClick={() => navigate(`/vehicles/${issue.vehicle_number}`)}
                    >
                      {issue.vehicle_number}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-500 flex-shrink-0" />
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <p className="text-sm text-gray-500 flex-shrink-0">Rep.:</p>
                    <p className="font-medium text-sm">
                      {new Date(issue.reported_at).toLocaleDateString('en-GB', { 
                        day: 'numeric', 
                        month: 'short', 
                        year: 'numeric' 
                      })},  {new Date(issue.reported_at).toLocaleTimeString('en-GB', { 
                        hour: '2-digit', 
                        minute: '2-digit',
                        hour12: true
                      })}
                    </p>
                  </div>
                </div>
                {issue.due_date && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-500 flex-shrink-0" />
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-500 flex-shrink-0">Due Date:</p>
                      <p className={`font-medium text-sm text-red-600`}>
                        {new Date(issue.due_date).toLocaleDateString('en-GB', { 
                          day: 'numeric', 
                          month: 'short', 
                          year: 'numeric' 
                        })}
                        {isOverdue(issue.due_date) && ' (Overdue)'}
                      </p>
                    </div>
                  </div>
                )}
                {(issue.odometer_at_creation || issue.odometer_at_resolution) && (
                  <div className="flex items-start gap-2">
                    <Car className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" />
                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                      <p className="text-sm text-gray-500">Odometer Reading:</p>
                      <div className="space-y-1">
                        {issue.odometer_at_creation && (
                          <p className="text-sm font-medium">
                            <span className="text-gray-600">Created:</span> {issue.odometer_at_creation.toLocaleString()} km
                          </p>
                        )}
                        {issue.odometer_at_resolution && (
                          <p className="text-sm font-medium">
                            <span className="text-gray-600">Resolved:</span> {issue.odometer_at_resolution.toLocaleString()} km
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Attachments Card */}
            {issue.attached_media && issue.attached_media.length > 0 && (
              <Card>
                <CardHeader className="lg:pb-3">
                  <CardTitle className="flex items-center gap-2 lg:text-lg">
                    <Paperclip className="w-5 h-5" />
                    Attachments
                  </CardTitle>
                </CardHeader>
                <CardContent className="lg:pt-0">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {issue.attached_media.map((media, index) => (
                      <div 
                        key={index} 
                        className="aspect-square bg-gray-100 rounded-lg overflow-hidden cursor-pointer hover:shadow-lg transition-shadow group relative"
                        onClick={() => handleImagePreview(media)}
                      >
                        <img
                          src={media}
                          alt={`Attachment ${index + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          onLoad={() => console.log('✅ Image loaded successfully:', media)}
                          onError={(e) => console.error('❌ Image failed to load:', media, e)}
                        />
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center pointer-events-none">
                          <span className="text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                            Click to view
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-3">
                    Click on any image to view it in full size
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Context Card */}
            <Card>
              <CardHeader className="lg:pb-3">
                <CardTitle className="flex items-center gap-2 lg:text-lg">
                  <User className="w-5 h-5" />
                  Context
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 lg:space-y-3 lg:pt-0">
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">
                      {issue.reported_by_initials}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm text-gray-500">Reported By</p>
                    <p className="font-medium">{issue.reported_by_name || 'Unknown'}</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="text-xs">
                        {issue.assignee_initials}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm text-gray-500">Assignee</p>
                      <p className="font-medium">{issue.assignee_name || 'Unassigned'}</p>
                    </div>
                  </div>
                  <Select
                    value={issue.assignee_id || 'unassigned'}
                    onValueChange={handleAssigneeChange}
                  >
                    <SelectTrigger className="w-full">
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
              </CardContent>
            </Card>

            {/* Timeline Card */}
            <Card>
              <CardHeader className="lg:pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 lg:text-lg">
                    <Clock className="w-5 h-5" />
                    Timeline
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCommentDialogOpen(true)}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Comment
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="lg:pt-0">
                <div className="space-y-2 lg:space-y-3">
                  {timeline.map((event, index) => (
                    <div key={event.id} className="flex gap-3 lg:gap-4">
                      <div className="flex-shrink-0">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">
                            {event.user_initials}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mb-1">
                          <span className="font-medium text-sm">{event.user_name}</span>
                          <span className="text-xs text-gray-500">{formatTimestamp(event.timestamp)}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <div className="flex-shrink-0 mt-0.5">
                            {event.icon}
                          </div>
                          <p className="text-sm text-gray-700 break-words">{event.content}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
        </div>
      </div>

      {/* Floating Action Button for Mobile */}
      <div className="fixed bottom-4 left-4 right-4 sm:hidden z-40">
        <Button
          onClick={() => setStatusDialogOpen(true)}
          className="w-full h-12 rounded-lg shadow-lg bg-blue-600 hover:bg-blue-700 text-white font-medium"
          size="lg"
        >
          Update Status
        </Button>
      </div>

      {/* Comment Dialog */}
      <Dialog open={commentDialogOpen} onOpenChange={setCommentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Comment</DialogTitle>
            <DialogDescription>
              Add a comment to the issue timeline.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              placeholder="Enter your comment..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCommentDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddComment} disabled={!comment.trim()}>
              Add Comment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Status Update Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Status</DialogTitle>
            <DialogDescription>
              Update the status of this issue.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700">New Status</label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select status" />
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
            {(newStatus === 'Resolved' || newStatus === 'Reopened' || newStatus === 'Closed') && (
              <div>
                <label className="text-sm font-medium text-gray-700">
                  Note <span className="text-red-500">*</span>
                </label>
                <Textarea
                  placeholder="Add a note about this status change..."
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  rows={3}
                  className="mt-1"
                />
              </div>
            )}
            {newStatus && newStatus !== 'Resolved' && newStatus !== 'Reopened' && newStatus !== 'Closed' && (
              <div>
                <label className="text-sm font-medium text-gray-700">Note (Optional)</label>
                <Textarea
                  placeholder="Add a note about this status change..."
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  rows={3}
                  className="mt-1"
                />
              </div>
            )}
          </div>
          <DialogFooter className="flex flex-col sm:flex-row gap-2 sm:gap-0">
            <Button 
              variant="outline" 
              onClick={() => setStatusDialogOpen(false)}
              className="w-full sm:w-auto order-2 sm:order-1"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleStatusUpdate} 
              disabled={
                !newStatus || 
                ((newStatus === 'Resolved' || newStatus === 'Reopened' || newStatus === 'Closed') && !statusNote.trim())
              }
              className="w-full sm:w-auto order-1 sm:order-2"
            >
              Update Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Preview Modal */}
      <Dialog open={imagePreviewOpen} onOpenChange={setImagePreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0 [&>button]:bg-red-600 [&>button]:hover:bg-red-700 [&>button]:text-white [&>button]:border-red-600">
          <img
            src={selectedImage}
            alt="Image Preview"
            className="w-full h-auto max-h-[80vh] object-contain"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
