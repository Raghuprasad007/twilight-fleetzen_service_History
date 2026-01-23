import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, FileText, Calendar, Clock, User, Car, MapPin, X, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface InspectionSubmission {
  submission_id: string;
  vehicle_number: string;
  trip_id?: string;
  form_version_id: string;
  status: string;
  completed_by: string;
  completed_at: string;
  meter_reading?: number;
  inspection_forms?: {
    name: string;
    version: number;
    description?: string;
  };
  inspection_item_results?: Array<{
    id: string;
    item_id: string;
    result_status: string;
    result_value: any;
    notes?: string;
    photo_url?: string | string[];
    photo_urls?: string | string[];
    inspection_form_items?: {
      item_name: string;
      item_type: string;
      options?: any;
      rules?: any;
    };
  }>;
}

interface Issue {
  id: string;
  issue_number: number;
  summary: string;
  status: string;
  reported_at: string;
}

export default function InspectionSubmissionViewPage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const navigate = useNavigate();
  const [submission, setSubmission] = useState<InspectionSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [itemIssues, setItemIssues] = useState<{[itemId: string]: Issue[]}>({});

  useEffect(() => {
    if (submissionId) {
      loadSubmissionDetails();
    }
  }, [submissionId]);

  useEffect(() => {
    if (submission && submission.inspection_item_results) {
      loadIssuesForFailedItems();
    }
  }, [submission]);

  const loadSubmissionDetails = async () => {
    try {
      setLoading(true);
      setError(null);


      // Load submission with form details
      const { data: submissionData, error: submissionError } = await supabase
        .from('inspection_submissions' as any)
        .select(`
          *,
          inspection_forms(name, version, description)
        `)
        .eq('submission_id', submissionId)
        .single();

      if (submissionError) {
        setError(`Failed to load inspection submission details: ${submissionError.message}`);
        return;
      }

      // Load item results separately first
      const { data: resultsData, error: resultsError } = await supabase
        .from('inspection_item_results' as any)
        .select('*')
        .eq('submission_id', submissionId);

      if (resultsError) {
        console.error('Error loading item results:', resultsError);
        console.error('Full error details:', JSON.stringify(resultsError, null, 2));
        setError(`Failed to load inspection item results: ${resultsError.message}`);
        return;
      }


      // Load form items for each result
      if (resultsData && resultsData.length > 0) {
        const itemIds = (resultsData as any[]).map(result => result.item_id);
        const { data: formItemsData, error: formItemsError } = await supabase
          .from('inspection_form_items' as any)
          .select('item_id, item_name, item_type, options, rules')
          .in('item_id', itemIds);

        if (formItemsError) {
          console.error('Error loading form items:', formItemsError);
          console.error('Full form items error details:', JSON.stringify(formItemsError, null, 2));
          setError(`Failed to load form items: ${formItemsError.message}`);
          return;
        }


        // Combine results with form items
        const enrichedResults = (resultsData as any[]).map(result => {
          const formItem = (formItemsData as any[])?.find(item => item.item_id === result.item_id);
          return {
            ...result,
            inspection_form_items: formItem
          };
        });

        setSubmission({
          ...(submissionData as any),
          inspection_item_results: enrichedResults
        });
      } else {
        setSubmission({
          ...(submissionData as any),
          inspection_item_results: []
        });
      }

    } catch (error) {
      console.error('Error loading submission details:', error);
      setError('An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'in-progress':
        return 'bg-yellow-100 text-yellow-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getResultStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pass':
        return 'bg-green-100 text-green-800';
      case 'fail':
        return 'bg-red-100 text-red-800';
      case 'n/a':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const loadIssuesForFailedItems = async () => {
    if (!submission || !submission.inspection_item_results) return;


    const failedItems = submission.inspection_item_results.filter(item => 
      item.result_status && item.result_status.toLowerCase() === 'fail'
    );

    console.log('🔍 ISSUE NUMBER DEBUG: Found failed items:', failedItems.length, 'Item IDs:', failedItems.map(item => item.item_id));

    if (failedItems.length === 0) {
      return;
    }

    try {
      const issuesMap: {[itemId: string]: Issue[]} = {};

      for (const item of failedItems) {

        // Fetch issues for this specific item and vehicle
        const { data: issues, error } = await supabase
          .from('issues' as any)
          .select('id, issue_number, summary, status, reported_at')
          .eq('vehicle_number', submission.vehicle_number)
          .eq('source', 'Inspection')
          .eq('source_submission_id', submission.submission_id)
          .eq('source_item_id', item.item_id)
          .order('issue_number', { ascending: false });

        if (error) {
          console.error('🔍 ISSUE NUMBER DEBUG: Error fetching issues for item:', item.item_id, error);
          issuesMap[item.item_id] = [];
        } else if (issues && Array.isArray(issues) && issues.length > 0) {
          console.log('🔍 ISSUE NUMBER DEBUG: Found issues for item:', item.item_id, 'Count:', issues.length);
          issuesMap[item.item_id] = issues as any;
        } else {
          issuesMap[item.item_id] = [];
        }
      }

      setItemIssues(issuesMap);
    } catch (error) {
      console.error('🔍 ISSUE NUMBER DEBUG: Error loading issues for failed items:', error);
    }
  };

  const renderIssueNumbers = (itemId: string) => {
    const issues = itemIssues[itemId] || [];
    
    if (issues.length === 0) {
      return null;
    }

    return (
      <div className="mt-1 space-y-1">
        {issues.map((issue) => (
          <div
            key={issue.id}
            className="relative group"
          >
            <span
              onClick={() => navigate(`/issues/${issue.issue_number}`, { 
                state: { 
                  fromInspectionSubmission: true, 
                  inspectionSubmissionId: submissionId 
                } 
              })}
              className="text-red-600 underline cursor-pointer hover:text-red-800"
            >
              # Issue {issue.issue_number}
            </span>
            
            {/* Hover tooltip */}
            <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-white text-gray-900 text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10 border border-gray-200 shadow-lg">
              <div className="font-medium">Issue #{issue.issue_number}</div>
            <div className="text-gray-700">{(() => {
              let cleanSummary = issue.summary;
              if (cleanSummary.includes('Inspection Item Failed:')) {
                cleanSummary = cleanSummary.replace('Inspection Item Failed:', '').trim();
              }
              if (cleanSummary.includes('Driver Complaints:')) {
                cleanSummary = cleanSummary.replace('Driver Complaints:', '').trim();
              }
              return cleanSummary;
            })()}</div>
              <div className="text-gray-600">Status: {issue.status}</div>
              <div className="text-gray-600">Vehicle: {submission?.vehicle_number}</div>
              <div className="text-gray-600">Reported by: {submission?.completed_by}</div>
              <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-white"></div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderComplaintIssueNumber = (complaintText: string, itemId: string, complaintIndex: number) => {
    const issues = itemIssues[itemId] || [];
    
    console.log('🔍 COMPLAINT ISSUE DEBUG: renderComplaintIssueNumber called with:', { complaintText, itemId, complaintIndex });
    console.log('🔍 COMPLAINT ISSUE DEBUG: Available issues:', issues);
    
    // For complaints, each complaint creates a separate issue
    // Since we can't easily match by complaint text in summary, let's show issues in order
    // The first complaint should match the first issue, second complaint with second issue, etc.
    const driverComplaintIssues = issues.filter(issue => 
      issue.summary.includes('Drive Complaints') || issue.summary.includes('Driver Complaint')
    );
    
    console.log('🔍 COMPLAINT ISSUE DEBUG: Filtered driver complaint issues:', driverComplaintIssues);
    
    // Get the issue for this specific complaint index
    const issueForThisComplaint = driverComplaintIssues[complaintIndex];
    
    console.log('🔍 COMPLAINT ISSUE DEBUG: Issue for complaint index', complaintIndex, ':', issueForThisComplaint);
    
    if (!issueForThisComplaint) {
      console.log('🔍 COMPLAINT ISSUE DEBUG: No issue found for complaint index:', complaintIndex);
      return null;
    }

    return (
      <div className="mt-1">
        <div
          key={issueForThisComplaint.id}
          className="relative group"
        >
          <span
            onClick={() => navigate(`/issues/${issueForThisComplaint.issue_number}`, { 
              state: { 
                fromInspectionSubmission: true, 
                inspectionSubmissionId: submissionId 
              } 
            })}
            className="text-red-600 underline cursor-pointer hover:text-red-800 text-xs"
          >
            # Issue {issueForThisComplaint.issue_number}
          </span>
          
          {/* Hover tooltip */}
          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-white text-gray-900 text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10 border border-gray-200 shadow-lg">
            <div className="font-medium">Issue #{issueForThisComplaint.issue_number}</div>
            <div className="text-gray-700">{(() => {
              let cleanSummary = issueForThisComplaint.summary;
              if (cleanSummary.includes('Inspection Item Failed:')) {
                cleanSummary = cleanSummary.replace('Inspection Item Failed:', '').trim();
              }
              if (cleanSummary.includes('Driver Complaints:')) {
                cleanSummary = cleanSummary.replace('Driver Complaints:', '').trim();
              }
              return cleanSummary;
            })()}</div>
            <div className="text-gray-600">Status: {issueForThisComplaint.status}</div>
            <div className="text-gray-600">Vehicle: {submission?.vehicle_number}</div>
            <div className="text-gray-600">Reported by: {submission?.completed_by}</div>
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-white"></div>
          </div>
        </div>
      </div>
    );
  };

  // Helper function to render photos
  const renderPhotos = (photoUrls: string[] | string) => {
    if (!photoUrls) {
      return null;
    }
    
    let urls: string[] = [];
    
    // Handle different formats of photoUrls
    if (Array.isArray(photoUrls)) {
      console.log('📸 photoUrls is array:', photoUrls);
      // Check if it's an array containing JSON strings
      if (photoUrls.length > 0 && typeof photoUrls[0] === 'string' && photoUrls[0].startsWith('[')) {
        console.log('📸 Array contains JSON string, parsing...');
        try {
          const parsed = JSON.parse(photoUrls[0]);
          if (Array.isArray(parsed)) {
            urls = parsed;
          } else {
            urls = photoUrls;
          }
        } catch (error) {
          console.log('📸 JSON parse error in array:', error);
          urls = photoUrls;
        }
      } else {
        urls = photoUrls;
      }
    } else if (typeof photoUrls === 'string') {
      console.log('📸 photoUrls is string:', photoUrls);
      try {
        // Try to parse as JSON
        const parsed = JSON.parse(photoUrls);
        console.log('📸 First parse result:', parsed);
        if (Array.isArray(parsed)) {
          urls = parsed;
        } else if (typeof parsed === 'string') {
          // Handle double-encoded JSON
          const doubleParsed = JSON.parse(parsed);
          console.log('📸 Second parse result:', doubleParsed);
          if (Array.isArray(doubleParsed)) {
            urls = doubleParsed;
          } else {
            urls = [parsed];
          }
        } else {
          urls = [photoUrls];
        }
      } catch (error) {
        console.log('📸 JSON parse error:', error);
        // If parsing fails, treat as single URL
        urls = [photoUrls];
      }
    }
    
    console.log('📸 Final urls array:', urls);
    const validUrls = urls.filter(url => url && url.trim() !== '');
    console.log('📸 Valid urls:', validUrls);
    
    if (validUrls.length === 0) {
      console.log('❌ No valid URLs found');
      return null;
    }
    
    return (
      <div className="mt-2">
        <p className="text-xs text-gray-500 mb-2">Attached Photo{validUrls.length > 1 ? 's' : ''}:</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {validUrls.map((photoUrl, index) => (
            <div key={index} className="relative group">
              <div className="aspect-square rounded-lg overflow-hidden border-2 border-gray-200 hover:border-gray-300 transition-colors">
                <img
                  src={photoUrl}
                  alt={`Attached photo ${index + 1}`}
                  className="w-full h-full object-cover cursor-pointer hover:opacity-90 transition-opacity touch-manipulation"
                  onClick={() => setSelectedImage(photoUrl)}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    setSelectedImage(photoUrl);
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Helper function to get the proper display label for result status
  const getDisplayLabel = (resultStatus: string, itemType: string, options: any) => {
    if (itemType === 'Pass/Fail') {
      const passLabel = options?.pass_label || 'Pass';
      const failLabel = options?.fail_label || 'Fail';
      
      if (resultStatus.toLowerCase() === 'pass') {
        return passLabel;
      } else if (resultStatus.toLowerCase() === 'fail') {
        return failLabel;
      } else if (resultStatus.toLowerCase() === 'n/a' || resultStatus.toLowerCase() === 'na') {
        return 'N/A';
      }
    }
    return resultStatus;
  };

  const renderItemValue = (item: any) => {
    const { result_value, inspection_form_items, photo_urls, photo_url } = item;
    
    // Use photo_urls if available, otherwise fall back to photo_url
    const photos = photo_urls || photo_url;
    
    const itemType = inspection_form_items?.item_type;

    if (!result_value) return <span className="text-gray-500">No value</span>;

    // Parse JSONB result_value if it's a string
    let parsedValue = result_value;
    if (typeof result_value === 'string') {
      try {
        parsedValue = JSON.parse(result_value);
      } catch (e) {
        // If parsing fails, use the string value as is
        parsedValue = result_value;
      }
    }

    // Handle malformed photo URLs from database - fix the double-encoded format
    let processedPhotos = photos;
    if (photos) {
      if (Array.isArray(photos)) {
        // Check if it's an array containing malformed JSON strings like ["[\"url1\",\"url2\"]"]
        if (photos.length > 0 && typeof photos[0] === 'string' && photos[0].startsWith('[')) {
          try {
            const parsed = JSON.parse(photos[0]);
            processedPhotos = Array.isArray(parsed) ? parsed : photos;
            console.log('🔍 Fixed malformed photo URLs:', processedPhotos);
          } catch (e) {
            processedPhotos = photos;
          }
        }
      } else if (typeof photos === 'string') {
        try {
          const parsed = JSON.parse(photos);
          processedPhotos = Array.isArray(parsed) ? parsed : [photos];
        } catch (e) {
          processedPhotos = [photos];
        }
      }
    }


    // Debug logging
    console.log('🔍 renderItemValue debug:', {
      itemType,
      hasProcessedPhotos: !!processedPhotos,
      processedPhotos,
      hasParsedValue: !!parsedValue,
      parsedValue,
      photos
    });

    switch (itemType) {
      case 'Photo':
        // Handle photo URLs - use processedPhotos if available, otherwise parsedValue
        const photoUrls = processedPhotos || parsedValue;
        
        console.log('🔍 Photo case - photoUrls:', photoUrls);
        
        if (Array.isArray(photoUrls)) {
          return (
            <div className="space-y-2">
              {photoUrls.map((url: string, index: number) => (
                <div key={index} className="relative group">
                  <img
                    src={url}
                    alt={`Photo ${index + 1}`}
                    className="w-32 h-32 object-cover rounded border cursor-pointer hover:shadow-lg transition-shadow"
                    onClick={() => setSelectedImage(url)}
                  />
                  <div 
                    className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 rounded border flex items-center justify-center cursor-pointer"
                    onClick={() => setSelectedImage(url)}
                  >
                    <span className="text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                      Click to view full size
                    </span>
                  </div>
                </div>
              ))}
            </div>
          );
        } else if (typeof photoUrls === 'string' && photoUrls.trim()) {
          return (
            <div className="relative group">
              <img
                src={photoUrls}
                alt="Photo"
                className="w-32 h-32 object-cover rounded border cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setSelectedImage(photoUrls)}
              />
              <div 
                className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 rounded border flex items-center justify-center cursor-pointer"
                onClick={() => setSelectedImage(photoUrls)}
              >
                <span className="text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                  Click to view full size
                </span>
              </div>
            </div>
          );
        }
        return <span className="text-gray-500">No photos uploaded</span>;

      case 'Signature':
        // Handle signature data
        if (typeof parsedValue === 'object' && parsedValue !== null) {
          if (parsedValue.signatureData) {
            return (
              <div className="text-lg font-medium text-gray-600">
                {parsedValue.signatureData}
              </div>
            );
          } else if (parsedValue.value) {
            return (
              <div className="text-lg font-medium text-gray-600">
                {parsedValue.value}
              </div>
            );
          } else {
            return (
              <div className="text-lg font-medium text-gray-500">
                Not signed
              </div>
            );
          }
        } else if (typeof parsedValue === 'string' && parsedValue.trim()) {
          return (
            <div className="text-sm text-gray-600">
              {parsedValue}
            </div>
          );
        }
        return (
          <div className="text-lg font-medium text-gray-500">
            Not signed
          </div>
        );

      case 'DateTime':
        // Handle datetime values
        if (typeof parsedValue === 'object' && parsedValue !== null && parsedValue.value) {
          const dateValue = new Date(parsedValue.value);
          if (isNaN(dateValue.getTime())) {
            // Invalid date, show raw value
            return (
              <div className="text-lg font-medium">
                {parsedValue.value}
              </div>
            );
          } else {
            // Valid date, format it
            return (
              <div className="text-lg font-medium">
                {dateValue.toLocaleString()}
              </div>
            );
          }
        } else if (typeof parsedValue === 'string') {
          const dateValue = new Date(parsedValue);
          if (isNaN(dateValue.getTime())) {
            // Invalid date, show raw string
            return (
              <div className="text-lg font-medium">
                {parsedValue}
              </div>
            );
          } else {
            // Valid date, format it
            return (
              <div className="text-lg font-medium">
                {dateValue.toLocaleString()}
              </div>
            );
          }
        }
        return <span className="text-lg font-medium text-gray-500">No date set</span>;

      case 'Number':
        // Handle number values
        const numberValue = typeof parsedValue === 'object' && parsedValue !== null && parsedValue.value !== undefined 
          ? parsedValue.value 
          : parsedValue;
        
        return (
          <div>
            <div className="text-lg font-medium">
              {numberValue}
            </div>
            {renderPhotos(photos)}
          </div>
        );

      case 'Text':
        // Handle text values
        if (typeof parsedValue === 'object' && parsedValue !== null && parsedValue.value !== undefined) {
          return (
            <div className="text-lg font-medium">
              {parsedValue.value}
            </div>
          );
        }
        return (
          <div className="text-lg font-medium">
            {parsedValue}
          </div>
        );

      case 'Dropdown':
        // Handle dropdown selections
        const dropdownValue = typeof parsedValue === 'object' && parsedValue !== null && parsedValue.selected !== undefined 
          ? parsedValue.selected 
          : parsedValue;
        
        return (
          <div>
            <div className="text-lg font-medium">
              {dropdownValue}
            </div>
            {renderPhotos(photos)}
          </div>
        );

      case 'Checkbox':
        // Handle checkbox values
        if (typeof parsedValue === 'object' && parsedValue !== null && parsedValue.checked !== undefined) {
          return (
            <div className="text-lg font-medium">
              {parsedValue.checked ? '✓ Checked' : '☐ Unchecked'}
            </div>
          );
        }
        return (
          <div className="text-lg font-medium">
            {parsedValue ? '✓ Checked' : '☐ Unchecked'}
          </div>
        );

      case 'Pass/Fail':
        // Handle Pass/Fail values with custom labels and photos
        let displayValue = parsedValue;
        if (typeof parsedValue === 'object' && parsedValue !== null && parsedValue.status !== undefined) {
          displayValue = parsedValue.status;
        }
        
        // Use the helper function to get the proper display label
        const labelToShow = getDisplayLabel(displayValue, itemType, inspection_form_items?.options);
        
        // Check if there are photos to display
        const passFailPhotoUrls = processedPhotos || photos;
        
        if (passFailPhotoUrls && Array.isArray(passFailPhotoUrls) && passFailPhotoUrls.length > 0) {
          console.log('🔍 Pass/Fail case - displaying photos:', passFailPhotoUrls);
          return (
            <div className="space-y-2">
              <div className="text-lg font-medium">
                {labelToShow}
              </div>
              <div className="flex flex-wrap gap-2">
                {passFailPhotoUrls.map((url: string, index: number) => (
                  <div key={index} className="relative group">
                    <img
                      src={url}
                      alt={`Photo ${index + 1}`}
                      className="w-32 h-32 object-cover rounded border cursor-pointer hover:shadow-lg transition-shadow"
                      onClick={() => setSelectedImage(url)}
                    />
                    <div 
                      className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 rounded border flex items-center justify-center cursor-pointer"
                      onClick={() => setSelectedImage(url)}
                    >
                      <span className="text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                        Click to view full size
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        
        return (
          <div className="text-lg font-medium">
            {labelToShow}
          </div>
        );

      case 'Complaints':
        // Handle complaints - display each complaint with its photos
        
        if (Array.isArray(parsedValue)) {
          // Filter out empty complaints (only show complaints with actual text)
          const validComplaints = parsedValue.filter((complaint: any) => {
            const complaintText = typeof complaint === 'string' ? complaint : complaint.text || '';
            return complaintText && complaintText.trim();
          });
          
          // If no valid complaints, show placeholder
          if (validComplaints.length === 0) {
            return (
              <div className="text-gray-500 text-sm">
                No Complaints
              </div>
            );
          }
          
          return (
            <div className="space-y-3">
              {validComplaints.map((complaint: any, index: number) => {
                const complaintText = typeof complaint === 'string' ? complaint : complaint.text || '';
                const complaintPhotos = typeof complaint === 'string' ? [] : complaint.photos || [];
                
                return (
                  <div key={index} className="border rounded-lg p-3 bg-gray-50">
                    <div className="flex items-start justify-between mb-1">
                      <div className="flex-1">
                        <div className="text-sm text-gray-900">
                          {complaintText}
                        </div>
                      </div>
                      <div className="flex flex-col items-end">
                        {renderComplaintIssueNumber(complaintText, item.item_id, index)}
                      </div>
                    </div>
                    
                    {complaintPhotos.length > 0 && (
                      <div className="mt-3">
                        <div className="flex gap-2 flex-wrap">
                          {complaintPhotos.map((photoUrl: string, photoIndex: number) => (
                            <div key={photoIndex} className="relative group">
                              <img
                                src={photoUrl}
                                alt={`Complaint ${index + 1} photo ${photoIndex + 1}`}
                                className="w-20 h-20 object-cover rounded border cursor-pointer hover:shadow-lg transition-shadow"
                                onClick={() => setSelectedImage(photoUrl)}
                              />
                              <div 
                                className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 rounded border flex items-center justify-center cursor-pointer"
                                onClick={() => setSelectedImage(photoUrl)}
                              >
                                <span className="text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                                  View
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        }
        
        // Fallback for non-array complaints
        return (
          <div className="text-lg font-medium">
            {String(parsedValue)}
          </div>
        );

      default:
        // Fallback for unknown types - but also check for photos
        const defaultPhotoUrls = processedPhotos || photos;
        
        if (defaultPhotoUrls && Array.isArray(defaultPhotoUrls) && defaultPhotoUrls.length > 0) {
          console.log('🔍 Default case - displaying photos:', defaultPhotoUrls);
          return (
            <div className="space-y-2">
              {defaultPhotoUrls.map((url: string, index: number) => (
                <div key={index} className="relative group">
                  <img
                    src={url}
                    alt={`Photo ${index + 1}`}
                    className="w-32 h-32 object-cover rounded border cursor-pointer hover:shadow-lg transition-shadow"
                    onClick={() => setSelectedImage(url)}
                  />
                  <div 
                    className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 rounded border flex items-center justify-center cursor-pointer"
                    onClick={() => setSelectedImage(url)}
                  >
                    <span className="text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                      Click to view full size
                    </span>
                  </div>
                </div>
              ))}
            </div>
          );
        }
        
        // Original fallback logic for non-photo content
        if (typeof parsedValue === 'object' && parsedValue !== null) {
          return (
            <div className="text-lg font-medium">
              <pre className="whitespace-pre-wrap text-sm bg-gray-50 p-2 rounded">
                {JSON.stringify(parsedValue, null, 2)}
              </pre>
            </div>
          );
        }
        return (
          <div className="text-lg font-medium">
            {String(parsedValue)}
          </div>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading inspection details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="text-red-600 mb-4">
          <FileText className="w-12 h-12 mx-auto mb-2" />
          <h2 className="text-xl font-semibold">Error Loading Inspection</h2>
          <p className="text-gray-600">{error}</p>
        </div>
        <Button onClick={() => navigate('/inspections/schedules')}>
          <ArrowLeft className="w-4 h-4 mr-2" />
        </Button>
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-600 mb-4">
          <FileText className="w-12 h-12 mx-auto mb-2" />
          <h2 className="text-xl font-semibold">Inspection Not Found</h2>
          <p className="text-gray-600">The requested inspection could not be found.</p>
        </div>
        <Button onClick={() => navigate('/inspections/schedules')}>
          <ArrowLeft className="w-4 h-4 mr-2" />
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            variant="outline"
            onClick={() => navigate('/inspections/schedules')}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Inspection Details</h1>
            <p className="text-gray-600">
              {submission.inspection_forms?.name} - Version {submission.inspection_forms?.version}
            </p>
          </div>
        </div>
        <Badge className={getStatusColor(submission.status)}>
          {submission.status}
        </Badge>
      </div>

      {/* Submission Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <FileText className="w-5 h-5 mr-2" />
            Submission Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex items-center space-x-2">
              <Car className="w-4 h-4 text-gray-500" />
              <div>
                <p className="text-sm text-gray-600">Vehicle</p>
                <p className="font-medium">{submission.vehicle_number}</p>
              </div>
            </div>
            
            {submission.trip_id && (
              <div className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-gray-500" />
                <div>
                  <p className="text-sm text-gray-600">Trip ID</p>
                  <p className="font-medium">{submission.trip_id}</p>
                </div>
              </div>
            )}
            
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-gray-500" />
              <div>
                <p className="text-sm text-gray-600">Completed</p>
                <p className="font-medium">
                  {new Date(submission.completed_at).toLocaleDateString()}
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-gray-500" />
              <div>
                <p className="text-sm text-gray-600">Time</p>
                <p className="font-medium">
                  {new Date(submission.completed_at).toLocaleTimeString()}
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <User className="w-4 h-4 text-gray-500" />
              <div>
                <p className="text-sm text-gray-600">Completed By</p>
                <p className="font-medium">{submission.completed_by}</p>
              </div>
            </div>
            
            {submission.meter_reading && (
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-gray-500" />
                <div>
                  <p className="text-sm text-gray-600">Meter Reading</p>
                  <p className="font-medium">{submission.meter_reading}</p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Form Description */}
      {submission.inspection_forms?.description && (
        <Card>
          <CardHeader>
            <CardTitle>Form Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700">{submission.inspection_forms.description}</p>
          </CardContent>
        </Card>
      )}

      {/* Item Results */}
      <Card>
        <CardHeader>
          <CardTitle>Inspection Results</CardTitle>
          <CardDescription>
            {submission.inspection_item_results?.length || 0} items completed
          </CardDescription>
        </CardHeader>
        <CardContent>
          {submission.inspection_item_results && submission.inspection_item_results.length > 0 ? (
            <div className="space-y-4">
              {submission.inspection_item_results.map((item) => (
                <div key={item.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="font-medium text-lg">
                        {item.inspection_form_items?.item_name || 'Unknown Item'}
                      </h3>
                    </div>
                    <div className="flex flex-col items-end">
                      <Badge className={getResultStatusColor(item.result_status)}>
                        {item.result_status}
                      </Badge>
                      {item.result_status.toLowerCase() === 'fail' && item.inspection_form_items?.item_type !== 'Complaints' && (
                        <>
                          {renderIssueNumbers(item.item_id)}
                        </>
                      )}
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div>
                      <p className="text-lg font-medium text-gray-700 mb-1">Value:</p>
                      {renderItemValue(item)}
                    </div>
                    
                    {item.notes && (
                      <div>
                        <p className="text-lg font-medium text-gray-700 mb-1">Notes:</p>
                        <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
                          {item.notes}
                        </p>
                      </div>
                    )}
                    
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <FileText className="w-12 h-12 mx-auto mb-2" />
              <p>No inspection results found</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Image Modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-2 sm:p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative w-full h-full max-w-6xl max-h-full flex items-center justify-center">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="absolute top-4 right-4 h-12 w-12 rounded-full p-0 z-50 bg-red-600 hover:bg-red-700 shadow-lg"
              onClick={() => setSelectedImage(null)}
            >
              <X className="h-6 w-6" />
            </Button>
            <img
              src={selectedImage}
              alt="Full size preview"
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
              style={{ maxHeight: 'calc(100vh - 2rem)' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
