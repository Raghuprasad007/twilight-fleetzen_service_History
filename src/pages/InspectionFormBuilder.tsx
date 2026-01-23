import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertModal } from '@/components/ui/prompt-modal';
import { ArrowLeft, Tag, Plus, X } from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  FIELD_TYPES,
  InspectionFormItem,
  InspectionFormSection,
  InspectionItemType,
  InspectionItemRules,
  InspectionItemOptions,
  InspectionForm,
  InspectionWorkflow,
  InspectionWorkflowAction,
  createEmptyItem,
  createEmptySection,
  getDefaultSectionId,
  loadItems,
  loadSections,
  saveItems,
  saveSections,
  hasMeterEntry,
  getInspectionForm,
  createNewFormVersion,
  copyFormDataToNewVersion,
  publishInspectionForm,
  archiveOldVersions,
  loadWorkflows,
  loadWorkflowActions,
  saveWorkflow,
  saveWorkflowAction,
  updateWorkflow,
  updateWorkflowAction,
  deleteWorkflowAction,
  deleteWorkflow,
  getOpsTeamEmails,
} from '../utils/inspectionApi';
import { useArrayChangeDetection } from '../hooks/use-change-detection';
import { useAuth } from '../contexts/AuthContext';

// Define the new option format
interface DropdownOption {
  label: string;
  value: string;
  fail_if_chosen?: boolean;
}

// Define inspection tag interface
interface InspectionTag {
  tag_id: string;
  tag_name: string;
  tag_value: string;
  description?: string;
  is_active: boolean;
}

// Helper function to convert old string format to new object format
function convertOptionsToNewFormat(options: any[]): DropdownOption[] {
  if (!options || options.length === 0) return [];

  return options.map(option => {
    // If it's already in the new format, return as is
    if (typeof option === 'object' && option.value) {
      return {
        label: option.label || option.value,
        value: option.value,
        fail_if_chosen: option.fail_if_chosen || false
      };
    }

    // If it's a string (old format), convert to new format
    if (typeof option === 'string') {
      return {
        label: option,
        value: option,
        fail_if_chosen: false
      };
    }

    // Fallback for any other format
    return {
      label: String(option),
      value: String(option),
      fail_if_chosen: false
    };
  });
}

// Section Header Component
function SectionHeader({
  section,
  onUpdate,
  onRemove,
  readOnly = false,
  isSelected = false,
  onSelect
}: {
  section: InspectionFormSection;
  onUpdate: (id: string, name: string) => void;
  onRemove: (id: string) => void;
  readOnly?: boolean;
  isSelected?: boolean;
  onSelect: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(section.name);

  // Automatically start editing if this is a new section
  useEffect(() => {
    if (section.name === 'New Section' && !readOnly) {
      setIsEditing(true);
    }
  }, [section.name, readOnly]);

  const handleSaveEdit = () => {
    if (editName.trim()) {
      onUpdate(section.id, editName.trim());
      setIsEditing(false);
    }
  };

  return (
    <div className={`px-4 py-3 border-b border-gray-200 cursor-pointer transition-colors ${isSelected ? 'bg-blue-50 border-blue-200' : 'bg-gray-50'
      }`} onClick={onSelect}>
      <div className="flex items-center justify-between">
        {isEditing ? (
          <Input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={handleSaveEdit}
            onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit()}
            onFocus={(e) => {
              // Select all text if it's the default "New Section" text
              if (e.target.value === 'New Section') {
                e.target.select();
              }
            }}
            className="text-blue-600 font-medium h-10 w-64 text-lg"
            autoFocus
            onClick={(e) => e.stopPropagation()} // Prevent section selection when editing
          />
        ) : (
          <h3
            className={`font-medium ${isSelected ? 'text-blue-900' : 'text-gray-900'
              } ${!readOnly ? 'cursor-pointer hover:underline' : ''}`}
            onClick={(e) => {
              if (!readOnly) {
                e.stopPropagation();
                setIsEditing(true);
              }
            }}
          >
            {section.name} *
          </h3>
        )}

        {!readOnly && (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(section.id);
            }}
            className="h-7 w-7 p-0 text-red-500 hover:text-red-700"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Button>
        )}
      </div>
    </div>
  );
}

// Workflow Card Component
function WorkflowCard({
  workflow,
  actions = [],
  onEdit,
  onDelete,
  onToggle,
  readOnly = false
}: {
  workflow: InspectionWorkflow;
  actions?: InspectionWorkflowAction[];
  onEdit: (workflow: InspectionWorkflow) => void;
  onDelete: (workflowId: string) => void;
  onToggle: (workflowId: string, isActive: boolean) => void;
  readOnly?: boolean;
}) {
  const getTriggerLabel = (triggerType: string) => {
    switch (triggerType) {
      case 'InspectionAnyItemFailedTrigger':
        return 'If an item fails';
      case 'InspectionFormSubmittedTrigger':
        return 'If form is submitted';
      case 'InspectionAnyItemPassedTrigger':
        return 'If an item passes';
      default:
        return triggerType;
    }
  };

  const getActionLabel = (actionType: string) => {
    switch (actionType) {
      case 'InspectionSendEmailAction':
        return 'Send an email';
      case 'InspectionChangeVehicleStatusAction':
        return 'Change vehicle status';
      case 'InspectionCreateIssueAction':
        return 'Create an issue';
      default:
        return actionType;
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4 bg-white">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-3">
          <div className={`w-3 h-3 rounded-full ${workflow.is_active ? 'bg-green-500' : 'bg-gray-300'}`}></div>
          <h4 className="font-medium text-gray-900">Description: {workflow.description || 'Untitled Workflow'}</h4>
        </div>
        <div className="flex items-center space-x-2">
          {!readOnly && (
            <button
              onClick={() => onEdit(workflow)}
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              Edit
            </button>
          )}
          {!readOnly && (
            <button
              onClick={() => onDelete(workflow.workflow_id)}
              className="text-red-600 hover:text-red-800 text-sm font-medium"
            >
              Delete
            </button>
          )}
        </div>

      </div>


      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <span className="text-sm font-medium text-gray-700">
            {getTriggerLabel(workflow.trigger_type)} → 
            {actions.length > 0 ? (
              <span className="ml-1">
                {actions.length === 1 
                  ? getActionLabel(actions[0].action_type)
                  : `${actions.length} actions: ${actions.map(action => getActionLabel(action.action_type)).join(', ')}`
                }
              </span>
            ) : (
              <span className="ml-1 text-gray-500">No actions</span>
            )}
          </span>
        </div>
        {workflow.description && (
          <div className="text-xs text-gray-500">
            {workflow.description}
          </div>
        )}
      </div>
    </div>

  );
}

// Workflow Builder Component
function WorkflowBuilder({
  formVersionId,
  items,
  existingWorkflow,
  existingActions = [],
  onSave,
  onCancel
}: {
  formVersionId: string;
  items: InspectionFormItem[];
  existingWorkflow?: InspectionWorkflow | null;
  existingActions?: InspectionWorkflowAction[];
  onSave: (workflow: Omit<InspectionWorkflow, 'workflow_id' | 'created_at'>) => void;
  onCancel: () => void;
}) {
  const [description, setDescription] = useState(existingWorkflow?.description || '');
  const [triggerType, setTriggerType] = useState<'InspectionAnyItemFailedTrigger' | 'InspectionFormSubmittedTrigger' | 'InspectionAnyItemPassedTrigger'>(
    existingWorkflow?.trigger_type || 'InspectionAnyItemFailedTrigger'
  );
  const [selectedItems, setSelectedItems] = useState<string[]>(
    existingWorkflow?.trigger_config?.item_ids || items.map(item => item.item_id)
  );
  const [selectedActions, setSelectedActions] = useState<string[]>(
    existingActions.length > 0 ? existingActions.map(action => action.action_type) : []
  );
  const [actionConfigs, setActionConfigs] = useState<Record<string, any>>(
    existingActions.length > 0 
      ? existingActions.reduce((acc, action) => ({ ...acc, [action.action_type]: action.action_config }), {})
      : {}
  );
  const [isActive, setIsActive] = useState(existingWorkflow?.is_active ?? true);
  const [opsTeamEmails, setOpsTeamEmails] = useState<Array<{id: string, name: string, email: string, role: string}>>([]);

  // Fetch ops team emails on component mount
  useEffect(() => {
    const fetchOpsTeamEmails = async () => {
      try {
        const emails = await getOpsTeamEmails();
        setOpsTeamEmails(emails);
      } catch (error) {
        console.error('Error fetching ops team emails:', error);
      }
    };
    fetchOpsTeamEmails();
  }, []);

  // Remove "Create Issue" action when trigger type changes to disabled types
  useEffect(() => {
    if ((triggerType === 'InspectionFormSubmittedTrigger' || triggerType === 'InspectionAnyItemPassedTrigger') 
        && selectedActions.includes('InspectionCreateIssueAction')) {
      setSelectedActions(prev => prev.filter(action => action !== 'InspectionCreateIssueAction'));
      setActionConfigs(prev => {
        const newConfigs = { ...prev };
        delete newConfigs['InspectionCreateIssueAction'];
        return newConfigs;
      });
    }
  }, [triggerType, selectedActions]);

  // Remove "Send Email" action since it's disabled for all workflow types
  useEffect(() => {
    if (selectedActions.includes('InspectionSendEmailAction')) {
      setSelectedActions(prev => prev.filter(action => action !== 'InspectionSendEmailAction'));
      setActionConfigs(prev => {
        const newConfigs = { ...prev };
        delete newConfigs['InspectionSendEmailAction'];
        return newConfigs;
      });
    }
  }, [selectedActions]);

  // Helper functions for managing multiple actions
  const toggleAction = (actionType: string) => {
    setSelectedActions(prev => {
      if (prev.includes(actionType)) {
        // Remove action and its config
        const newConfigs = { ...actionConfigs };
        delete newConfigs[actionType];
        setActionConfigs(newConfigs);
        return prev.filter(action => action !== actionType);
      } else {
        // Add action with default config
        setActionConfigs(prev => ({ ...prev, [actionType]: {} }));
        return [...prev, actionType];
      }
    });
  };

  const updateActionConfig = (actionType: string, config: any) => {
    setActionConfigs(prev => ({ ...prev, [actionType]: config }));
  };

  const handleSave = () => {
    // Validate action configurations
    const validationErrors: string[] = [];
    
    selectedActions.forEach(actionType => {
      const config = actionConfigs[actionType];
      
      if (actionType === 'InspectionChangeVehicleStatusAction') {
        if (!config?.new_status) {
          validationErrors.push('Vehicle status is required for "Change vehicle status" action');
        }
      } else if (actionType === 'InspectionSendEmailAction') {
        if (!config?.recipient_id) {
          validationErrors.push('Recipient is required for "Send email" action');
        }
        if (!config?.subject) {
          validationErrors.push('Subject is required for "Send email" action');
        }
      } else if (actionType === 'InspectionCreateIssueAction') {
        // No validation needed - issue will be created with default title
        // The title will be auto-generated in the SQL function
      }
    });
    
    if (validationErrors.length > 0) {
      alert(`Please fix the following errors:\n${validationErrors.join('\n')}`);
      return;
    }
    
    const workflow: Omit<InspectionWorkflow, 'workflow_id' | 'created_at'> & {
      selected_actions?: string[];
      action_configs?: Record<string, any>;
    } = {
      form_version_id: formVersionId,
      trigger_type: triggerType,
      trigger_config: {
        item_ids: selectedItems,
        condition: triggerType === 'InspectionFormSubmittedTrigger' ? 'form_submitted' : 'item_result'
      },
      description: description || undefined,
      is_active: isActive,
      selected_actions: selectedActions,
      action_configs: actionConfigs
    };

    onSave(workflow);
  };

  const getActionLabel = (actionType: string) => {
    switch (actionType) {
      case 'InspectionSendEmailAction':
        return 'Send an email';
      case 'InspectionChangeVehicleStatusAction':
        return 'Change vehicle status';
      case 'InspectionCreateIssueAction':
        return 'Create an issue';
      default:
        return actionType;
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-6">
        {existingWorkflow ? 'Edit Workflow' : 'Add Workflow'}
      </h3>

      <div className="space-y-6">

        {/* Trigger */}
        <div>
          <label className="block text-lg font-bold text-gray-700 mb-2">Select Trigger</label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label
              className={`
                cursor-pointer border rounded-lg p-4 flex flex-col items-center justify-center transition
                ${triggerType === 'InspectionAnyItemFailedTrigger'
                  ? 'border-blue-600 bg-blue-50 shadow'
                  : 'border-gray-200 bg-white hover:border-blue-400'}
              `}
            >
              <input
                type="radio"
                value="InspectionAnyItemFailedTrigger"
                checked={triggerType === 'InspectionAnyItemFailedTrigger'}
                onChange={(e) => setTriggerType(e.target.value as any)}
                className="hidden"
              />
              <div className="flex items-center justify-center mb-2">
                {triggerType === 'InspectionAnyItemFailedTrigger' && (
                  <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center mr-2">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
                <span className="text-lg font-medium">If an item fails</span>
              </div>
              {/* <span className="text-xs text-gray-500 text-center">Trigger when any item is marked as failed</span> */}
            </label>
            <label
              className={`
                cursor-pointer border rounded-lg p-4 flex flex-col items-center justify-center transition
                ${triggerType === 'InspectionAnyItemPassedTrigger'
                  ? 'border-blue-600 bg-blue-50 shadow'
                  : 'border-gray-200 bg-white hover:border-blue-400'}
              `}
            >
              <input
                type="radio"
                value="InspectionAnyItemPassedTrigger"
                checked={triggerType === 'InspectionAnyItemPassedTrigger'}
                onChange={(e) => setTriggerType(e.target.value as any)}
                className="hidden"
              />
              <div className="flex items-center justify-center mb-2">
                {triggerType === 'InspectionAnyItemPassedTrigger' && (
                  <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center mr-2">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
                <span className="text-lg font-medium">If an item passes</span>
              </div>
              {/* <span className="text-xs text-gray-500 text-center">Trigger when any item is marked as passed</span> */}
            </label>
            <label
              className={`
                cursor-pointer border rounded-lg p-4 flex flex-col items-center justify-center transition
                ${triggerType === 'InspectionFormSubmittedTrigger'
                  ? 'border-blue-600 bg-blue-50 shadow'
                  : 'border-gray-200 bg-white hover:border-blue-400'}
              `}
            >
              <input
                type="radio"
                value="InspectionFormSubmittedTrigger"
                checked={triggerType === 'InspectionFormSubmittedTrigger'}
                onChange={(e) => setTriggerType(e.target.value as any)}
                className="hidden"
              />
              <div className="flex items-center justify-center mb-2">
                {triggerType === 'InspectionFormSubmittedTrigger' && (
                  <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center mr-2">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
                <span className="text-lg font-medium">If form is submitted</span>
              </div>
              {/* <span className="text-xs text-gray-500 text-center">Trigger when the inspection form is submitted</span> */}
            </label>
          </div>

          {/* Item Selection (only for item-based triggers) */}
          {triggerType !== 'InspectionFormSubmittedTrigger' && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Which inspection item? <span className="text-red-500">*</span>
              </label>
              <Select
                value=""
                onValueChange={(value) => {
                  if (value && !selectedItems.includes(value)) {
                    setSelectedItems([...selectedItems, value]);
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={selectedItems.length > 0 ? `${selectedItems.length} item(s) selected` : "Select inspection items"} />
                </SelectTrigger>
                <SelectContent>
                  {items.map(item => (
                    <SelectItem 
                      key={item.item_id} 
                      value={item.item_id}
                      className={selectedItems.includes(item.item_id) ? "bg-blue-50 text-blue-600" : ""}
                    >
                      <div
                        className="flex items-center space-x-2 cursor-pointer"
                        onClick={e => {
                          e.preventDefault();
                          if (selectedItems.includes(item.item_id)) {
                            setSelectedItems(selectedItems.filter(id => id !== item.item_id));
                          } else {
                            setSelectedItems([...selectedItems, item.item_id]);
                          }
                        }}
                      >
                        {selectedItems.includes(item.item_id) && (
                          <svg
                            className="w-4 h-4 text-blue-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                        <span>{item.item_name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedItems.length > 0 && (
                <div className="mt-2">
                  <div className="text-xs text-gray-600 mb-2">Selected items:</div>
                  <div className="flex flex-wrap gap-2">
                    {selectedItems.map(itemId => {
                      const item = items.find(i => i.item_id === itemId);
                      return (
                        <div key={itemId} className="flex items-center space-x-1 bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">
                          <span>{item?.item_name}</span>
                          <button
                            onClick={() => setSelectedItems(selectedItems.filter(id => id !== itemId))}
                            className="text-blue-600 hover:text-blue-800 ml-1"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {selectedItems.length === 0 && (
                <div className="text-xs text-red-500 mt-1">Please select an inspection item.</div>
              )}
            </div>
          )}
        </div>

        {/* Action */}
        <div className="border border-gray-200 rounded-lg p-4 bg-white">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-base font-bold text-gray-900"> Select Action</h4>
          </div>
          
          <p className="text-sm text-gray-600 mb-4">What should happen when this trigger fires?</p>
          
          <div className="space-y-4">
            {/* Send Email Action - DISABLED (Email utility not built yet) */}
            <div className="border border-gray-200 rounded-lg overflow-hidden opacity-50 cursor-not-allowed">
              <div 
                className="p-4 cursor-not-allowed bg-gray-100"
              >
                <div className="flex items-center space-x-3">
                  {selectedActions.includes('InspectionSendEmailAction') && (
                    <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}
                  <span className="font-medium text-gray-900">Send an email</span>
                  {/* <span className="text-xs text-gray-500 ml-2">(Disabled - Email utility not built yet)</span> */}
                </div>
              </div>
              
              {/* Email Configuration */}
              {selectedActions.includes('InspectionSendEmailAction') && (
                <div className="p-4 bg-gray-50 border-t border-gray-200">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Recipients <span className="text-red-500">*</span>
                      </label>
                      <Select
                        value=""
                        onValueChange={(value) => {
                          const currentRecipients = actionConfigs['InspectionSendEmailAction']?.recipient_ids || [];
                          const selectedMember = opsTeamEmails.find(member => member.id === value);
                          
                          if (selectedMember && !currentRecipients.includes(value)) {
                            const newRecipients = [...currentRecipients, value];
                            const newRecipientEmails = newRecipients.map(id => {
                              const member = opsTeamEmails.find(m => m.id === id);
                              return member?.email || '';
                            }).filter(email => email);
                            
                            updateActionConfig('InspectionSendEmailAction', { 
                              ...actionConfigs['InspectionSendEmailAction'], 
                              recipient_ids: newRecipients,
                              recipients: newRecipientEmails
                            });
                          }
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select recipients..." />
                        </SelectTrigger>
                        <SelectContent>
                          {opsTeamEmails
                            .filter(member => !(actionConfigs['InspectionSendEmailAction']?.recipient_ids || []).includes(member.id))
                            .map((member) => (
                            <SelectItem key={member.id} value={member.id}>
                              {member.name} ({member.email}) - {member.role}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      
                      {/* Display selected recipients */}
                      {(actionConfigs['InspectionSendEmailAction']?.recipient_ids || []).length > 0 && (
                        <div className="mt-2 space-y-1">
                          {(actionConfigs['InspectionSendEmailAction']?.recipient_ids || []).map((recipientId: string) => {
                            const member = opsTeamEmails.find(m => m.id === recipientId);
                            return member ? (
                              <div key={recipientId} className="flex items-center justify-between bg-blue-50 px-2 py-1 rounded text-sm">
                                <span>{member.name} ({member.email})</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const currentRecipients = actionConfigs['InspectionSendEmailAction']?.recipient_ids || [];
                                    const newRecipients = currentRecipients.filter((id: string) => id !== recipientId);
                                    const newRecipientEmails = newRecipients.map(id => {
                                      const member = opsTeamEmails.find(m => m.id === id);
                                      return member?.email || '';
                                    }).filter(email => email);
                                    
                                    updateActionConfig('InspectionSendEmailAction', { 
                                      ...actionConfigs['InspectionSendEmailAction'], 
                                      recipient_ids: newRecipients,
                                      recipients: newRecipientEmails
                                    });
                                  }}
                                  className="text-red-500 hover:text-red-700 ml-2"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : null;
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Change Vehicle Status Action */}
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div 
                className={`p-4 cursor-pointer transition-colors ${
                  selectedActions.includes('InspectionChangeVehicleStatusAction') 
                    ? 'bg-blue-50 border-b border-gray-200' 
                    : 'hover:bg-gray-50'
                }`}
                onClick={() => toggleAction('InspectionChangeVehicleStatusAction')}
              >
                <div className="flex items-center space-x-3">
                  {selectedActions.includes('InspectionChangeVehicleStatusAction') && (
                    <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}
                  <span className="font-medium text-gray-900">Change vehicle status</span>
                </div>
              </div>
              
              {/* Vehicle Status Configuration */}
              {selectedActions.includes('InspectionChangeVehicleStatusAction') && (
                <div className="p-4 bg-gray-50 border-t border-gray-200">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        New Vehicle Status <span className="text-red-500">*</span>
                      </label>
                      <Select
                        value={actionConfigs['InspectionChangeVehicleStatusAction']?.new_status || ''}
                        onValueChange={(value) => updateActionConfig('InspectionChangeVehicleStatusAction', { 
                          ...actionConfigs['InspectionChangeVehicleStatusAction'], 
                          new_status: value 
                        })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select vehicle status..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Active">Active</SelectItem>
                          <SelectItem value="Maintenance">Maintenance</SelectItem>
                          <SelectItem value="Docs Pending">Docs Pending</SelectItem>
                          <SelectItem value="Accident">Accident</SelectItem>
                          <SelectItem value="Sold">Sold</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Reason (Optional)
                      </label>
                      <Input
                        placeholder="Enter reason for status change..."
                        value={actionConfigs['InspectionChangeVehicleStatusAction']?.reason || ''}
                        onChange={(e) => updateActionConfig('InspectionChangeVehicleStatusAction', { 
                          ...actionConfigs['InspectionChangeVehicleStatusAction'], 
                          reason: e.target.value 
                        })}
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Create Issue Action */}
            <div className={`border border-gray-200 rounded-lg overflow-hidden ${
              (triggerType === 'InspectionFormSubmittedTrigger' || triggerType === 'InspectionAnyItemPassedTrigger') 
                ? 'opacity-50 cursor-not-allowed' 
                : ''
            }`}>
              <div 
                className={`p-4 transition-colors ${
                  (triggerType === 'InspectionFormSubmittedTrigger' || triggerType === 'InspectionAnyItemPassedTrigger')
                    ? 'cursor-not-allowed bg-gray-100'
                    : selectedActions.includes('InspectionCreateIssueAction') 
                      ? 'bg-blue-50 border-b border-gray-200 cursor-pointer' 
                      : 'hover:bg-gray-50 cursor-pointer'
                }`}
                onClick={() => {
                  if (triggerType !== 'InspectionFormSubmittedTrigger' && triggerType !== 'InspectionAnyItemPassedTrigger') {
                    toggleAction('InspectionCreateIssueAction');
                  }
                }}
              >
                <div className="flex items-center space-x-3">
                  {selectedActions.includes('InspectionCreateIssueAction') && (
                    <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}
                  <span className={`font-medium ${
                    (triggerType === 'InspectionFormSubmittedTrigger' || triggerType === 'InspectionAnyItemPassedTrigger')
                      ? 'text-gray-500'
                      : 'text-gray-900'
                  }`}>
                    Create an issue
                  </span>
                  {(triggerType === 'InspectionFormSubmittedTrigger' || triggerType === 'InspectionAnyItemPassedTrigger') && (
                    <span className="text-xs text-gray-500 ml-2"></span>
                  )}
                </div>
              </div>
              
            </div>
          </div>
        </div>


        {/* Description */}
        <div className="border border-gray-200 rounded-lg p-4 bg-white">
          <h4 className="text-base font-semibold text-gray-900 mb-4">Description</h4>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what this workflow does..."
            className="w-full"
            rows={3}
          />
        </div>

        {/* Enable/Disable */}
        {/* <div className="border border-gray-200 rounded-lg p-4 bg-white"> */}
          <div className="flex items-center space-x-3">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              <span className="ml-3 text-sm font-medium text-gray-700">
                {isActive ? 'Enabled Workflow' : 'Disabled Workflow'}
              </span>
            </label>
          </div>
        {/* </div> */}

        {/* Save & Enable */}
        <div className="flex items-center justify-end pt-4 border-t border-gray-200">
          <div className="flex items-center space-x-3">
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Save Workflow
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Dropdown Options Manager Component
function DropdownOptionsManager({
  itemId,
  options,
  onOptionsChange,
  readOnly = false
}: {
  itemId: string;
  options: DropdownOption[];
  onOptionsChange: (options: DropdownOption[]) => void;
  readOnly?: boolean;
}) {
  const [newLabel, setNewLabel] = useState('');
  const [newFailIfChosen, setNewFailIfChosen] = useState(false);

  const addOption = () => {
    if (newLabel.trim()) {
      // Check if label already exists
      const labelExists = options.some(opt => opt.label === newLabel.trim());
      if (!labelExists) {
        const newOption: DropdownOption = {
          label: newLabel.trim(),
          value: newLabel.trim(), // Use label as value
          fail_if_chosen: newFailIfChosen
        };
        onOptionsChange([...options, newOption]);
        setNewLabel('');
        setNewFailIfChosen(false);
      }
    }
  };

  const removeOption = (index: number) => {
    onOptionsChange(options.filter((_, i) => i !== index));
  };

  const updateOption = (index: number, field: 'label' | 'fail_if_chosen', value: string | boolean) => {
    const updatedOptions = [...options];
    if (field === 'label') {
      // When label changes, also update the value to match
      updatedOptions[index] = { 
        ...updatedOptions[index],
        label: value as string,
        value: value as string
      };
    } else {
      updatedOptions[index] = { ...updatedOptions[index], [field]: value as boolean };
    }
    onOptionsChange(updatedOptions);
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Dropdown Options
        </label>

        {/* Options List */}
        <div className="space-y-3 mb-4">
          {options.map((option, index) => (
            <div key={index} className="border border-gray-200 rounded-lg p-3">
              <div className="flex items-center space-x-2">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-500 mb-1">Label</label>
                  <Input
                    value={option.label}
                    onChange={(e) => updateOption(index, 'label', e.target.value)}
                    className="h-8 text-sm"
                    readOnly={readOnly}
                    placeholder="Display text"
                  />
                </div>
                <div className="flex items-center space-x-2 mt-6">
                  <input
                    type="checkbox"
                    id={`fail-${itemId}-${index}`}
                    checked={option.fail_if_chosen || false}
                    onChange={(e) => updateOption(index, 'fail_if_chosen', e.target.checked)}
                    disabled={readOnly}
                    className="rounded border-gray-300"
                  />
                  <label htmlFor={`fail-${itemId}-${index}`} className="text-sm font-medium text-gray-700">
                    Mark failure as chosen
                  </label>
                </div>
                {!readOnly && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeOption(index)}
                    className="h-8 w-8 p-0 text-red-500 hover:text-red-700 mt-6"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add New Option */}
        {!readOnly && (
          <div className="border border-dashed border-gray-300 rounded-lg p-3">
            <div className="flex items-center space-x-2">
              <div className="flex-1">
                <label className="block text-xs font-medium text-gray-500 mb-1">Label</label>
                <Input
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Display text (e.g., Full)"
                  className="h-8 text-sm"
                  onKeyDown={(e) => e.key === 'Enter' && addOption()}
                />
              </div>
              <div className="flex items-center space-x-2 mt-6">
                <input
                  type="checkbox"
                  id={`new-fail-${itemId}`}
                  checked={newFailIfChosen}
                  onChange={(e) => setNewFailIfChosen(e.target.checked)}
                  className="rounded border-gray-300"
                />
                <label htmlFor={`new-fail-${itemId}`} className="text-sm font-medium text-gray-700">
                  Mark failure as chosen
                </label>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={addOption}
                disabled={!newLabel.trim() || options.some(opt => opt.label === newLabel.trim())}
                className="h-8 px-3 mt-6"
              >
                Add
              </Button>
            </div>
          </div>
        )}

        {options.length === 0 && (
          <div className="text-sm text-gray-500 italic">
            No options added yet. Add options above.
          </div>
        )}
      </div>

    </div>
  );
}

// Rules Configuration Component
function RulesConfiguration({
  item,
  onUpdate,
  readOnly = false
}: {
  item: InspectionFormItem;
  onUpdate: (rules: any) => void;
  readOnly?: boolean;
}) {
  const rules = item.rules || {};

  const updateRule = (key: string, value: any) => {
    const newRules = { ...rules, [key]: value };
    onUpdate(newRules);
  };

  const updateNestedRule = (parentKey: string, childKey: string, value: any) => {
    const newRules = {
      ...rules,
      [parentKey]: {
        ...(rules as any)[parentKey],
        [childKey]: value
      }
    };
    onUpdate(newRules);
  };

  return (
    <div className="space-y-4">
      {/* Note: Required field is handled in the main UI fields section above */}

      {/* Pass/Fail specific rules */}
      {item.item_type === 'Pass/Fail' && (
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id={`require-comment-fail-${item.item_id}`}
              checked={rules.require_comment_on_fail || false}
              onChange={(e) => updateRule('require_comment_on_fail', e.target.checked)}
              disabled={readOnly}
              className="rounded border-gray-300"
            />
            <label htmlFor={`require-comment-fail-${item.item_id}`} className="text-sm font-medium text-gray-700">
              Require comment when marked as "Fail"
            </label>
          </div>
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id={`require-photo-fail-${item.item_id}`}
              checked={rules.require_photo_on_fail || false}
              onChange={(e) => updateRule('require_photo_on_fail', e.target.checked)}
              disabled={readOnly}
              className="rounded border-gray-300"
            />
            <label htmlFor={`require-photo-fail-${item.item_id}`} className="text-sm font-medium text-gray-700">
              Require photo when marked as "Fail"
            </label>
          </div>
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id={`require-comment-pass-${item.item_id}`}
              checked={rules.require_comment_on_pass || false}
              onChange={(e) => updateRule('require_comment_on_pass', e.target.checked)}
              disabled={readOnly}
              className="rounded border-gray-300"
            />
            <label htmlFor={`require-comment-pass-${item.item_id}`} className="text-sm font-medium text-gray-700">
              Require comment when marked as "Pass"
            </label>
          </div>
        </div>
      )}

      {/* Number specific rules */}
      {item.item_type === 'Number' && (
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Valid Range
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Minimum Value
                </label>
                <Input
                  type="number"
                  value={rules.range?.min || ''}
                  onChange={(e) => updateNestedRule('range', 'min', e.target.value ? Number(e.target.value) : undefined)}
                  placeholder="No minimum"
                  className="h-8"
                  disabled={readOnly}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Maximum Value
                </label>
                <Input
                  type="number"
                  value={rules.range?.max || ''}
                  onChange={(e) => updateNestedRule('range', 'max', e.target.value ? Number(e.target.value) : undefined)}
                  placeholder="No maximum"
                  className="h-8"
                  disabled={readOnly}
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              When value is out of range
            </label>
            <Select
              value={rules.on_out_of_range || 'VALIDATION_ERROR'}
              onValueChange={(value) => updateRule('on_out_of_range', value)}
              disabled={readOnly}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="VALIDATION_ERROR">Show validation error (block submission)</SelectItem>
                <SelectItem value="FAIL">Mark as FAIL (create maintenance issue)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Odometer specific rules */}
      {item.item_type === 'Meter Entry' && (
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id={`greater-than-previous-${item.item_id}`}
              checked={rules.validation?.greater_than_previous || false}
              onChange={(e) => updateNestedRule('validation', 'greater_than_previous', e.target.checked)}
              disabled={readOnly}
              className="rounded border-gray-300"
            />
            <label htmlFor={`greater-than-previous-${item.item_id}`} className="text-sm font-medium text-gray-700">
              Must be greater than previous reading
            </label>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              When validation fails
            </label>
            <Select
              value={rules.on_out_of_range || 'VALIDATION_ERROR'}
              onValueChange={(value) => updateRule('on_out_of_range', value)}
              disabled={readOnly}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="VALIDATION_ERROR">Show validation error (block submission)</SelectItem>
                <SelectItem value="FAIL">Mark as FAIL (create maintenance issue)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Photo specific rules */}
      {item.item_type === 'Photo' && (
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Maximum Photos
            </label>
            <Input
              type="number"
              min="1"
              value={rules.max_photos || 1}
              onChange={(e) => updateRule('max_photos', Number(e.target.value))}
              className="h-8"
              disabled={readOnly}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Photo Sources
            </label>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id={`source-camera-${item.item_id}`}
                  checked={rules.source?.includes('camera') || false}
                  onChange={(e) => {
                    const currentSources = rules.source || [];
                    const newSources = e.target.checked
                      ? [...currentSources, 'camera']
                      : currentSources.filter(s => s !== 'camera');
                    updateRule('source', newSources);
                  }}
                  disabled={readOnly}
                  className="rounded border-gray-300"
                />
                <label htmlFor={`source-camera-${item.item_id}`} className="text-sm font-medium text-gray-700">
                  Allow camera capture
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id={`source-gallery-${item.item_id}`}
                  checked={rules.source?.includes('gallery') || false}
                  onChange={(e) => {
                    const currentSources = rules.source || [];
                    const newSources = e.target.checked
                      ? [...currentSources, 'gallery']
                      : currentSources.filter(s => s !== 'gallery');
                    updateRule('source', newSources);
                  }}
                  disabled={readOnly}
                  className="rounded border-gray-300"
                />
                <label htmlFor={`source-gallery-${item.item_id}`} className="text-sm font-medium text-gray-700">
                  Allow gallery selection
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Inspection Item Card Component
function InspectionItemCard({
  item,
  onUpdate,
  onRemove,
  readOnly = false
}: {
  item: InspectionFormItem;
  onUpdate: (id: string, patch: Partial<InspectionFormItem>) => void;
  onRemove: (id: string) => void;
  readOnly?: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(readOnly); // Always expanded in read-only mode
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(item.item_name);

  // Automatically start editing if this is a new item
  useEffect(() => {
    if (item.item_name === 'New Item' && !readOnly) {
      setIsEditing(true);
      setIsExpanded(true);
    }
  }, [item.item_name, readOnly]);

  const getItemTypeIcon = (type: string) => {
    switch (type) {
      case 'Dropdown':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        );
      case 'DateTime':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        );
      case 'Text':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h8" />
          </svg>
        );
      case 'Number':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
          </svg>
        );
      case 'Pass/Fail':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'Photo':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        );
      case 'Signature':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
          </svg>
        );
      case 'Meter Entry':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        );
      default:
        return null;
    }
  };

  const handleSaveEdit = () => {
    if (editName.trim()) {
      onUpdate(item.item_id, { item_name: editName.trim() });
      setIsEditing(false);
    }
  };

  return (
    <div className="border-b border-gray-100 last:border-b-0">
      {/* Header */}
      <div className="flex items-center justify-between py-2">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => !readOnly && setIsExpanded(!isExpanded)}
            className={`transition-colors ${readOnly ? 'text-gray-300 cursor-default' : 'text-gray-400 hover:text-gray-600'}`}
            disabled={readOnly}
          >
            {isExpanded ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            )}
          </button>

          <div className="flex items-center space-x-2">
            {isEditing ? (
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onBlur={handleSaveEdit}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit()}
                onFocus={(e) => {
                  // Select all text if it's the default "New Item" text
                  if (e.target.value === 'New Item') {
                    e.target.select();
                  }
                }}
                className="text-blue-600 font-medium h-8"
                autoFocus
              />
            ) : (
              <span
                className={`font-medium ${readOnly ? 'text-gray-600 cursor-default' : 'text-blue-600 cursor-pointer hover:underline'}`}
                onClick={() => !readOnly && setIsEditing(true)}
              >
                {item.item_name} {!readOnly && item.options?.required && <span className="text-blue-500 ml-1">*</span>}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm" className="flex items-center space-x-1 h-7 px-2">
            {getItemTypeIcon(item.item_type)}
            <span className="text-xs">{item.item_type}</span>
          </Button>

          <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </Button>

          {!readOnly && (
            <Button variant="ghost" size="sm" onClick={() => onRemove(item.item_id)} className="h-7 w-7 p-0">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Button>
          )}
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="pb-4 border-t border-gray-100 mt-3 pt-4">
          <div className="space-y-3 ml-6">
          {/* <div className="space-y-4"> */}
            {/* Common Fields for All Types */}
            <div className="space-y-3">
              {/* Required Checkbox */}
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id={`required-${item.item_id}`}
                  className="rounded border-gray-300"
                  checked={item.options?.required || false}
                  onChange={(e) => {
                    const isRequired = e.target.checked;
                    onUpdate(item.item_id, {
                      options: { ...item.options, required: isRequired }
                    });
                  }}
                />
                <label htmlFor={`required-${item.item_id}`} className="text-sm font-medium text-gray-700">
                  Required
                </label>
              </div>

              {/* Short Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Short Description
                </label>
                <Input
                  placeholder="Enter short description..."
                  className="h-8"
                  value={item.options?.short_description || ''}
                  onChange={(e) => onUpdate(item.item_id, {
                    options: { ...item.options, short_description: e.target.value }
                  })}
                />
              </div>

              {/* Instructions (for most types) */}
              {(item.item_type === 'DateTime' || item.item_type === 'Dropdown' || item.item_type === 'Number' || item.item_type === 'Pass/Fail' || item.item_type === 'Photo') && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Instructions
                  </label>
                  <Textarea
                    placeholder="Enter instructions..."
                    className="h-16 resize-none"
                    value={item.options?.instructions || ''}
                    onChange={(e) => onUpdate(item.item_id, {
                      options: { ...item.options, instructions: e.target.value }
                    })}
                  />
                </div>
              )}
            </div>

            {/* Type-specific settings */}
            {item.item_type === 'DateTime' && (
              <div className="space-y-3">
                
              </div>
            )}

            {item.item_type === 'Dropdown' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Choices
                  </label>
                  <DropdownOptionsManager
                    itemId={item.item_id}
                    options={item.options?.choices || []}
                    onOptionsChange={(choices) => onUpdate(item.item_id, {
                      options: { ...item.options, choices: choices }
                    })}
                    readOnly={readOnly}
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`require-photo-pass-dropdown-${item.item_id}`}
                      className="rounded border-gray-300"
                      checked={item.options?.require_photo_pass || false}
                      onChange={(e) => {
                        const requirePhotoPass = e.target.checked;
                        onUpdate(item.item_id, {
                          options: { ...item.options, require_photo_pass: requirePhotoPass },
                          rules: { ...item.rules, require_photo_pass: requirePhotoPass }
                        });
                      }}
                    />
                    <label htmlFor={`require-photo-pass-dropdown-${item.item_id}`} className="text-sm font-medium text-gray-700">
                      Require photo or comment for "Pass"
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`require-photo-fail-dropdown-${item.item_id}`}
                      className="rounded border-gray-300"
                      checked={item.options?.require_photo_fail || false}
                      onChange={(e) => {
                        const requirePhotoFail = e.target.checked;
                        onUpdate(item.item_id, {
                          options: { ...item.options, require_photo_fail: requirePhotoFail },
                          rules: { ...item.rules, require_photo_fail: requirePhotoFail }
                        });
                      }}
                    />
                    <label htmlFor={`require-photo-fail-dropdown-${item.item_id}`} className="text-sm font-medium text-gray-700">
                      Require photo or comment for "Fail"
                    </label>
                  </div>
                </div>
              </div>
            )}


            {item.item_type === 'Number' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Passing Range
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">
                        Minimum
                      </label>
                      <Input
                        type="number"
                        placeholder="No Minimum"
                        className="h-8"
                        value={item.options?.min_value || ''}
                        onChange={(e) => {
                          const minValue = e.target.value ? Number(e.target.value) : null;
                          onUpdate(item.item_id, {
                            options: { ...item.options, min_value: minValue },
                            rules: {
                              ...item.rules,
                              range: {
                                ...item.rules?.range,
                                min: minValue
                              }
                            }
                          });
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">
                        Maximum
                      </label>
                      <Input
                        type="number"
                        placeholder="No Maximum"
                        className="h-8"
                        value={item.options?.max_value || ''}
                        onChange={(e) => {
                          const maxValue = e.target.value ? Number(e.target.value) : null;
                          onUpdate(item.item_id, {
                            options: { ...item.options, max_value: maxValue },
                            rules: {
                              ...item.rules,
                              range: {
                                ...item.rules?.range,
                                max: maxValue
                              }
                            }
                          });
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`require-photo-pass-number-${item.item_id}`}
                      className="rounded border-gray-300"
                      checked={item.options?.require_photo_pass || false}
                      onChange={(e) => {
                        const requirePhotoPass = e.target.checked;
                        onUpdate(item.item_id, {
                          options: { ...item.options, require_photo_pass: requirePhotoPass },
                          rules: { ...item.rules, require_photo_pass: requirePhotoPass }
                        });
                      }}
                    />
                    <label htmlFor={`require-photo-pass-number-${item.item_id}`} className="text-sm font-medium text-gray-700">
                      Require photo or comment for "Pass"
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`require-photo-fail-number-${item.item_id}`}
                      className="rounded border-gray-300"
                      checked={item.options?.require_photo_fail || false}
                      onChange={(e) => {
                        const requirePhotoFail = e.target.checked;
                        onUpdate(item.item_id, {
                          options: { ...item.options, require_photo_fail: requirePhotoFail },
                          rules: { ...item.rules, require_photo_fail: requirePhotoFail }
                        });
                      }}
                    />
                    <label htmlFor={`require-photo-fail-number-${item.item_id}`} className="text-sm font-medium text-gray-700">
                      Require photo or comment for "Fail"
                    </label>
                  </div>
                </div>
              </div>
            )}

            {item.item_type === 'Pass/Fail' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pass Label
                    </label>
                    <Input
                      value={item.options?.pass_label ?? 'Pass'}
                      className="h-8"
                      onChange={(e) => onUpdate(item.item_id, {
                        options: { ...item.options, pass_label: e.target.value }
                      })}
                      placeholder="Enter pass label"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Fail Label
                    </label>
                    <Input
                      value={item.options?.fail_label ?? 'Fail'}
                      className="h-8"
                      onChange={(e) => onUpdate(item.item_id, {
                        options: { ...item.options, fail_label: e.target.value }
                      })}
                      placeholder="Enter fail label"
                    />
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id={`enable-na-${item.item_id}`}
                    className="rounded border-gray-300"
                    checked={item.options?.enable_NA || false}
                    disabled={readOnly}
                    onChange={(e) => {
                      const enableNa = e.target.checked;
                      onUpdate(item.item_id, {
                        options: { ...item.options, enable_NA: enableNa },
                        rules: { ...item.rules, enable_NA: enableNa }
                      });
                    }}
                  />
                  <label htmlFor={`enable-na-${item.item_id}`} className="text-sm font-medium text-gray-700">
                    Enable N/A option
                  </label>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`require-photo-pass-${item.item_id}`}
                      className="rounded border-gray-300"
                      checked={item.options?.require_photo_pass || false}
                      disabled={readOnly}
                      onChange={(e) => {
                        const requirePhotoPass = e.target.checked;
                        onUpdate(item.item_id, {
                          options: { ...item.options, require_photo_pass: requirePhotoPass },
                          rules: { ...item.rules, require_photo_pass: requirePhotoPass }
                        });
                      }}
                    />
                    <label htmlFor={`require-photo-pass-${item.item_id}`} className="text-sm font-medium text-gray-700">
                      Require photo or comment for "Pass"
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`require-photo-fail-${item.item_id}`}
                      className="rounded border-gray-300"
                      checked={item.options?.require_photo_fail || false}
                      disabled={readOnly}
                      onChange={(e) => {
                        const requirePhotoFail = e.target.checked;
                        onUpdate(item.item_id, {
                          options: { ...item.options, require_photo_fail: requirePhotoFail },
                          rules: { ...item.rules, require_photo_fail: requirePhotoFail }
                        });
                      }}
                    />
                    <label htmlFor={`require-photo-fail-${item.item_id}`} className="text-sm font-medium text-gray-700">
                      Require photo or comment for "Fail"
                    </label>
                  </div>
                </div>
              </div>
            )}

            {item.item_type === 'Photo' && (
              <div className="space-y-3">
                {/* Photo type has no additional fields beyond common ones */}
                
              </div>
            )}

            {item.item_type === 'Signature' && (
              <div className="space-y-3">
                
              </div>
            )}

            {/* Rules Configuration Section */}
            {/* <div className="border-t border-gray-200 pt-4 mt-4">
              <h4 className="text-sm font-semibold text-gray-800 mb-3">Validation Rules</h4>
              <RulesConfiguration 
                item={item}
                onUpdate={(rules) => onUpdate(item.item_id, { rules })}
                readOnly={readOnly}
              />
            </div> */}
          </div>
        </div>
      )}
    </div>
  );
}

function reorder<T>(arr: T[], start: number, end: number): T[] {
  const copy = [...arr];
  const [moved] = copy.splice(start, 1);
  copy.splice(end, 0, moved);
  return copy;
}

export default function InspectionFormBuilderPage() {
  const { form_version_id = '' } = useParams();
  const navigate = useNavigate();
  const { opsTeamId } = useAuth();

  // Check if we're in read-only mode based on URL
  const isReadOnly = window.location.pathname.includes('/view');

  // Check if we're editing a published form (new version will be created on save)
  const isEditingPublished = new URLSearchParams(window.location.search).get('edit') === 'true';

  const [sections, setSections] = useState<InspectionFormSection[]>([]);
  const [items, setItems] = useState<InspectionFormItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [newSectionName, setNewSectionName] = useState('');
  const [hasExistingMeterEntry, setHasExistingMeterEntry] = useState(false);
  const [currentForm, setCurrentForm] = useState<InspectionForm | null>(null);
  const [isNewVersion, setIsNewVersion] = useState(false);

  // Store original data for change detection
  const [originalSections, setOriginalSections] = useState<InspectionFormSection[]>([]);
  const [originalItems, setOriginalItems] = useState<InspectionFormItem[]>([]);

  // Use change detection hooks
  const { hasChanges: hasSectionChanges, resetChanges: resetSectionChanges } = useArrayChangeDetection(
    sections,
    originalSections,
    'id'
  );

  const { hasChanges: hasItemChanges, resetChanges: resetItemChanges } = useArrayChangeDetection(
    items,
    originalItems,
    'item_id'
  );

  // Combined change detection
  const hasChanges = hasSectionChanges || hasItemChanges;

  // Tab state for form builder
  const [activeTab, setActiveTab] = useState<'items' | 'workflows'>('items');

  // Workflow state
  const [workflows, setWorkflows] = useState<InspectionWorkflow[]>([]);
  const [workflowActions, setWorkflowActions] = useState<Record<string, InspectionWorkflowAction[]>>({});
  const [workflowLoading, setWorkflowLoading] = useState(false);

  const { toast } = useToast();
  const [showWorkflowBuilder, setShowWorkflowBuilder] = useState(false);
  const [editingWorkflow, setEditingWorkflow] = useState<InspectionWorkflow | null>(null);
  const [isItemTypesOpen, setIsItemTypesOpen] = useState(false);

  // Modal states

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

  // Helper functions for modals

  const showAlert = (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    setAlertModal({
      isOpen: true,
      title,
      message,
      type
    });
  };


  // Load sections and items when component mounts
  useEffect(() => {
    async function loadData() {
      if (!form_version_id) return;

      setLoading(true);
      try {
        console.log('🔄 Loading form data for:', form_version_id);

        // Load current form information
        const formData = await getInspectionForm(form_version_id);
        console.log('🔍 Loaded form data:', formData);
        
        if (!formData) {
          console.error('❌ Form not found with form_version_id:', form_version_id);
          setAlertModal({
            isOpen: true,
            title: 'Error',
            message: `Form not found with ID: ${form_version_id}`,
            type: 'error'
          });
          return;
        }
        
        setCurrentForm(formData);

        // Check if this is a new version by looking at the form status and edit mode
        // If we're editing a published form, we'll create a new version on save
        if (formData && isEditingPublished) {
          setIsNewVersion(true);
        }

        const [sectionsData, itemsData, workflowsData] = await Promise.all([
          loadSections(form_version_id),
          loadItems(form_version_id),
          loadWorkflows(formData.form_version_id)
        ]);


        console.log('📊 Loaded data:', {
          sectionsCount: sectionsData.length,
          sections: sectionsData.map(s => ({ id: s.id, name: s.name, position: s.position })),
          itemsCount: itemsData.length,
          formData: formData ? { name: formData.name, version: formData.version, status: formData.status } : null
        });

        setSections(sectionsData);
        setItems(itemsData);
        setWorkflows(workflowsData);

        // Load workflow actions for each workflow
        const actionsMap: Record<string, InspectionWorkflowAction[]> = {};
        for (const workflow of workflowsData) {
          try {
            const actions = await loadWorkflowActions(workflow.workflow_id);
            actionsMap[workflow.workflow_id] = actions;
          } catch (error) {
            console.error(`Error loading actions for workflow ${workflow.workflow_id}:`, error);
            actionsMap[workflow.workflow_id] = [];
          }
        }
        setWorkflowActions(actionsMap);

        // Store original data for change detection
        setOriginalSections([...sectionsData]);
        setOriginalItems([...itemsData]);

        // Check for existing meter entry
        const meterExists = await hasMeterEntry(form_version_id);
        setHasExistingMeterEntry(meterExists);

        // Set first section as selected if available
        if (sectionsData.length > 0 && !selectedSectionId) {
          console.log('🎯 Setting first section as selected:', sectionsData[0].id);
          setSelectedSectionId(sectionsData[0].id);
        } else if (sectionsData.length === 0) {
          // If no sections exist, create a default section
          console.log('⚠️ No sections found, creating default section');
          const defaultSection = createEmptySection(form_version_id, 'Default Section', 1);
          setSections([defaultSection]);
          setSelectedSectionId(defaultSection.id);
          setOriginalSections([defaultSection]);
        }
      } catch (error) {
        console.error('❌ Error loading form data:', error);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [form_version_id]);

  const itemsBySection = useMemo(() => {
    const map: Record<string, InspectionFormItem[]> = {};
    for (const it of items) {
      if (!map[it.section_id]) map[it.section_id] = [];
      map[it.section_id].push(it);
    }
    for (const key of Object.keys(map)) map[key].sort((a, b) => a.position - b.position);
    return map;
  }, [items]);

  function addSection() {
    const position = sections.length + 1;
    const s = createEmptySection(form_version_id, newSectionName || `Section ${position}`, position);
    console.log('➕ Adding new section:', { id: s.id, name: s.name, form_version_id: s.form_version_id });
    setSections(prev => [...prev, s]);
    setNewSectionName('');
    if (!selectedSectionId) setSelectedSectionId(s.id);
  }

  function updateSectionName(id: string, name: string) {
    setSections(prev => prev.map(s => s.id === id ? { ...s, name } : s));
  }

  function removeSection(id: string) {
    setSections(prev => prev.filter(s => s.id !== id));
    // If the removed section was selected, clear the selection
    if (selectedSectionId === id) {
      setSelectedSectionId(null);
    }
  }

  function onReorderSections(start: number, end: number) {
    const next = reorder(sections, start, end).map((s, idx) => ({ ...s, position: idx + 1 }));
    setSections(next);
  }


  function addItem(sectionId: string, type: InspectionItemType) {
    // Check if trying to add meter entry when one already exists
    if (type === 'meter_entry' && hasExistingMeterEntry) {
      showAlert(
        'Meter Entry Limit',
        'Only one Meter Entry can be added per form. A meter entry already exists in this form.',
        'warning'
      );
      return;
    }

    const position = (itemsBySection[sectionId]?.length || 0) + 1;
    const it = createEmptyItem(form_version_id, sectionId, type, position);
    console.log('➕ Adding new item:', {
      item_id: it.item_id,
      item_name: it.item_name,
      item_type: it.item_type,
      section_id: it.section_id,
      form_version_id: it.form_version_id
    });
    setItems(prev => [...prev, it]);

    // Update meter entry state if we just added one
    if (type === 'meter_entry') {
      setHasExistingMeterEntry(true);
    }
  }

  function updateItem(id: string, patch: Partial<InspectionFormItem>) {
    setItems(prev => prev.map(i => {
      if (i.item_id === id) {
        // Deep merge for options and rules to preserve JSONB structure
        const updatedItem = { ...i };
        
        if (patch.options !== undefined) {
          updatedItem.options = { ...i.options, ...patch.options };
        }
        
        if (patch.rules !== undefined) {
          updatedItem.rules = { ...i.rules, ...patch.rules };
        }
        
        // Apply other properties normally
        Object.keys(patch).forEach(key => {
          if (key !== 'options' && key !== 'rules') {
            (updatedItem as any)[key] = (patch as any)[key];
          }
        });
        
        return updatedItem;
      }
      return i;
    }));
  }

  function removeItem(id: string) {
    const itemToRemove = items.find(i => i.item_id === id);
    setItems(prev => prev.filter(i => i.item_id !== id));

    // Update meter entry state if we just removed one
    if (itemToRemove && itemToRemove.item_type === 'Meter Entry') {
      setHasExistingMeterEntry(false);
    }
  }

  // Workflow management functions
  const handleCreateWorkflow = async (workflowData: Omit<InspectionWorkflow, 'workflow_id' | 'created_at'> & {
    selected_actions?: string[];
    action_configs?: Record<string, any>;
  }) => {
    try {
      setWorkflowLoading(true);
      
      console.log('🔍 Creating workflow with data:', workflowData);
      console.log('🔍 Current form:', currentForm);
      console.log('🔍 Form version ID from URL:', form_version_id);
      console.log('🔍 Form version ID from current form:', currentForm?.form_version_id);
      
      // Validate that the form exists
      if (!currentForm) {
        throw new Error('Form not found. Please refresh the page and try again.');
      }
      
      // Extract only the workflow fields, excluding action-related fields
      const { selected_actions, action_configs, ...workflowUpdates } = workflowData;
      const newWorkflow = await saveWorkflow({
        ...workflowUpdates,
        created_by: opsTeamId || undefined
      });
      
      // Create multiple workflow actions
      const createdActions: InspectionWorkflowAction[] = [];
      const actionsToCreate = selected_actions || [];
      const configs = action_configs || {};
      
      for (let i = 0; i < actionsToCreate.length; i++) {
        const actionType = actionsToCreate[i];
        const actionData: Omit<InspectionWorkflowAction, 'action_id'> = {
          workflow_id: newWorkflow.workflow_id,
          action_type: actionType as 'InspectionChangeVehicleStatusAction' | 'InspectionCreateIssueAction' | 'InspectionSendEmailAction',
          action_config: configs[actionType] || {},
          action_order: i + 1
        };
        
        const newAction = await saveWorkflowAction(actionData);
        createdActions.push(newAction);
      }
      
      // Update the workflow actions state
      setWorkflowActions(prev => ({
        ...prev,
        [newWorkflow.workflow_id]: createdActions
      }));
      
      setWorkflows(prev => [newWorkflow, ...prev]);
      setShowWorkflowBuilder(false);

      setAlertModal({
        isOpen: true,
        title: 'Success',
        message: `Workflow created successfully with ${createdActions.length} action(s)!`,
        type: 'success'
      });
    } catch (error) {
      console.error('Error creating workflow:', error);
      console.error('Workflow data that failed:', workflowData);
      setAlertModal({
        isOpen: true,
        title: 'Error',
        message: `Failed to create workflow: ${error instanceof Error ? error.message : 'Unknown error'}`,
        type: 'error'
      });
    } finally {
      setWorkflowLoading(false);
    }
  };

  const handleToggleWorkflow = async (workflowId: string, isActive: boolean) => {
    try {
      await updateWorkflow(workflowId, { is_active: isActive });
      setWorkflows(prev => prev.map(w =>
        w.workflow_id === workflowId ? { ...w, is_active: isActive } : w
      ));
    } catch (error) {
      console.error('Error toggling workflow:', error);
      setAlertModal({
        isOpen: true,
        title: 'Error',
        message: 'Failed to update workflow. Please try again.',
        type: 'error'
      });
    }
  };

  const handleDeleteWorkflow = async (workflowId: string) => {
    if (window.confirm('Are you sure you want to delete this workflow?')) {
      try {
        await deleteWorkflow(workflowId);
        setWorkflows(prev => prev.filter(w => w.workflow_id !== workflowId));
        setAlertModal({
          isOpen: true,
          title: 'Success',
          message: 'Workflow deleted successfully!',
          type: 'success'
        });
      } catch (error) {
        console.error('Error deleting workflow:', error);
        setAlertModal({
          isOpen: true,
          title: 'Error',
          message: 'Failed to delete workflow. Please try again.',
          type: 'error'
        });
      }
    }
  };

  const handleEditWorkflow = (workflow: InspectionWorkflow) => {
    setEditingWorkflow(workflow);
    setShowWorkflowBuilder(true);
  };

  const handleUpdateWorkflow = async (workflowData: Omit<InspectionWorkflow, 'workflow_id' | 'created_at'> & {
    selected_actions?: string[];
    action_configs?: Record<string, any>;
  }) => {
    if (!editingWorkflow) return;
    
    try {
      setWorkflowLoading(true);
      
      // Extract only the workflow fields, excluding action-related fields
      const { selected_actions, action_configs, ...workflowUpdates } = workflowData;
      const updatedWorkflow = await updateWorkflow(editingWorkflow.workflow_id, workflowUpdates);
      
      // Handle multiple actions update
      if (selected_actions && selected_actions.length > 0) {
        const existingActions = workflowActions[editingWorkflow.workflow_id] || [];
        const configs = action_configs || {};
        
        // Delete all existing actions first
        for (const existingAction of existingActions) {
          try {
            await deleteWorkflowAction(existingAction.action_id);
          } catch (error) {
            console.error('Error deleting existing action:', error);
          }
        }
        
        // Create new actions
        const createdActions: InspectionWorkflowAction[] = [];
        for (let i = 0; i < selected_actions.length; i++) {
          const actionType = selected_actions[i];
          const actionData: Omit<InspectionWorkflowAction, 'action_id'> = {
            workflow_id: editingWorkflow.workflow_id,
            action_type: actionType as 'InspectionChangeVehicleStatusAction' | 'InspectionCreateIssueAction' | 'InspectionSendEmailAction',
            action_config: configs[actionType] || {},
            action_order: i + 1
          };
          
          const newAction = await saveWorkflowAction(actionData);
          createdActions.push(newAction);
        }
        
        // Update the workflow actions state
        setWorkflowActions(prev => ({
          ...prev,
          [editingWorkflow.workflow_id]: createdActions
        }));
      }
      
      setWorkflows(prev => prev.map(w => w.workflow_id === editingWorkflow.workflow_id ? updatedWorkflow : w));
      setShowWorkflowBuilder(false);
      setEditingWorkflow(null);
      setAlertModal({
        isOpen: true,
        title: 'Success',
        message: `Workflow updated successfully with ${selected_actions?.length || 0} action(s)!`,
        type: 'success'
      });
    } catch (error) {
      console.error('Error updating workflow:', error);
      console.error('Workflow data that failed:', workflowData);
      console.error('Editing workflow:', editingWorkflow);
      setAlertModal({
        isOpen: true,
        title: 'Error',
        message: `Failed to update workflow: ${error instanceof Error ? error.message : 'Unknown error'}`,
        type: 'error'
      });
    } finally {
      setWorkflowLoading(false);
    }
  };

  // Validation functions

  function hasEmptySections(): string[] {
    const emptySections: string[] = [];

    sections.forEach(section => {
      const sectionItems = items.filter(item => item.section_id === section.id);
      if (sectionItems.length === 0) {
        emptySections.push(section.name);
      }
    });

    return emptySections;
  }

  function validateForm(): { isValid: boolean; errorMessage: string } {
    console.log('🔍 Validating form...');

    // Check if there are any changes (skip this check if we're creating a new version)
    console.log('🔍 Has changes result:', hasChanges);
    console.log('🔍 Is new version:', isNewVersion);

    if (!hasChanges && !isNewVersion) {
      console.log('❌ Validation failed: No changes detected');
      return {
        isValid: false,
        errorMessage: "No changes detected. Please make some modifications before saving."
      };
    }

    // Check for empty sections
    const emptySections = hasEmptySections();
    console.log('🔍 Empty sections check:', emptySections);
    if (emptySections.length > 0) {
      console.log('❌ Validation failed: Empty sections found');
      return {
        isValid: false,
        errorMessage: `The following sections are empty and must contain at least one item: ${emptySections.join(', ')}`
      };
    }

    console.log('✅ Validation passed');
    return { isValid: true, errorMessage: '' };
  }

  async function handleSave() {
    console.log('🚀 handleSave called');
    console.log('🔍 Current state before save:', {
      form_version_id,
      sectionsCount: sections.length,
      itemsCount: items.length,
      sections: sections.map(s => ({ id: s.id, name: s.name, form_version_id: s.form_version_id })),
      items: items.map(i => ({ id: i.item_id, name: i.item_name, type: i.item_type, form_version_id: i.form_version_id })),
      originalSectionsCount: originalSections.length,
      originalItemsCount: originalItems.length
    });

    // Validate form before saving
    const validation = validateForm();
    console.log('🔍 Validation result:', validation);
    if (!validation.isValid) {
      showAlert('Validation Error', validation.errorMessage, 'error');
      return;
    }

    setSaving(true);
    try {
      console.log('💾 Starting save process:', {
        form_version_id,
        sectionsCount: sections.length,
        itemsCount: items.length,
        currentForm: currentForm ? { name: currentForm.name, version: currentForm.version, status: currentForm.status } : null,
        isEditingPublished
      });

      let targetFormVersionId = form_version_id;

      // If we're editing a published form, create a new version first
      if (isEditingPublished && currentForm && currentForm.status === 'Published') {
        console.log('🔄 Creating new version for published form...');
        const newForm = await createNewFormVersion(currentForm, {
          name: currentForm.name,
          description: currentForm.description,
          created_by: currentForm.created_by
        });

        console.log('✅ Created new form version:', {
          new_form_version_id: newForm.form_version_id,
          new_version: newForm.version
        });

        // Update the target form version ID to the new one
        targetFormVersionId = newForm.form_version_id;

        // Archive the old version
        await archiveOldVersions(currentForm.form_id, newForm.form_version_id);
        console.log('✅ Archived old version');

        // Update the current form state to reflect the new version
        setCurrentForm(newForm);

        // Update sections and items to use the new form_version_id
        const updatedSections = sections.map(section => ({
          ...section,
          form_version_id: newForm.form_version_id
        }));

        const updatedItems = items.map(item => ({
          ...item,
          form_version_id: newForm.form_version_id
        }));

        setSections(updatedSections);
        setItems(updatedItems);

        // Copy workflows from the previous version
        console.log('🔄 Copying workflows from previous version...');
        try {
          await copyFormDataToNewVersion(currentForm.form_version_id, newForm.form_version_id);
          console.log('✅ Successfully copied workflows to new version');
          
          // Reload workflows for the new version
          const newWorkflows = await loadWorkflows(newForm.form_version_id);
          setWorkflows(newWorkflows);
          
          // Load workflow actions for each workflow
          const actionsMap: Record<string, InspectionWorkflowAction[]> = {};
          for (const workflow of newWorkflows) {
            try {
              const actions = await loadWorkflowActions(workflow.workflow_id);
              actionsMap[workflow.workflow_id] = actions;
            } catch (error) {
              console.error(`Error loading actions for workflow ${workflow.workflow_id}:`, error);
              actionsMap[workflow.workflow_id] = [];
            }
          }
          setWorkflowActions(actionsMap);
          
          console.log('✅ Successfully loaded workflows and actions for new version');
        } catch (error) {
          console.error('❌ Error copying workflows to new version:', error);
          // Don't throw error - workflow copying failure shouldn't prevent form creation
        }

        // Don't update original data when creating a new version
        // This allows new entries added after version creation to be detected as changes
        console.log('🔍 New version created - keeping original data for change detection:', {
          originalSectionsCount: originalSections.length,
          originalItemsCount: originalItems.length,
          currentSectionsCount: updatedSections.length,
          currentItemsCount: updatedItems.length
        });

        console.log('🔍 Current sections that will be saved to new version:', updatedSections.map(s => ({ id: s.id, name: s.name, form_version_id: s.form_version_id })));
        console.log('🔍 Current items that will be saved to new version:', updatedItems.map(i => ({ id: i.item_id, name: i.item_name, type: i.item_type, form_version_id: i.form_version_id })));
        // setOriginalSections([...updatedSections]);
        // setOriginalItems([...updatedItems]);

        // Update the URL to reflect the new version without reloading the component
        window.history.replaceState(null, '', `/inspections/forms/${encodeURIComponent(newForm.form_version_id)}/builder`);
      }

      // Save sections and items to the target version
      // Always save if we created a new version to ensure data is properly saved
      // Also save if we're editing an existing version and there are changes

      // Check if we need to save
      // Always save if we're not creating a new version (editing existing version)
      // Always save if we created a new version (to ensure data is properly saved to new version)
      // Only skip saving if we're editing an existing version and there are no changes
      const isNewVersion = targetFormVersionId !== form_version_id;
      const needsSave = isNewVersion || hasChanges;

      console.log('🔍 Save decision logic:', {
        targetFormVersionId,
        form_version_id,
        isNewVersion: targetFormVersionId !== form_version_id,
        hasChanges,
        needsSave,
        sectionsCount: sections.length,
        itemsCount: items.length
      });

      console.log('🔍 Current sections state:', sections.map(s => ({ id: s.id, name: s.name, form_version_id: s.form_version_id })));
      console.log('🔍 Current items state:', items.map(i => ({ id: i.item_id, name: i.item_name, section_id: i.section_id, form_version_id: i.form_version_id })));

      if (needsSave) {
        // If we created a new version, we need to update the sections and items to use the new form_version_id
        // and generate new IDs to avoid conflicts
        const sectionIdMapping: Record<string, string> = {};
        const sectionsToSave = sections.map(section => {
          let newSectionId = section.id;

          // Generate new ID for non-default sections when creating a new version
          if (targetFormVersionId !== form_version_id && section.name !== 'Default Section') {
            newSectionId = crypto.randomUUID();
          } else if (section.name === 'Default Section') {
            // For Default Section, use the deterministic ID based on the new form_version_id
            newSectionId = getDefaultSectionId(targetFormVersionId);
          }

          sectionIdMapping[section.id] = newSectionId;

          return {
            ...section,
            id: newSectionId,
            form_version_id: targetFormVersionId
          };
        });

        const itemsToSave = items.map(item => ({
          ...item,
          item_id: targetFormVersionId !== form_version_id ? crypto.randomUUID() : item.item_id,
          form_version_id: targetFormVersionId,
          section_id: sectionIdMapping[item.section_id] || item.section_id
        }));

        console.log('💾 About to save sections and items:', {
          targetFormVersionId,
          sectionsCount: sectionsToSave.length,
          itemsCount: itemsToSave.length,
          sections: sectionsToSave.map(s => ({ id: s.id, name: s.name, form_version_id: s.form_version_id })),
          items: itemsToSave.map(i => ({ id: i.item_id, name: i.item_name, form_version_id: i.form_version_id }))
        });

        console.log('🔍 Section ID mapping for save:', sectionIdMapping);

        console.log('🚀 Calling saveSections...');
        const savedSections = await saveSections(targetFormVersionId, sectionsToSave);
        console.log('✅ saveSections completed, returned:', savedSections);

        console.log('🚀 Calling saveItems...');
        const savedItems = await saveItems(targetFormVersionId, itemsToSave);
        console.log('✅ saveItems completed, returned:', savedItems);

        // Verify the save by reloading the data
        console.log('🔍 Verifying save by reloading data...');
        const [reloadedSections, reloadedItems] = await Promise.all([
          loadSections(targetFormVersionId),
          loadItems(targetFormVersionId)
        ]);
        console.log('🔍 Reloaded sections:', reloadedSections.map(s => ({ id: s.id, name: s.name, form_version_id: s.form_version_id })));
        console.log('🔍 Reloaded items:', reloadedItems.map(i => ({ id: i.item_id, name: i.item_name, type: i.item_type, form_version_id: i.form_version_id })));

        // Update original data to reflect the saved state and reset change detection
        setOriginalSections([...reloadedSections]);
        setOriginalItems([...reloadedItems]);
        resetSectionChanges();
        resetItemChanges();

        // Switch to workflows tab after successful save
        setActiveTab('workflows');
      } else {
        console.log('✅ No changes to save - skipping save operation');
      }

      console.log('✅ Form saved successfully');

      console.log('✅ Form saved and published successfully!');
      showAlert('Success', 'Form saved and published successfully!', 'success');

      // Redirect to Inspection Forms page after successful save.
      setTimeout(() => {
        navigate('/inspections/forms');
      }, 1500); // Wait 1.5 seconds to show the success message
    } catch (error) {
      console.error('❌ Error saving form:', error);
      showAlert(
        'Error Saving Form',
        `Error saving form: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  const orderedSections = [...sections].sort((a, b) => a.position - b.position);
  const activeSectionId = selectedSectionId || orderedSections[0]?.id || null;

  // Debug logging for dropdown
  console.log('🔍 Dropdown debug:', {
    sectionsCount: sections.length,
    orderedSectionsCount: orderedSections.length,
    orderedSections: orderedSections.map(s => ({ id: s.id, name: s.name, position: s.position })),
    selectedSectionId,
    activeSectionId
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Inspection Form Builder</h1>
          <div className="flex gap-2">
            <ArrowLeft
              className="h-4 w-4 cursor-pointer hover:text-gray-600"
              onClick={() => navigate('/inspections/forms')}
            />
          </div>
        </div>
        <div className="text-center py-8">Loading form data...</div>
      </div>
    );
  }

  const renderItemTypesPanel = () => (
    <>
      <h2 className="text-lg font-semibold text-gray-900 mb-2">Add Item Types</h2>
      <div className="mb-4">
        <label className="text-sm font-medium text-gray-700 mb-2 block">Add to Section:</label>
        <Select value={selectedSectionId || ''} onValueChange={setSelectedSectionId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select a section" />
          </SelectTrigger>
          <SelectContent>
            {orderedSections.map((section) => (
              <SelectItem key={section.id} value={section.id}>
                {section.name === 'Default Section' ? 'Default Section' : section.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-3">
        {!isReadOnly && (
          <Button
            variant="outline"
            className="w-full justify-start h-auto p-4 text-left border-dashed border-2 border-gray-300 hover:border-gray-400"
            onClick={() => {
              const position = sections.length + 1;
              const newSection = createEmptySection(form_version_id, 'New Section', position);
              setSections(prev => [...prev, newSection]);
              setSelectedSectionId(newSection.id);
            }}
          >
            <div className="flex items-center space-x-3">
              <div className="w-5 h-5 text-gray-500">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <span className="font-medium text-gray-600">Add Section</span>
            </div>
          </Button>
        )}

        {!selectedSectionId && orderedSections.length > 0 && (
          <div className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded p-2 mb-3">
            Please select a section above to add items.
          </div>
        )}
        <div className="space-y-3">
          {!isReadOnly && FIELD_TYPES.filter(f => f.value !== 'section').map((ft) => {
            const isMeterEntryDisabled = ft.value === 'meter_entry' && hasExistingMeterEntry;
            const isDisabled = (!selectedSectionId && orderedSections.length > 0) || isMeterEntryDisabled;

            return (
              <Button
                key={ft.value}
                variant="outline"
                className={`w-full justify-start h-auto p-3 text-left ${isMeterEntryDisabled ? 'opacity-50' : ''}`}
                disabled={isDisabled}
                onClick={() => {
                  if (orderedSections.length === 0) {
                    const defaultSection = createEmptySection(form_version_id, 'Default Section', 0);
                    setSections(prev => [...prev, defaultSection]);
                    setSelectedSectionId(defaultSection.id);
                    addItem(defaultSection.id, ft.value as InspectionItemType);
                  } else {
                    const targetSection = selectedSectionId ?
                      orderedSections.find(s => s.id === selectedSectionId) :
                      orderedSections[0];
                    if (targetSection) {
                      addItem(targetSection.id, ft.value as InspectionItemType);
                    }
                  }
                }}
              >
                <div className="flex items-center space-x-3">
                  <div className="w-5 h-5 text-gray-500">
                    {ft.value === 'date_time' && (
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    )}
                    {ft.value === 'dropdown' && (
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    )}
                    {ft.value === 'free_text' && (
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h8" />
                      </svg>
                    )}
                    {ft.value === 'meter_entry' && (
                      <div className="relative">
                        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                        {isMeterEntryDisabled && (
                          <svg className="absolute -top-1 -right-1 w-3 h-3 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </div>
                    )}
                    {ft.value === 'number' && (
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                      </svg>
                    )}
                    {ft.value === 'pass_fail' && (
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    )}
                    {ft.value === 'photo' && (
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    )}
                    {ft.value === 'complaints' && (
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                      </svg>
                    )}
                    {ft.value === 'signature' && (
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{ft.label}</div>
                    {isMeterEntryDisabled && (
                      <div className="text-xs text-red-500 font-medium">(Already exists)</div>
                    )}
                  </div>
                </div>
              </Button>
            );
          })}
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <ArrowLeft
              className="h-4 w-4 cursor-pointer hover:text-gray-600"
              onClick={() => navigate('/inspections/forms')}
            />
            <div className="text-sm text-gray-500">
              Inspection Forms &gt; {currentForm ? `${currentForm.name} (v${currentForm.version})` : 'Form Builder'}
              {/* {isEditingPublished && currentForm?.status === 'Published' && (
                
              )} */}
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Button variant="ghost" className="text-gray-600" onClick={() => navigate('/inspections/forms')}>Cancel</Button>
            {activeTab === 'items' && (
              <Button variant="outline" className="md:hidden" onClick={() => setIsItemTypesOpen(true)}>
                Add Items
              </Button>
            )}
            {!isReadOnly && (
              <Button
                onClick={handleSave}
                disabled={saving || !hasChanges}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {saving ? 'Saving...' : 'Save Inspection Form'}
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="flex h-[calc(100vh-80px)]">
        {/* Left Panel - Item Types (only show for items tab) */}
        {activeTab === 'items' && (
          <div className="hidden md:block w-80 bg-gray-50 border-r border-gray-200 p-6 overflow-y-auto">
            {renderItemTypesPanel()}
          </div>
        )}

        {/* Right Panel - Form Structure */}
        <div className="flex-1 bg-white border-r border-gray-200 overflow-y-auto">
          <div className="p-6">

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'items' | 'workflows')} className="w-full">
              <TabsList className="mb-6 border-b border-gray-200 flex gap-8 bg-transparent px-0">
                <TabsTrigger
                  value="items"
                  className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'items' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}
                >
                  Inspection Items
                </TabsTrigger>
                <TabsTrigger
                  value="workflows"
                  className={`pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all ${activeTab === 'workflows' ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-blue-700'}`}
                >
                  Workflows
                </TabsTrigger>
              </TabsList>
            </Tabs>


            {/* Tab Content */}
            {activeTab === 'items' && (
              <div className="space-y-4">
                {/* Default Section Items (displayed directly without section header) */}
                {orderedSections.find(s => s.name === 'Default Section') && (
                  <div className="bg-white border border-gray-200 rounded-lg">
                    {isReadOnly ? (
                      <div className="space-y-2">
                        {(itemsBySection[orderedSections.find(s => s.name === 'Default Section')?.id || ''] || []).map((item) => (
                          <InspectionItemCard
                            key={item.item_id}
                            item={item}
                            onUpdate={updateItem}
                            onRemove={removeItem}
                            readOnly={isReadOnly}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {(itemsBySection[orderedSections.find(s => s.name === 'Default Section')?.id || ''] || []).map((item) => (
                          <InspectionItemCard
                            key={item.item_id}
                            item={item}
                            onUpdate={updateItem}
                            onRemove={removeItem}
                            readOnly={isReadOnly}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Custom Sections */}
                {orderedSections.filter(s => s.name !== 'Default Section').map((section) => (
                  <div key={section.id} className="border border-gray-200 rounded-lg">
                    <SectionHeader
                      section={section}
                      onUpdate={updateSectionName}
                      onRemove={removeSection}
                      readOnly={isReadOnly}
                      isSelected={selectedSectionId === section.id}
                      onSelect={() => setSelectedSectionId(section.id)}
                    />

                    <div className="p-4">
                      {isReadOnly ? (
                        <div className="space-y-2">
                          {(itemsBySection[section.id] || []).map((item) => (
                            <InspectionItemCard
                              key={item.item_id}
                              item={item}
                              onUpdate={updateItem}
                              onRemove={removeItem}
                              readOnly={isReadOnly}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(itemsBySection[section.id] || []).map((item) => (
                            <InspectionItemCard
                              key={item.item_id}
                              item={item}
                              onUpdate={updateItem}
                              onRemove={removeItem}
                              readOnly={isReadOnly}
                            />
                          ))}
                        </div>
                      )}

                      {(!itemsBySection[section.id] || itemsBySection[section.id].length === 0) && (
                        <div className="text-center py-8 text-gray-500">
                          No items in this section. Add items using the panel on the right.
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {orderedSections.length === 0 && (
                  <div className="text-center py-12 text-gray-500">
                    <p className="text-lg mb-2">Start building your form</p>
                    <p>Add form items using the panel on the right, or create sections to organize your items.</p>
                  </div>
                )}
              </div>
            )}

            {/* Workflows Tab Content */}
            {activeTab === 'workflows' && (
              <div className="space-y-6">
                {!showWorkflowBuilder ? (
                  <div className="bg-white border border-gray-200 rounded-lg p-6">
                    <div className="flex items-center justify-end mb-4">
                      {/* <h3 className="text-lg font-semibold text-gray-900">Create Workflows for this Form</h3> */}
                      <Button
                        onClick={() => setShowWorkflowBuilder(true)}
                        disabled={isReadOnly}
                        className={`${isReadOnly 
                          ? 'bg-gray-400 cursor-not-allowed' 
                          : 'bg-blue-600 hover:bg-blue-700'
                        }`}
                      >
                        + Add Workflow
                      </Button>
                    </div>

                    {/* Workflow List */}
                    <div className="space-y-4">
                      {workflows.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                          <p className="text-lg mb-2">No workflows created yet</p>
                          <p>Create your first workflow to automate actions based on inspection results.</p>
                        </div>
                      ) : (
                        workflows.map((workflow) => (
                          <WorkflowCard
                            key={workflow.workflow_id}
                            workflow={workflow}
                            actions={workflowActions[workflow.workflow_id] || []}
                            onEdit={handleEditWorkflow}
                            onDelete={handleDeleteWorkflow}
                            onToggle={handleToggleWorkflow}
                            readOnly={isReadOnly}
                          />
                        ))
                      )}
                    </div>
                  </div>
                ) : (
                  <WorkflowBuilder
                    formVersionId={form_version_id}
                    items={items}
                    existingWorkflow={editingWorkflow}
                    existingActions={editingWorkflow ? (workflowActions[editingWorkflow.workflow_id] || []) : []}
                    onSave={editingWorkflow ? handleUpdateWorkflow : handleCreateWorkflow}
                    onCancel={() => {
                      setShowWorkflowBuilder(false);
                      setEditingWorkflow(null);
                    }}
                  />
                )}
              </div>
            )}


          </div>

        </div>

        {/* Mobile Item Types Sheet */}
        <Sheet open={isItemTypesOpen} onOpenChange={setIsItemTypesOpen}>
          <SheetContent side="left" className="w-full sm:max-w-sm p-0 flex flex-col">
            <div className="p-6 overflow-y-auto h-full">
              {renderItemTypesPanel()}
            </div>
          </SheetContent>
        </Sheet>

        {/* Custom Modals */}
        <AlertModal
          isOpen={alertModal.isOpen}
          onClose={() => setAlertModal(prev => ({ ...prev, isOpen: false }))}
          title={alertModal.title}
          message={alertModal.message}
          type={alertModal.type}
        />
      </div>
    </div>
  );
}