import React, { useMemo, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getInspectionForms, InspectionForm, createNewFormVersion, copyFormDataToNewVersion, archiveInspectionForm, publishInspectionForm, getFormItemCount, getFormWorkflowCount, getFormSubmissionCount } from '@/utils/inspectionApi';
import { AlertModal } from '@/components/ui/prompt-modal';

// Component to display item count for a form.
function FormItemCount({ form_version_id }: { form_version_id: string }) {
  const [itemCount, setItemCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function fetchItemCount() {
      try {
        const count = await getFormItemCount(form_version_id);
        setItemCount(count);
      } catch (error) {
        console.error('Error fetching item count:', error);
        setItemCount(0);
      } finally {
        setLoading(false);
      }
    }

    fetchItemCount();
  }, [form_version_id]);

  if (loading) {
    return <div className="text-xl font-semibold">-</div>;
  }

  return <div className="text-xl font-semibold">{itemCount}</div>;
}

// Component to display workflow count for a form.
function FormWorkflowCount({ form_version_id }: { form_version_id: string }) {
  const [workflowCount, setWorkflowCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function fetchWorkflowCount() {
      try {
        const count = await getFormWorkflowCount(form_version_id);
        setWorkflowCount(count);
      } catch (error) {
        console.error('Error fetching workflow count:', error);
        setWorkflowCount(0);
      } finally {
        setLoading(false);
      }
    }

    fetchWorkflowCount();
  }, [form_version_id]);

  if (loading) {
    return <div className="text-xl font-semibold">-</div>;
  }

  return <div className="text-xl font-semibold">{workflowCount}</div>;
}

// Component to display submission count for a form.
function FormSubmissionCount({ form_version_id }: { form_version_id: string }) {
  const [submissionCount, setSubmissionCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function fetchSubmissionCount() {
      try {
        const count = await getFormSubmissionCount(form_version_id);
        setSubmissionCount(count);
      } catch (error) {
        console.error('Error fetching submission count:', error);
        setSubmissionCount(0);
      } finally {
        setLoading(false);
      }
    }

    fetchSubmissionCount();
  }, [form_version_id]);

  if (loading) {
    return <div className="text-xl font-semibold">-</div>;
  }

  return <div className="text-xl font-semibold">{submissionCount}</div>;
}

export default function InspectionFormsListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: forms = [], refetch: refetchForms } = useQuery<InspectionForm[]>({ queryKey: ['inspection_forms'], queryFn: getInspectionForms });

  const [formFilter, setFormFilter] = useState<string>('all');
  const [vehicleGroup, setVehicleGroup] = useState<string>('all');
  const [vehicleType, setVehicleType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('active');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [sortBy, setSortBy] = useState<string>('title');
  
  // Alert modal state
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type?: 'info' | 'success' | 'warning' | 'error';
  }>({
    isOpen: false,
    title: '',
    message: ''
  });

  const showAlert = (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    setAlertModal({
      isOpen: true,
      title,
      message,
      type
    });
  };

  const handleEditForm = async (form: InspectionForm) => {
    try {
      console.log('🔄 Starting edit process for form:', { 
        form_version_id: form.form_version_id, 
        name: form.name, 
        version: form.version, 
        status: form.status 
      });
      
      // For published forms, navigate to builder with original form
      // The builder will handle creating new version only when saving
      if (form.status === 'Published') {
        console.log('📝 Navigating to builder for published form - new version will be created on save');
        navigate(`/inspections/forms/${encodeURIComponent(form.form_version_id)}/builder?edit=true`);
      } else {
        // For draft forms, navigate directly to builder
        console.log('📝 Navigating to builder for draft form');
        navigate(`/inspections/forms/${encodeURIComponent(form.form_version_id)}/builder`);
      }
    } catch (error) {
      console.error('❌ Error navigating to form builder:', error);
      showAlert(
        'Error Opening Form',
        `Error opening form: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  };

  const handleArchiveForm = async (form: InspectionForm) => {
    try {
      console.log('📦 Archiving form:', { form_version_id: form.form_version_id, name: form.name });
      
      await archiveInspectionForm(form.form_version_id);
      
      // Invalidate and refetch the forms list to show updated status
      await queryClient.invalidateQueries({ queryKey: ['inspection_forms'] });
      await refetchForms();
      
      console.log('✅ Form archived successfully');
    } catch (error) {
      console.error('❌ Error archiving form:', error);
      showAlert(
        'Error Archiving Form',
        `Error archiving form: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  };

  const handlePublishForm = async (form: InspectionForm) => {
    try {
      console.log('📢 Publishing form:', { form_version_id: form.form_version_id, name: form.name });
      
      await publishInspectionForm(form.form_version_id);
      
      // Invalidate and refetch the forms list to show updated status
      await queryClient.invalidateQueries({ queryKey: ['inspection_forms'] });
      await refetchForms();
      
    } catch (error) {
      console.error('❌ Error publishing form:', error);
      showAlert(
        'Error Publishing Form',
        `Error publishing form: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  };


  const filtered = useMemo(() => {
    // Show all versions of all forms
    let arr = forms;

    // Filter by tab (active/archived)
    if (activeTab === 'active') {
      arr = arr.filter(f => f.status === 'Published');
    } else if (activeTab === 'archived') {
      arr = arr.filter(f => f.status === 'Archived');
    }

    // Filter by search query
    if (searchQuery.trim()) {
      arr = arr.filter(f =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (f.description && f.description.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    // Filter by form type
    if (formFilter !== 'all') arr = arr.filter(f => f.form_version_id === formFilter);

    // Vehicle Group and Type are not wired to data in this project; kept for future integration

    return arr;
  }, [forms, formFilter, searchQuery, activeTab]);

  return (
    <div className="space-y-6">
      {/* Header with Title and Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-semibold">Inspection Forms</h1>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Button className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto" onClick={() => navigate('/inspections/forms/new')}>
            + Add Inspection Form
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-6 border-b border-gray-200 flex gap-4 sm:gap-8 bg-transparent px-0 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <TabsTrigger
            value="active"
            className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'active'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-muted-foreground hover:text-blue-700'
              }`}
          >
            Active
          </TabsTrigger>

          <TabsTrigger
            value="archived"
            className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'archived'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-muted-foreground hover:text-blue-700'
              }`}
          >
            Archived
          </TabsTrigger>
        </TabsList>
      </Tabs>


      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 w-full">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md w-full">
            <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <Input
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>


          {/* Filters Button */}
          {/* <Button variant="outline" className="border-gray-300">
            <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            Filters
          </Button> */}
        </div>

        {/* Right Side Controls */}
        {/*
          This section renders the right-side controls for the inspection forms list page.
          It includes a dropdown for sorting the list of forms by different criteria (title, created date, updated date).
          The Select component is controlled by the sortBy state, and updates the sortBy value when changed.
        */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          {/* Sort Dropdown */}
          {/* <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="title">Title</SelectItem>
              <SelectItem value="created">Created</SelectItem>
              <SelectItem value="updated">Updated</SelectItem>
            </SelectContent>
          </Select> */}

          {/* View Toggle Buttons */}
          <div className="flex items-center border border-gray-300 rounded-md">
            <Button
              variant={viewMode === 'list' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('list')}
              className={`px-3 py-2 ${viewMode === 'list' ? 'bg-blue-600 text-white' : ''}`}
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-2 ${viewMode === 'grid' ? 'bg-blue-600 text-white' : ''}`}
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            </Button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">No inspection forms found.</CardContent>
        </Card>
      ) : (
        <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-4'}>
          {filtered.map((f) => {

            if (viewMode === 'list') {
              return (
                <Card key={f.form_version_id} className="border shadow-sm hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 flex-wrap">
                          <h3 className="text-lg font-semibold">{f.name}</h3>
                          <span className="text-sm text-gray-500">v{f.version}</span>
                        </div>
                        {f.description && <p className="text-sm text-muted-foreground mt-1">{f.description}</p>}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-sm text-muted-foreground">
                          <span>Sections: -</span>
                          <span>Items: <FormItemCount form_version_id={f.form_version_id} /></span>
                          <span>Workflows: <FormWorkflowCount form_version_id={f.form_version_id} /></span>
                          <span>Submissions: <FormSubmissionCount form_version_id={f.form_version_id} /></span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto justify-start sm:justify-end">
                        {/* <span className={`px-2 py-1 rounded-full text-xs ${f.status === 'Published' ? 'bg-blue-100 text-blue-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                          {f.status}
                        </span> */}
                        <div className="flex space-x-2">
                          {activeTab === 'active' ? (
                            // Active tab: only show Edit button
                            <button 
                              onClick={() => handleEditForm(f)} 
                              className="text-blue-600 text-sm hover:underline"
                            >
                              Edit
                            </button>
                          ) : (
                            // Archive tab: only show View button
                            <button 
                              onClick={() => navigate(`/inspections/forms/${encodeURIComponent(f.form_version_id)}/view`)} 
                              className="text-green-600 text-sm hover:underline"
                            >
                              View
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            }

            return (
              <Card key={f.form_version_id} className="border shadow-sm hover:shadow-md transition-shadow" style={{ borderTopColor: '#3B82F6', borderTopWidth: 4 }}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-lg">
                    <div className="flex items-center space-x-2">
                      <span>{f.name}</span>
                      <span className="text-sm text-gray-500">v{f.version}</span>
                    </div>
                    <div className="flex space-x-2">
                      {activeTab === 'active' ? (
                        // Active tab: only show Edit button
                        <button 
                          onClick={() => handleEditForm(f)} 
                          className="text-blue-600 text-sm hover:underline"
                        >
                          Edit
                        </button>
                      ) : (
                        // Archive tab: only show View button
                        <button 
                          onClick={() => navigate(`/inspections/forms/${encodeURIComponent(f.form_version_id)}/view`)} 
                          className="text-green-600 text-sm hover:underline"
                        >
                          View
                        </button>
                      )}
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="p-3 rounded bg-muted/30">
                      <div className="text-muted-foreground">Items</div>
                      <FormItemCount form_version_id={f.form_version_id} />
                    </div>
                    <div className="p-3 rounded bg-muted/30">
                      <div className="text-muted-foreground">Workflows</div>
                      <FormWorkflowCount form_version_id={f.form_version_id} />
                    </div>
                    <div className="p-3 rounded bg-muted/30 col-span-2">
                      <div className="text-muted-foreground">Submissions</div>
                      <FormSubmissionCount form_version_id={f.form_version_id} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Alert Modal */}
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal(prev => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
      />
    </div>
  );
}