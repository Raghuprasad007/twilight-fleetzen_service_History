import { supabase } from '@/integrations/supabase/client';

// Generate readable form IDs
function generateFormId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .substring(0, 50); // Limit length
}

// Generate form version ID
function generateFormVersionId(formId: string, version: number): string {
  return `${formId}-v${version}`;
}

export type InspectionItemType =
  | 'date_time'
  | 'dropdown'
  | 'free_text'
  | 'meter_entry'
  | 'number'
  | 'pass_fail'
  | 'photo'
  | 'signature'
  | 'section'
  | 'complaints';

export type InspectionForm = {
  form_version_id: string;
  form_id: string;
  name: string;
  version: number;
  status: 'Published' | 'Archived';
  description?: string;
  created_at: string;
  created_by?: string;
};

export type InspectionFormSection = {
  id: string;
  form_version_id: string;
  name: string;
  position: number;
  description?: string;
};

// Rules structure for inspection form items
export type InspectionItemRules = {
  // DateTime specific rules
  datetime_type?: 'date_only' | 'date_and_time';

  // Pass/Fail specific rules
  require_comment_on_fail?: boolean;
  require_photo_on_fail?: boolean;
  require_comment_on_pass?: boolean;
  enable_NA?: boolean;
  require_photo_pass?: boolean;
  require_photo_fail?: boolean;

  // Number specific rules
  range?: {
    min?: number;
    max?: number;
  };
  on_out_of_range?: 'FAIL' | 'VALIDATION_ERROR';

  // Odometer specific rules
  validation?: {
    greater_than_previous?: boolean;
  };

  // Photo specific rules
  max_photos?: number;
  source?: ('camera' | 'gallery')[];
};

// Dropdown option structure
export type DropdownOption = {
  label: string;
  value: string;
  fail_if_chosen?: boolean;
};

// Workflow types
export type InspectionWorkflow = {
  workflow_id: string;
  form_version_id: string;
  trigger_type: 'InspectionAnyItemFailedTrigger' | 'InspectionFormSubmittedTrigger' | 'InspectionAnyItemPassedTrigger';
  trigger_config: any;
  description?: string;
  is_active: boolean;
  created_at: string;
  created_by?: string;
};

export type InspectionWorkflowAction = {
  action_id: string;
  workflow_id: string;
  action_type: 'InspectionChangeVehicleStatusAction' | 'InspectionCreateIssueAction' | 'InspectionSendEmailAction';
  action_config: any;
  action_order: number;
};

// UI fields stored in options JSON
export type InspectionItemOptions = {
  // Common UI fields
  required?: boolean;
  short_description?: string;
  instructions?: string;

  // Type-specific UI fields
  datetime_type?: 'date_only' | 'date_and_time';
  min_value?: number | null;
  max_value?: number | null;
  pass_label?: string;
  fail_label?: string;
  enable_NA?: boolean;
  require_photo_pass?: boolean;
  require_photo_fail?: boolean;
  require_comment_pass?: boolean;
  require_comment_fail?: boolean;

  // Dropdown specific
  choices?: DropdownOption[];

  // Complaints specific
  max_complaints?: number;
  placeholder_text?: string;
  enable_photos?: boolean;
};

export type InspectionFormItem = {
  item_id: string;
  form_version_id: string;
  section_id: string;
  item_name: string;
  item_type: 'DateTime' | 'Dropdown' | 'Free Text' | 'Meter Entry' | 'Number' | 'Pass/Fail' | 'Photo' | 'Signature' | 'Complaints';
  position: number;
  options?: InspectionItemOptions;
  rules?: InspectionItemRules;
};


async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    const res = await fetch(input, init);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } catch (e) {
    return null;
  }
}

export async function getInspectionForm(form_version_id: string): Promise<InspectionForm | null> {
  if (!form_version_id || form_version_id.trim() === '') {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from('inspection_forms' as any)
      .select('*')
      .eq('form_version_id', form_version_id)
      .single();

    if (error) {
      console.error('Error fetching inspection form:', error);
      return null;
    }

    return data as unknown as InspectionForm;
  } catch (error) {
    console.error('Network error fetching inspection form:', error);
    return null;
  }
}

export async function getInspectionForms(): Promise<InspectionForm[]> {
  const { data, error } = await supabase
    .from('inspection_forms' as any)
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching inspection forms:', error);
    throw new Error(`Failed to fetch inspection forms: ${error.message}`);
  }

  return (data as unknown as InspectionForm[]) || [];
}

export async function createInspectionForm(payload: { name: string; description?: string; created_by?: string }): Promise<InspectionForm> {
  const form_id = generateFormId(payload.name);
  const version = 1;
  const form_version_id = generateFormVersionId(form_id, version);

  const formData = {
    form_version_id,
    form_id,
    name: payload.name,
    version,
    status: 'Published' as const,
    description: payload.description || null,
    created_by: payload.created_by || null,
  };

  const { data, error } = await supabase
    .from('inspection_forms' as any)
    .insert(formData)
    .select()
    .single();

  if (error) {
    console.error('Error creating inspection form:', error);
    throw new Error(`Failed to create inspection form: ${error.message}`);
  }

  return data as unknown as InspectionForm;
}

export async function createNewFormVersion(existingForm: InspectionForm, payload: { name?: string; description?: string; created_by?: string }): Promise<InspectionForm> {
  // Get the next version number for this form_id
  const { data: existingVersions, error: fetchError } = await supabase
    .from('inspection_forms' as any)
    .select('version')
    .eq('form_id', existingForm.form_id)
    .order('version', { ascending: false });

  if (fetchError) {
    console.error('Error fetching existing versions:', fetchError);
    throw new Error(`Failed to fetch existing versions: ${fetchError.message}`);
  }

  const nextVersion = existingVersions && existingVersions.length > 0
    ? Math.max(...existingVersions.map((v: any) => v.version)) + 1
    : 1;

  const newFormVersionId = generateFormVersionId(existingForm.form_id, nextVersion);

  const formData = {
    form_version_id: newFormVersionId,
    form_id: existingForm.form_id,
    name: payload.name || existingForm.name,
    version: nextVersion,
    status: 'Published' as const,
    description: payload.description || existingForm.description || null,
    created_by: payload.created_by || existingForm.created_by || null,
  };

  const { data, error } = await supabase
    .from('inspection_forms' as any)
    .insert(formData)
    .select()
    .single();

  if (error) {
    console.error('Error creating new form version:', error);
    throw new Error(`Failed to create new form version: ${error.message}`);
  }

  return data as unknown as InspectionForm;
}

export async function saveSections(form_version_id: string, sections: InspectionFormSection[]): Promise<InspectionFormSection[]> {
  console.log('🚀 saveSections called with:', { form_version_id, sectionsCount: sections.length });
  console.log('📋 Sections to save:', sections.map(s => ({ id: s.id, name: s.name, form_version_id: s.form_version_id, position: s.position })));

  // Save ALL sections (including Default Section) to database
  // This ensures proper foreign key references for items

  // First, delete existing sections for this form version
  const { error: deleteError } = await supabase
    .from('inspection_form_sections' as any)
    .delete()
    .eq('form_version_id', form_version_id);

  if (deleteError) {
    console.error('❌ Error deleting existing sections:', deleteError);
    throw new Error(`Failed to delete existing sections: ${deleteError.message}`);
  }

  console.log('✅ Deleted existing sections for form_version_id:', form_version_id);

  // Insert ALL sections (including Default Section)
  if (sections.length > 0) {
    console.log('📝 Inserting sections:', sections);
    const { data, error } = await supabase
      .from('inspection_form_sections' as any)
      .insert(sections)
      .select();

    if (error) {
      console.error('❌ Error saving sections:', error);
      throw new Error(`Failed to save sections: ${error.message}`);
    }

    console.log('✅ Successfully saved sections:', data);
    console.log('🔍 Saved sections details:', data?.map((s: any) => ({ id: s.id, name: s.name, form_version_id: s.form_version_id })));
    return (data as unknown as InspectionFormSection[]) || sections;
  }

  console.log('⚠️ No sections to save');
  return sections;
}

// Helper function to clean items for database storage
function cleanItemForDatabase(item: InspectionFormItem): any {
  // Only include fields that exist in the database schema
  const cleanedItem = {
    item_id: item.item_id,
    form_version_id: item.form_version_id,
    section_id: item.section_id,
    item_name: item.item_name,
    item_type: item.item_type,
    position: item.position,
    options: item.options || {},
    rules: item.rules || {}
  };

  // Clean up options JSONB - remove undefined values and ensure proper structure
  if (cleanedItem.options) {
    const cleanOptions: any = {};
    Object.keys(cleanedItem.options).forEach(key => {
      const value = (cleanedItem.options as any)[key];
      if (value !== undefined && value !== null) {
        cleanOptions[key] = value;
      }
    });
    cleanedItem.options = cleanOptions;
  }

  // Clean up rules JSONB - remove undefined values and ensure proper structure
  if (cleanedItem.rules) {
    const cleanRules: any = {};
    Object.keys(cleanedItem.rules).forEach(key => {
      const value = (cleanedItem.rules as any)[key];
      if (value !== undefined && value !== null) {
        cleanRules[key] = value;
      }
    });
    cleanedItem.rules = cleanRules;
  }

  // Remove undefined values from top-level fields
  Object.keys(cleanedItem).forEach(key => {
    if (cleanedItem[key as keyof typeof cleanedItem] === undefined) {
      delete cleanedItem[key as keyof typeof cleanedItem];
    }
  });

  return cleanedItem;
}

export async function saveItems(form_version_id: string, items: InspectionFormItem[]): Promise<InspectionFormItem[]> {
  console.log('🚀 saveItems called with:', { form_version_id, itemsCount: items.length });
  console.log('📋 Items to save:', items.map(i => ({ id: i.item_id, name: i.item_name, type: i.item_type, section_id: i.section_id, form_version_id: i.form_version_id })));

  // First, delete existing items for this form version
  const { error: deleteError } = await supabase
    .from('inspection_form_items' as any)
    .delete()
    .eq('form_version_id', form_version_id);

  if (deleteError) {
    console.error('❌ Error deleting existing items:', deleteError);
    throw new Error(`Failed to delete existing items: ${deleteError.message}`);
  }

  console.log('✅ Deleted existing items for form_version_id:', form_version_id);

  // Insert ALL items (including those in Default Section and custom sections)
  // All items are saved to inspection_form_items table with proper section_id references
  if (items.length > 0) {
    // Clean items to only include database fields
    const cleanedItems = items.map(cleanItemForDatabase);
    console.log('📝 Inserting cleaned items:', cleanedItems);

    const { data, error } = await supabase
      .from('inspection_form_items' as any)
      .insert(cleanedItems)
      .select();

    if (error) {
      console.error('❌ Error saving items:', error);
      throw new Error(`Failed to save items: ${error.message}`);
    }

    console.log('✅ Successfully saved items:', data);
    console.log('🔍 Saved items details:', data?.map((i: any) => ({ id: i.item_id, name: i.item_name, type: i.item_type, form_version_id: i.form_version_id })));
    return (data as unknown as InspectionFormItem[]) || items;
  }

  console.log('⚠️ No items to save');
  return items;
}

export async function loadSections(form_version_id: string): Promise<InspectionFormSection[]> {
  if (!form_version_id || form_version_id.trim() === '') {
    return [];
  }

  console.log('📂 Loading sections for form_version_id:', form_version_id);

  const { data, error } = await supabase
    .from('inspection_form_sections' as any)
    .select('*')
    .eq('form_version_id', form_version_id)
    .order('position', { ascending: true });

  if (error) {
    console.error('❌ Error loading sections:', error);
    throw new Error(`Failed to load sections: ${error.message}`);
  }

  const dbSections = (data as unknown as InspectionFormSection[]) || [];
  console.log('📊 Loaded sections from DB:', { count: dbSections.length, sections: dbSections });

  // If no sections exist, create the Default Section and save it to database
  if (dbSections.length === 0) {
    console.log('⚠️ No sections found, creating default section');
    const defaultSection: InspectionFormSection = {
      id: getDefaultSectionId(form_version_id),
      form_version_id,
      name: 'Default Section',
      position: 1
    };

    // Save the Default Section to database
    const { data: savedDefault, error: saveError } = await supabase
      .from('inspection_form_sections' as any)
      .insert(defaultSection)
      .select()
      .single();

    if (saveError) {
      console.error('❌ Error saving default section:', saveError);
      // Return the default section anyway for UI consistency
      return [defaultSection];
    }

    console.log('✅ Created and saved default section:', savedDefault);
    return [savedDefault as unknown as InspectionFormSection];
  }

  return dbSections;
}

export async function loadItems(form_version_id: string): Promise<InspectionFormItem[]> {
  if (!form_version_id || form_version_id.trim() === '') {
    return [];
  }

  console.log('📂 Loading items for form_version_id:', form_version_id);

  const { data, error } = await supabase
    .from('inspection_form_items' as any)
    .select('*')
    .eq('form_version_id', form_version_id)
    .order('position', { ascending: true });

  if (error) {
    console.error('❌ Error loading items:', error);
    throw new Error(`Failed to load items: ${error.message}`);
  }

  const items = (data as unknown as InspectionFormItem[]) || [];
  console.log('📊 Loaded items from DB:', { count: items.length, items });

  // Synchronize fields between options and rules
  const synchronizedItems = items.map(item => {
    const options = item.options || {};
    const rules = item.rules || {};
    let updatedItem = { ...item };


    // Sync range values for Number items
    if (item.item_type === 'Number') {
      const hasOptionsRange = options.min_value !== undefined || options.max_value !== undefined;
      const hasRulesRange = rules.range?.min !== undefined || rules.range?.max !== undefined;

      if (hasOptionsRange && !hasRulesRange) {
        // Copy from options to rules
        updatedItem.rules = {
          ...updatedItem.rules,
          range: {
            min: options.min_value,
            max: options.max_value
          }
        };
      } else if (hasRulesRange && !hasOptionsRange) {
        // Copy from rules to options
        updatedItem.options = {
          ...updatedItem.options,
          min_value: rules.range?.min,
          max_value: rules.range?.max
        };
      }
    }

    // Sync Date/Time type
    if (item.item_type === 'DateTime') {
      if (options.datetime_type !== undefined && rules.datetime_type === undefined) {
        updatedItem.rules = { ...updatedItem.rules, datetime_type: options.datetime_type };
      } else if (rules.datetime_type !== undefined && options.datetime_type === undefined) {
        updatedItem.options = { ...updatedItem.options, datetime_type: rules.datetime_type };
      }
    }

    // Sync Pass/Fail options
    if (item.item_type === 'Pass/Fail') {
      const passFailFields = ['enable_NA', 'require_photo_pass', 'require_photo_fail', 'require_comment_pass', 'require_comment_fail'];
      passFailFields.forEach(field => {
        if (options[field as keyof typeof options] !== undefined && rules[field as keyof typeof rules] === undefined) {
          updatedItem.rules = { ...updatedItem.rules, [field]: options[field as keyof typeof options] };
        } else if (rules[field as keyof typeof rules] !== undefined && options[field as keyof typeof options] === undefined) {
          updatedItem.options = { ...updatedItem.options, [field]: rules[field as keyof typeof rules] };
        }
      });
    }


    return updatedItem;
  });

  return synchronizedItems;
}

export function getDefaultSectionId(form_version_id: string): string {
  // Generate a consistent UUID for the default section
  // Using a deterministic approach based on form_version_id
  const hash = form_version_id.split('').reduce((a, b) => {
    a = ((a << 5) - a) + b.charCodeAt(0);
    return a & a;
  }, 0);

  // Create a UUID-like string that's deterministic and database-compatible
  const uuid = `00000000-0000-4000-8000-${Math.abs(hash).toString(16).padStart(12, '0')}`;
  return uuid;
}

export function createEmptySection(form_version_id: string, name = 'New Section', position = 1): InspectionFormSection {
  // Use consistent ID for Default Section
  if (name === 'Default Section') {
    return {
      id: getDefaultSectionId(form_version_id),
      form_version_id,
      name,
      position: 1
    };
  }

  return {
    id: crypto.randomUUID(),
    form_version_id,
    name,
    position
  };
}

export async function copyFormDataToNewVersion(sourceFormVersionId: string, targetFormVersionId: string): Promise<void> {
  console.log('🔄 Copying form data from', sourceFormVersionId, 'to', targetFormVersionId);

  // Copy sections
  const { data: sourceSections, error: sectionsError } = await supabase
    .from('inspection_form_sections' as any)
    .select('*')
    .eq('form_version_id', sourceFormVersionId);

  if (sectionsError) {
    console.error('❌ Error fetching source sections:', sectionsError);
    throw new Error(`Failed to fetch source sections: ${sectionsError.message}`);
  }

  console.log('📊 Found source sections:', { count: sourceSections?.length || 0, sections: sourceSections });

  if (sourceSections && sourceSections.length > 0) {
    // Create new sections with new form_version_id
    const newSections = sourceSections.map((section: any) => ({
      ...section,
      id: section.name === 'Default Section'
        ? getDefaultSectionId(targetFormVersionId)
        : crypto.randomUUID(), // Generate new UUID for custom sections, deterministic ID for Default Section
      form_version_id: targetFormVersionId
    }));

    console.log('📝 Creating new sections:', newSections);
    console.log('🔍 Section ID mapping details:', newSections.map(s => ({
      name: s.name,
      newId: s.id
    })));

    const { error: insertSectionsError } = await supabase
      .from('inspection_form_sections' as any)
      .insert(newSections);

    if (insertSectionsError) {
      console.error('❌ Error inserting new sections:', insertSectionsError);
      throw new Error(`Failed to insert new sections: ${insertSectionsError.message}`);
    }

    console.log('✅ Successfully copied sections');

    // Create mapping of old section IDs to new section IDs
    const sectionIdMapping: Record<string, string> = {};
    sourceSections.forEach((oldSection: any, index) => {
      sectionIdMapping[oldSection.id] = newSections[index].id;
    });

    console.log('🔗 Section ID mapping:', sectionIdMapping);

    // Copy items
    const { data: sourceItems, error: itemsError } = await supabase
      .from('inspection_form_items' as any)
      .select('*')
      .eq('form_version_id', sourceFormVersionId);

    if (itemsError) {
      console.error('❌ Error fetching source items:', itemsError);
      throw new Error(`Failed to fetch source items: ${itemsError.message}`);
    }

    console.log('📊 Found source items:', { count: sourceItems?.length || 0, items: sourceItems });

    if (sourceItems && sourceItems.length > 0) {
      const newItems = sourceItems.map((item: any) => ({
        ...item,
        item_id: crypto.randomUUID(),
        form_version_id: targetFormVersionId,
        section_id: sectionIdMapping[item.section_id] // Map to new section ID
      }));

      console.log('📝 Creating new items:', newItems);

      const { error: insertItemsError } = await supabase
        .from('inspection_form_items' as any)
        .insert(newItems);

      if (insertItemsError) {
        console.error('❌ Error inserting new items:', insertItemsError);
        throw new Error(`Failed to insert new items: ${insertItemsError.message}`);
      }

      console.log('✅ Successfully copied items');
    } else {
      console.log('⚠️ No items to copy');
    }
  } else {
    console.log('⚠️ No sections to copy');
  }

  // Copy workflows
  const { data: sourceWorkflows, error: workflowsError } = await supabase
    .from('inspection_workflows' as any)
    .select('*')
    .eq('form_version_id', sourceFormVersionId);

  if (workflowsError) {
    console.error('❌ Error fetching source workflows:', workflowsError);
    throw new Error(`Failed to fetch source workflows: ${workflowsError.message}`);
  }

  console.log('📊 Found source workflows:', { count: sourceWorkflows?.length || 0, workflows: sourceWorkflows });

  if (sourceWorkflows && sourceWorkflows.length > 0) {
    // Create mapping of old workflow IDs to new workflow IDs
    const workflowIdMapping: Record<string, string> = {};

    // Create new workflows with new form_version_id
    const newWorkflows = sourceWorkflows.map((workflow: any) => {
      const newWorkflowId = crypto.randomUUID();
      workflowIdMapping[workflow.workflow_id] = newWorkflowId;

      return {
        ...workflow,
        workflow_id: newWorkflowId,
        form_version_id: targetFormVersionId
      };
    });

    console.log('📝 Creating new workflows:', newWorkflows);
    console.log('🔍 Workflow ID mapping:', workflowIdMapping);

    const { error: insertWorkflowsError } = await supabase
      .from('inspection_workflows' as any)
      .insert(newWorkflows);

    if (insertWorkflowsError) {
      console.error('❌ Error inserting new workflows:', insertWorkflowsError);
      throw new Error(`Failed to insert new workflows: ${insertWorkflowsError.message}`);
    }

    console.log('✅ Successfully copied workflows');

    // Copy workflow actions
    for (const oldWorkflowId of Object.keys(workflowIdMapping)) {
      const newWorkflowId = workflowIdMapping[oldWorkflowId];

      const { data: sourceActions, error: actionsError } = await supabase
        .from('inspection_workflow_actions' as any)
        .select('*')
        .eq('workflow_id', oldWorkflowId);

      if (actionsError) {
        console.error(`❌ Error fetching actions for workflow ${oldWorkflowId}:`, actionsError);
        continue; // Continue with other workflows even if one fails
      }

      if (sourceActions && sourceActions.length > 0) {
        const newActions = sourceActions.map((action: any) => ({
          ...action,
          action_id: crypto.randomUUID(),
          workflow_id: newWorkflowId
        }));

        const { error: insertActionsError } = await supabase
          .from('inspection_workflow_actions' as any)
          .insert(newActions);

        if (insertActionsError) {
          console.error(`❌ Error inserting actions for workflow ${newWorkflowId}:`, insertActionsError);
          continue; // Continue with other workflows even if one fails
        }

        console.log(`✅ Successfully copied ${newActions.length} actions for workflow ${newWorkflowId}`);
      }
    }
  } else {
    console.log('⚠️ No workflows to copy');
  }

  console.log('✅ Form data copy completed successfully');
}

export async function hasMeterEntry(form_version_id: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('inspection_form_items' as any)
    .select('item_id')
    .eq('form_version_id', form_version_id)
    .eq('item_type', 'Odometer')
    .limit(1);

  if (error) {
    console.error('Error checking for meter entry:', error);
    return false;
  }

  return (data && data.length > 0);
}

export async function archiveInspectionForm(form_version_id: string): Promise<void> {
  console.log('📦 Archiving form:', form_version_id);

  const { error } = await supabase
    .from('inspection_forms' as any)
    .update({ status: 'Archived' })
    .eq('form_version_id', form_version_id);

  if (error) {
    console.error('❌ Error archiving form:', error);
    throw new Error(`Failed to archive form: ${error.message}`);
  }

  console.log('✅ Form archived successfully');
}


export async function publishInspectionForm(form_version_id: string): Promise<void> {
  console.log('📢 Publishing form:', form_version_id);

  const { error } = await supabase
    .from('inspection_forms' as any)
    .update({ status: 'Published' })
    .eq('form_version_id', form_version_id);

  if (error) {
    console.error('❌ Error publishing form:', error);
    throw new Error(`Failed to publish form: ${error.message}`);
  }

  console.log('✅ Form published successfully');
}

export async function archiveOldVersions(form_id: string, current_version_id: string): Promise<void> {
  console.log('📦 Archiving old versions for form:', form_id, 'keeping:', current_version_id);

  const { error } = await supabase
    .from('inspection_forms' as any)
    .update({ status: 'Archived' })
    .eq('form_id', form_id)
    .neq('form_version_id', current_version_id)
    .neq('status', 'Archived'); // Don't update already archived forms

  if (error) {
    console.error('❌ Error archiving old versions:', error);
    throw new Error(`Failed to archive old versions: ${error.message}`);
  }

  console.log('✅ Old versions archived successfully');
}

export async function getFormItemCount(form_version_id: string): Promise<number> {
  console.log('📊 Getting item count for form:', form_version_id);

  const { count, error } = await supabase
    .from('inspection_form_items' as any)
    .select('*', { count: 'exact', head: true })
    .eq('form_version_id', form_version_id);

  if (error) {
    console.error('❌ Error getting item count:', error);
    return 0;
  }

  console.log('📊 Item count for form:', form_version_id, '=', count || 0);
  return count || 0;
}

export function createEmptyItem(form_version_id: string, section_id: string, type: InspectionItemType, position = 1): InspectionFormItem {
  // Map frontend types to database types
  const dbTypeMap: Record<InspectionItemType, string> = {
    'date_time': 'DateTime',
    'dropdown': 'Dropdown',
    'free_text': 'Text',
    'meter_entry': 'Odometer',
    'number': 'Number',
    'pass_fail': 'Pass/Fail',
    'photo': 'Photo',
    'signature': 'Signature',
    'section': 'Text', // Map section to text for now
    'complaints': 'Complaints',
  };

  // Initialize rules based on item type
  const initializeRules = (): InspectionItemRules => {
    const baseRules: InspectionItemRules = {};

    switch (type) {
      case 'pass_fail':
        return {
          ...baseRules,
          require_comment_on_fail: false,
          require_photo_on_fail: false,
          require_comment_on_pass: false,
          enable_NA: false,
          require_photo_pass: false,
          require_photo_fail: false
        };
      case 'number':
        return {
          ...baseRules,
          range: { min: null, max: null },
          on_out_of_range: 'VALIDATION_ERROR'
        };
      case 'meter_entry':
        return {
          ...baseRules,
          validation: { greater_than_previous: true },
          on_out_of_range: 'VALIDATION_ERROR'
        };
      case 'photo':
        return {
          ...baseRules,
          max_photos: 1,
          source: ['camera', 'gallery']
        };
      default:
        return baseRules;
    }
  };

  // Initialize options based on item type
  const initializeOptions = (): InspectionItemOptions => {
    const baseOptions: InspectionItemOptions = {
      required: true,
      short_description: '',
      instructions: ''
    };

    switch (type) {
      case 'date_time':
        return {
          ...baseOptions,
          datetime_type: 'date_only'
        };
      case 'number':
        return {
          ...baseOptions,
          min_value: null,
          max_value: null
        };
      case 'pass_fail':
        return {
          ...baseOptions,
          pass_label: 'Pass',
          fail_label: 'Fail',
          enable_NA: false
        };
      case 'meter_entry':
        return {
          ...baseOptions
        };
      case 'dropdown':
        return {
          ...baseOptions,
          choices: []
        };
      case 'complaints':
        return {
          ...baseOptions,
          max_complaints: 10,
          placeholder_text: 'Enter complaint details...'
        };
      default:
        return baseOptions;
    }
  };

  return {
    item_id: crypto.randomUUID(),
    form_version_id,
    section_id,
    item_name: 'New Item',
    item_type: dbTypeMap[type] as any,
    position,
    options: initializeOptions(),
    rules: initializeRules()
  };
}

export const FIELD_TYPES = [
  {
    value: 'date_time',
    label: 'Date / Time',
    hasOptions: true,
    settings: {
      dateTimeType: 'both', // 'date_only' | 'date_and_time' | 'both'
      requirePhoto: false,
      requireComment: false
    }
  },
  {
    value: 'dropdown',
    label: 'Dropdown',
    hasOptions: true,
    settings: {
      choices: [],
      allowFailOnChoice: false,
      requirePhotoOnPass: false,
      requirePhotoOnFail: false,
      requireCommentOnPass: false,
      requireCommentOnFail: false
    }
  },
  {
    value: 'free_text',
    label: 'Free Text',
    hasOptions: false,
    settings: {
      maxLength: null,
      requirePhoto: false,
      requireComment: false
    }
  },
  {
    value: 'meter_entry',
    label: 'Meter Entry',
    hasOptions: true,
    settings: {
      uniquePerForm: true
    }
  },
  {
    value: 'number',
    label: 'Number',
    hasOptions: true,
    settings: {
      minValue: null,
      maxValue: null,
      requirePhotoOnPass: false,
      requirePhotoOnFail: false,
      requireCommentOnPass: false,
      requireCommentOnFail: false
    }
  },
  {
    value: 'pass_fail',
    label: 'Pass / Fail',
    hasOptions: true,
    settings: {
      passLabel: 'Pass',
      failLabel: 'Fail',
      enableNA: false,
      requirePhotoOnPass: false,
      requirePhotoOnFail: false,
      requireCommentOnPass: false,
      requireCommentOnFail: false
    }
  },
  {
    value: 'photo',
    label: 'Photo',
    hasOptions: false,
    settings: {
      allowMultiple: false,
      requireComment: false
    }
  },
  {
    value: 'complaints',
    label: 'Complaints',
    hasOptions: true,
    settings: {
      maxComplaints: 10,
      placeholderText: 'Enter complaint details...',
      requireComment: false
    }
  },
  {
    value: 'signature',
    label: 'Signature',
    hasOptions: false,
    settings: {
      requireComment: false
    }
  },
  {
    value: 'section',
    label: 'Section (Group Header)',
    hasOptions: false,
    settings: {}
  },
] as const;

// =================================================================
// WORKFLOW API FUNCTIONS
// =================================================================

export async function loadWorkflows(form_version_id: string): Promise<InspectionWorkflow[]> {
  console.log('🚀 loadWorkflows called with:', { form_version_id });

  const { data, error } = await supabase
    .from('inspection_workflows' as any)
    .select('*')
    .eq('form_version_id', form_version_id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('❌ Error loading workflows:', error);
    throw new Error(`Failed to load workflows: ${error.message}`);
  }

  console.log('✅ Successfully loaded workflows:', data);
  return (data as unknown as InspectionWorkflow[]) || [];
}

export async function loadWorkflowActions(workflow_id: string): Promise<InspectionWorkflowAction[]> {
  console.log('🚀 loadWorkflowActions called with:', { workflow_id });

  const { data, error } = await supabase
    .from('inspection_workflow_actions' as any)
    .select('*')
    .eq('workflow_id', workflow_id)
    .order('action_order', { ascending: true });

  if (error) {
    console.error('❌ Error loading workflow actions:', error);
    throw new Error(`Failed to load workflow actions: ${error.message}`);
  }

  console.log('✅ Successfully loaded workflow actions:', data);
  return (data as unknown as InspectionWorkflowAction[]) || [];
}

export async function saveWorkflow(workflow: Omit<InspectionWorkflow, 'workflow_id' | 'created_at'> & { created_by?: string }): Promise<InspectionWorkflow> {
  console.log('🚀 saveWorkflow called with:', workflow);

  const { data, error } = await supabase
    .from('inspection_workflows' as any)
    .insert([{
      ...workflow,
      workflow_id: crypto.randomUUID(),
      created_at: new Date().toISOString()
    }])
    .select()
    .single();

  if (error) {
    console.error('❌ Error saving workflow:', error);
    throw new Error(`Failed to save workflow: ${error.message}`);
  }

  console.log('✅ Successfully saved workflow:', data);
  return data as unknown as InspectionWorkflow;
}

export async function saveWorkflowAction(action: Omit<InspectionWorkflowAction, 'action_id'>): Promise<InspectionWorkflowAction> {
  console.log('🚀 saveWorkflowAction called with:', action);

  const { data, error } = await supabase
    .from('inspection_workflow_actions' as any)
    .insert([{
      ...action,
      action_id: crypto.randomUUID()
    }])
    .select()
    .single();

  if (error) {
    console.error('❌ Error saving workflow action:', error);
    throw new Error(`Failed to save workflow action: ${error.message}`);
  }

  console.log('✅ Successfully saved workflow action:', data);
  return data as unknown as InspectionWorkflowAction;
}

export async function updateWorkflow(workflow_id: string, updates: Partial<InspectionWorkflow>): Promise<InspectionWorkflow> {
  console.log('🚀 updateWorkflow called with:', { workflow_id, updates });

  const { data, error } = await supabase
    .from('inspection_workflows' as any)
    .update(updates)
    .eq('workflow_id', workflow_id)
    .select()
    .single();

  if (error) {
    console.error('❌ Error updating workflow:', error);
    throw new Error(`Failed to update workflow: ${error.message}`);
  }

  console.log('✅ Successfully updated workflow:', data);
  return data as unknown as InspectionWorkflow;
}

export async function updateWorkflowAction(action_id: string, updates: Partial<InspectionWorkflowAction>): Promise<InspectionWorkflowAction> {
  console.log('🚀 updateWorkflowAction called with:', { action_id, updates });

  const { data, error } = await supabase
    .from('inspection_workflow_actions' as any)
    .update(updates)
    .eq('action_id', action_id)
    .select()
    .single();

  if (error) {
    console.error('❌ Error updating workflow action:', error);
    throw new Error(`Failed to update workflow action: ${error.message}`);
  }

  console.log('✅ Successfully updated workflow action:', data);
  return data as unknown as InspectionWorkflowAction;
}

export async function deleteWorkflowAction(action_id: string): Promise<void> {
  console.log('🚀 deleteWorkflowAction called with:', { action_id });

  const { error } = await supabase
    .from('inspection_workflow_actions' as any)
    .delete()
    .eq('action_id', action_id);

  if (error) {
    console.error('❌ Error deleting workflow action:', error);
    throw new Error(`Failed to delete workflow action: ${error.message}`);
  }

  console.log('✅ Successfully deleted workflow action:', action_id);
}

// Fetch ops team emails for email action configuration
export async function getOpsTeamEmails(): Promise<Array<{ id: string, name: string, email: string, role: string }>> {
  console.log('🚀 getOpsTeamEmails called');

  const { data, error } = await supabase
    .from('ops_team' as any)
    .select('id, name, email, role')
    .order('name');

  if (error) {
    console.error('❌ Error fetching ops team emails:', error);
    throw new Error(`Failed to fetch ops team emails: ${error.message}`);
  }

  console.log('✅ Successfully fetched ops team emails:', data);
  return (data as unknown as Array<{ id: string, name: string, email: string, role: string }>) || [];
}

export async function deleteWorkflow(workflow_id: string): Promise<void> {
  console.log('🚀 deleteWorkflow called with:', { workflow_id });

  const { error } = await supabase
    .from('inspection_workflows' as any)
    .delete()
    .eq('workflow_id', workflow_id);

  if (error) {
    console.error('❌ Error deleting workflow:', error);
    throw new Error(`Failed to delete workflow: ${error.message}`);
  }

  console.log('✅ Successfully deleted workflow');
}

// =================================================================
// SCHEDULES API FUNCTIONS
// =================================================================

export async function loadPublishedInspectionForms(): Promise<InspectionForm[]> {
  console.log('🚀 loadPublishedInspectionForms called');

  const { data, error } = await supabase
    .from('inspection_forms' as any)
    .select('*')
    .eq('status', 'Published')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('❌ Error loading published inspection forms:', error);
    throw new Error(`Failed to load published forms: ${error.message}`);
  }

  console.log('✅ Successfully loaded published inspection forms:', data);
  return (data as unknown as InspectionForm[]) || [];
}

export async function loadCompletedInspections(dateString?: string): Promise<any[]> {
  console.log('🚀 loadCompletedInspections called with date:', dateString);

  let query = supabase
    .from('inspection_submissions' as any)
    .select(`
        *,
        inspection_forms!inner(name, version, description),
        trips(
          service_id,
          departure_datetime,
          trip_status
        )
      `)
    .eq('status', 'Completed')
    .order('completed_at', { ascending: false });

  if (dateString) {
    // If specific date requested, fetch all for that day (ignoring limit)
    query = query
      .gte('completed_at', `${dateString} 00:00:00`)
      .lte('completed_at', `${dateString} 23:59:59`);
  } else {
    // Default: Limit to 100 most recent
    query = query.limit(100);
  }

  const { data, error } = await query;

  if (error) {
    console.error('❌ Error loading completed inspections:', error);
    throw new Error(`Failed to load completed inspections: ${error.message}`);
  }

  console.log('✅ Successfully loaded completed inspections:', data);

  // Transform the data to ensure trip_id is properly extracted from trip_id field
  // and handle cases where trips relationship might be null
  const transformedData = (data || []).map((inspection: any) => {
    // If trip_id exists but trips relationship is null, try to extract service_id from trip_id
    if (inspection.trip_id && !inspection.trips) {
      const serviceIdFromTripId = inspection.trip_id.split('_')[0];
      return {
        ...inspection,
        trips: {
          service_id: serviceIdFromTripId,
          departure_datetime: null,
          trip_status: null
        }
      };
    }
    return inspection;
  });

  return transformedData;
}

export async function getFormWorkflowCount(form_version_id: string): Promise<number> {
  console.log('🚀 getFormWorkflowCount called with:', { form_version_id });

  const { count, error } = await supabase
    .from('inspection_workflows' as any)
    .select('*', { count: 'exact', head: true })
    .eq('form_version_id', form_version_id);

  if (error) {
    console.error('❌ Error getting workflow count:', error);
    throw new Error(`Failed to get workflow count: ${error.message}`);
  }

  console.log('✅ Successfully got workflow count:', count);
  return count || 0;
}

export async function getFormSubmissionCount(form_version_id: string): Promise<number> {
  console.log('🚀 getFormSubmissionCount called with:', { form_version_id });

  const { count, error } = await supabase
    .from('inspection_submissions' as any)
    .select('*', { count: 'exact', head: true })
    .eq('form_version_id', form_version_id);

  if (error) {
    console.error('❌ Error getting submission count:', error);
    throw new Error(`Failed to get submission count: ${error.message}`);
  }

  console.log('✅ Successfully got submission count:', count);
  return count || 0;
}

/**
 * Validate inspection item result against rules
 * This function can be used to validate individual items or entire forms
 */
export function validateItemResult(
  itemId: string,
  resultValue: any,
  itemType: string,
  rules?: any
): 'Pass' | 'Fail' | 'N/A' {
  // If no rules defined, default to Pass
  if (!rules) {
    return 'Pass';
  }

  // Handle different item types
  switch (itemType) {
    case 'Number':
      return validateNumberField(resultValue, rules);

    case 'Pass/Fail':
      return validatePassFailField(resultValue, rules);

    case 'Dropdown':
      return validateDropdownField(resultValue, rules);

    case 'Free Text':
      return validateTextField(resultValue, rules);

    case 'Meter Entry':
      return validateMeterField(resultValue, rules);

    case 'DateTime':
      return validateDateTimeField(resultValue, rules);

    case 'Photo':
      return validatePhotoField(resultValue, rules);

    case 'Signature':
      return validateSignatureField(resultValue, rules);

    default:
      return 'Pass';
  }
}

/**
 * Validate Number field
 */
function validateNumberField(value: any, rules: any): 'Pass' | 'Fail' | 'N/A' {
  const numericValue = parseFloat(value);

  if (isNaN(numericValue)) {
    return 'Fail';
  }

  // Check range validation - support both old format (min_value/max_value) and new format (range.min/range.max)
  const minValue = rules.range?.min !== undefined ? rules.range.min : rules.min_value;
  const maxValue = rules.range?.max !== undefined ? rules.range.max : rules.max_value;

  if (minValue !== undefined && minValue !== null && numericValue < minValue) {
    return 'Fail';
  }

  if (maxValue !== undefined && maxValue !== null && numericValue > maxValue) {
    return 'Fail';
  }

  // Check exact value validation
  if (rules.exact_value !== undefined && numericValue !== rules.exact_value) {
    return 'Fail';
  }

  return 'Pass';
}

/**
 * Validate Pass/Fail field
 */
function validatePassFailField(value: any, rules: any): 'Pass' | 'Fail' | 'N/A' {
  if (typeof value === 'string') {
    return value.toLowerCase() === 'pass' ? 'Pass' : 'Fail';
  }
  return 'Fail';
}

/**
 * Validate Dropdown field
 */
function validateDropdownField(value: any, rules: any): 'Pass' | 'Fail' | 'N/A' {
  // Check if the chosen value should fail
  if (rules.fail_if_chosen && Array.isArray(rules.fail_if_chosen)) {
    return rules.fail_if_chosen.includes(value) ? 'Fail' : 'Pass';
  }

  // Check allowed values
  if (rules.allowed_values && Array.isArray(rules.allowed_values)) {
    return rules.allowed_values.includes(value) ? 'Pass' : 'Fail';
  }

  return 'Pass';
}

/**
 * Validate Free Text field
 */
function validateTextField(value: any, rules: any): 'Pass' | 'Fail' | 'N/A' {
  const stringValue = String(value || '');

  // Check minimum length
  if (rules.min_length !== undefined && stringValue.length < rules.min_length) {
    return 'Fail';
  }

  // Check maximum length
  if (rules.max_length !== undefined && stringValue.length > rules.max_length) {
    return 'Fail';
  }

  // Check required pattern
  if (rules.pattern && !new RegExp(rules.pattern).test(stringValue)) {
    return 'Fail';
  }

  return 'Pass';
}

/**
 * Validate Meter Entry field
 */
function validateMeterField(value: any, rules: any): 'Pass' | 'Fail' | 'N/A' {
  const numericValue = parseFloat(value);

  if (isNaN(numericValue) || numericValue < 0) {
    return 'Fail';
  }

  // Check if reading is reasonable (not more than 999999)
  if (numericValue > 999999) {
    return 'Fail';
  }

  // Check custom range if specified
  if (rules.min_value !== undefined && numericValue < rules.min_value) {
    return 'Fail';
  }

  if (rules.max_value !== undefined && numericValue > rules.max_value) {
    return 'Fail';
  }

  return 'Pass';
}

/**
 * Validate Date/Time field
 */
function validateDateTimeField(value: any, rules: any): 'Pass' | 'Fail' | 'N/A' {
  if (!value) {
    return rules.required ? 'Fail' : 'Pass';
  }

  const date = new Date(value);
  if (isNaN(date.getTime())) {
    return 'Fail';
  }

  // Check date range if specified
  if (rules.min_date) {
    const minDate = new Date(rules.min_date);
    if (date < minDate) {
      return 'Fail';
    }
  }

  if (rules.max_date) {
    const maxDate = new Date(rules.max_date);
    if (date > maxDate) {
      return 'Fail';
    }
  }

  return 'Pass';
}

/**
 * Validate Photo field
 */
function validatePhotoField(value: any, rules: any): 'Pass' | 'Fail' | 'N/A' {
  if (rules.required && (!value || value.length === 0)) {
    return 'Fail';
  }

  if (value && Array.isArray(value)) {
    // Check minimum number of photos
    if (rules.min_photos && value.length < rules.min_photos) {
      return 'Fail';
    }

    // Check maximum number of photos
    if (rules.max_photos && value.length > rules.max_photos) {
      return 'Fail';
    }
  }

  return 'Pass';
}

/**
 * Validate Signature field
 */
function validateSignatureField(value: any, rules: any): 'Pass' | 'Fail' | 'N/A' {
  if (rules.required && (!value || value.trim() === '')) {
    return 'Fail';
  }
  return 'Pass';
}

/**
 * Validate entire inspection form results
 * Returns validation results for all items
 */
export async function validateInspectionForm(
  formVersionId: string,
  itemResults: Array<{
    item_id: string;
    result_value: any;
    notes?: string;
  }>
): Promise<Array<{
  item_id: string;
  result_value: any;
  result_status: 'Pass' | 'Fail' | 'N/A';
  notes?: string;
  validation_errors?: string[];
}>> {
  // Load form items to get their types and rules
  const formItems = await loadItems(formVersionId);
  const itemsMap = new Map(formItems.map(item => [item.item_id, item]));

  return itemResults.map(result => {
    const formItem = itemsMap.get(result.item_id);
    const itemType = formItem?.item_type || 'Free Text';
    const rules = formItem?.rules;

    // Validate the result
    const validatedStatus = validateItemResult(
      result.item_id,
      result.result_value,
      itemType,
      rules
    );

    return {
      item_id: result.item_id,
      result_value: result.result_value,
      result_status: validatedStatus,
      notes: result.notes
    };
  });
}

export async function submitInspectionForm(submission: {
  vehicle_number: string;
  trip_id?: string;
  form_version_id: string;
  submitted_by: string;
  submitted_at: string;
  notes?: string;
  status?: 'Completed' | 'Skipped';
  item_results: Array<{
    item_id: string;
    result_value: any;
    result_status?: string;
    notes?: string;
    photo_url?: string;
  }>;
}): Promise<{ submission_id: string }> {

  try {
    // Load form items to get their types and rules for validation
    const formItems = await loadItems(submission.form_version_id);
    const itemsMap = new Map(formItems.map(item => [item.item_id, item]));

    // 🔍 DEBUG: Check for failed items before submission
    const failedItems = submission.item_results.filter(result => {
      const formItem = itemsMap.get(result.item_id);
      const itemType = formItem?.item_type || 'Free Text';
      const rules = formItem?.rules;

      // Validate the result and determine status
      const validatedStatus = validateItemResult(
        result.item_id,
        result.result_value,
        itemType,
        rules
      );

      return validatedStatus === 'Fail';
    });

    if (failedItems.length > 0) {
      console.log('🔍 ISSUE CREATION DEBUG: Found failed items that should trigger issue creation:', failedItems);
      console.log('🔍 ISSUE CREATION DEBUG: Failed item IDs:', failedItems.map(item => item.item_id));
      console.log('🔍 ISSUE CREATION DEBUG: This should trigger workflow execution for issue creation');
    } else {
      console.log('🔍 ISSUE CREATION DEBUG: No failed items found - no issues should be created');
    }

    // Prepare item results with validation
    const itemResults = submission.item_results.map(result => {
      let resultValue;

      // Handle different types of result_value
      if (result.result_value === null || result.result_value === undefined) {
        resultValue = null;
      } else if (typeof result.result_value === 'string') {
        // If it's already a string, check if it looks like JSON
        if (result.result_value.trim().startsWith('[') || result.result_value.trim().startsWith('{')) {
          // It looks like JSON, keep it as is
          resultValue = result.result_value;
        } else {
          // It's a simple string like "fail", "pass", "N/A" - keep it as plain string
          resultValue = result.result_value;
        }
      } else {
        // For objects, arrays, etc., stringify them
        resultValue = JSON.stringify(result.result_value);
      }

      // Get the form item to access its type and rules
      const formItem = itemsMap.get(result.item_id);
      const itemType = formItem?.item_type || 'Free Text';
      const rules = formItem?.rules;

      // Validate the result and determine status
      const validatedStatus = validateItemResult(
        result.item_id,
        result.result_value,
        itemType,
        rules
      );

      return {
        item_id: result.item_id,
        result_value: resultValue,
        result_status: result.result_status, // Include the status determined by frontend
        notes: result.notes || null,
        photo_url: result.photo_url || null
      };
    });

    console.log('📋 Prepared item results:', JSON.stringify(itemResults, null, 2));

    // Call the RPC function to process the entire submission
    const { data, error } = await supabase.rpc('save_submissions' as any, {
      p_vehicle_number: submission.vehicle_number,
      p_trip_id: submission.trip_id || null,
      p_form_version_id: submission.form_version_id,
      p_submitted_by: submission.submitted_by,
      p_submitted_at: submission.submitted_at,
      p_item_results: itemResults
    });

    if (error) {
      throw new Error(`Failed to process inspection submission: ${error.message}`);
    }

    if (!data) {
      throw new Error('Inspection submission processing failed');
    }

    const result = data as any;

    // 🔍 DEBUG: Check workflow results for issue creation
    if (result.workflow_result) {
      console.log('🔍 ISSUE CREATION DEBUG: Workflow execution result:', result.workflow_result);

      if (result.workflow_result.workflow_results && Array.isArray(result.workflow_result.workflow_results)) {
        const issueCreationActions = result.workflow_result.workflow_results.filter((workflow: any) =>
          workflow.result && workflow.result.action_type === 'InspectionCreateIssueAction'
        );

        if (issueCreationActions.length > 0) {
          console.log('🔍 ISSUE CREATION DEBUG: Issue creation actions executed:', issueCreationActions);
          issueCreationActions.forEach((action: any, index: number) => {
            console.log(`🔍 ISSUE CREATION DEBUG: Action ${index + 1}:`, {
              success: action.result.success,
              issues_created: action.result.issues_created,
              message: action.result.message,
              error: action.result.error,
              full_result: action.result
            });

            // Log the complete action result for debugging
            console.log(`🔍 ISSUE CREATION DEBUG: Complete action result for action ${index + 1}:`, JSON.stringify(action.result, null, 2));
          });
        } else {
          console.log('🔍 ISSUE CREATION DEBUG: No issue creation actions were executed');
        }
      } else {
        console.log('🔍 ISSUE CREATION DEBUG: No workflow results found');
      }
    } else {
      console.log('🔍 ISSUE CREATION DEBUG: No workflow result in response');
    }

    // If status is Skipped, update the submission status after RPC call
    if (submission.status === 'Skipped') {
      try {
        const { error: updateError } = await supabase
          .from('inspection_submissions' as any)
          .update({ status: 'Skipped' })
          .eq('submission_id', result.submission_id);

        if (updateError) {
          console.error('Failed to update submission status to Skipped:', updateError);
          // Don't throw error, just log it since the main submission succeeded
        } else {
          console.log('✅ Successfully updated submission status to Skipped');
        }
      } catch (updateErr) {
        console.error('Exception updating submission status:', updateErr);
      }
    }

    // 🔍 DEBUG: Check database debug logs for any errors
    try {
      console.log('🔍 DEBUG LOGS: Checking database debug logs for submission:', result.submission_id);
      const { data: debugLogs, error: debugError } = await supabase
        .from('debug_logs' as any)
        .select('*')
        .or(`message.ilike.%${result.submission_id}%,message.ilike.%execute_create_issue_action%,message.ilike.%execute_workflow_actions%`)
        .order('created_at', { ascending: false })
        .limit(10);

      if (debugError) {
        console.error('🔍 DEBUG LOGS: Failed to fetch debug logs:', debugError);
      } else {
        console.log('🔍 DEBUG LOGS: Found debug logs:', debugLogs?.length || 0);
        if (debugLogs && debugLogs.length > 0) {
          console.log('🔍 DEBUG LOGS: Recent debug messages:');
          debugLogs.forEach((log: any, index) => {
            console.log(`🔍 DEBUG LOGS: ${index + 1}. [${log.created_at}] ${log.message}`);
          });
        }
      }
    } catch (debugErr) {
      console.error('🔍 DEBUG LOGS: Exception checking debug logs:', debugErr);
    }

    // 🔍 DEBUG: Check if issue categories and priorities exist (common failure point)
    try {
      console.log('🔍 ISSUE SETUP DEBUG: Checking issue categories and priorities...');
      const { data: categories, error: catError } = await supabase
        .from('issue_categories' as any)
        .select('id, name')
        .limit(5);

      const { data: priorities, error: priError } = await supabase
        .from('issue_priorities' as any)
        .select('id, name')
        .limit(5);

      if (catError) {
        console.error('🔍 ISSUE SETUP DEBUG: Failed to fetch issue categories:', catError);
      } else {
        console.log('🔍 ISSUE SETUP DEBUG: Available issue categories:', categories?.length || 0, categories);
      }

      if (priError) {
        console.error('🔍 ISSUE SETUP DEBUG: Failed to fetch issue priorities:', priError);
      } else {
        console.log('🔍 ISSUE SETUP DEBUG: Available issue priorities:', priorities?.length || 0, priorities);
      }

      if ((!categories || categories.length === 0) || (!priorities || priorities.length === 0)) {
        console.error('🔍 ISSUE SETUP DEBUG: ❌ MISSING SETUP - No categories or priorities found! This will cause issue creation to fail.');
      } else {
        console.log('🔍 ISSUE SETUP DEBUG: ✅ Issue categories and priorities are available');
      }
    } catch (setupErr) {
      console.error('🔍 ISSUE SETUP DEBUG: Exception checking issue setup:', setupErr);
    }

    // 🔧 FIX: Handle duplicate issue number constraint violation
    if (result.workflow_result && result.workflow_result.workflow_results) {
      const failedActions = result.workflow_result.workflow_results.filter((workflow: any) =>
        workflow.result &&
        workflow.result.action_type === 'InspectionCreateIssueAction' &&
        !workflow.result.success &&
        workflow.result.error &&
        workflow.result.error.includes('duplicate key value violates unique constraint "issues_issue_number_key"')
      );

      if (failedActions.length > 0) {
        console.log('🔧 ISSUE NUMBER FIX: Detected duplicate issue number error, attempting manual issue creation...');

        try {
          // Get the submission details to manually create issues
          const { data: submissionData, error: subError } = await supabase
            .from('inspection_submissions' as any)
            .select(`
                *,
                inspection_item_results(
                  item_id,
                  result_status,
                  result_value,
                  notes
                )
              `)
            .eq('submission_id', result.submission_id)
            .single();

          if (subError || !submissionData) {
            console.error('🔧 ISSUE NUMBER FIX: Failed to fetch submission data:', subError);
          } else {
            const failedItems = (submissionData as any)?.inspection_item_results?.filter((item: any) =>
              item.result_status === 'Fail'
            ) || [];

            console.log('🔧 ISSUE NUMBER FIX: Found failed items for manual issue creation:', failedItems.length);

            // Get default category and priority
            const { data: defaultCategory } = await supabase
              .from('issue_categories' as any)
              .select('id')
              .limit(1)
              .single();

            const { data: defaultPriority } = await supabase
              .from('issue_priorities' as any)
              .select('id')
              .limit(1)
              .single();

            if (defaultCategory && defaultPriority && failedItems.length > 0) {
              // Create issues manually with proper issue number handling
              for (const item of failedItems) {
                try {
                  // Get item name
                  const { data: itemData } = await supabase
                    .from('inspection_form_items' as any)
                    .select('item_name')
                    .eq('item_id', item.item_id)
                    .single();

                  const issueTitle = `Inspection Item Failed: ${(itemData as any)?.item_name || item.item_id}`;
                  const issueDescription = `Issue created from inspection workflow for failed item\n\nFailed Item Details:\nItem ID: ${item.item_id}\nItem Name: ${(itemData as any)?.item_name || 'Unknown'}\nStatus: ${item.result_status}\nValue: ${JSON.stringify(item.result_value)}\n${item.notes ? `Notes: ${item.notes}` : ''}`;

                  // Insert issue without specifying issue_number (let database auto-generate)
                  const { data: newIssue, error: issueError } = await supabase
                    .from('issues' as any)
                    .insert({
                      vehicle_number: (submissionData as any)?.vehicle_number,
                      category_id: (defaultCategory as any)?.id,
                      summary: issueTitle,
                      status: 'Open',
                      priority_id: (defaultPriority as any)?.id,
                      source: 'Inspection',
                      source_submission_id: result.submission_id,
                      source_item_id: item.item_id,
                      reported_by_staff_id: (submissionData as any)?.completed_by,
                      reported_by_staff_type: 'OpsTeam',
                      reported_at: new Date().toISOString()
                    })
                    .select()
                    .single();

                  if (issueError) {
                    console.error('🔧 ISSUE NUMBER FIX: Failed to create issue for item:', item.item_id, issueError);
                  } else {
                    console.log('🔧 ISSUE NUMBER FIX: ✅ Successfully created issue:', (newIssue as any)?.issue_number, 'for item:', item.item_id);
                  }
                } catch (itemErr) {
                  console.error('🔧 ISSUE NUMBER FIX: Exception creating issue for item:', item.item_id, itemErr);
                }
              }
            } else {
              console.error('🔧 ISSUE NUMBER FIX: Missing default category or priority, cannot create issues manually');
            }
          }
        } catch (fixErr) {
          console.error('🔧 ISSUE NUMBER FIX: Exception during manual issue creation:', fixErr);
        }
      }
    }

    return {
      submission_id: result.submission_id
    };

  } catch (error) {
    throw error;
  }
}
