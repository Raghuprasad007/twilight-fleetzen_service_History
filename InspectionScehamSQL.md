
--------------------------------------------------------------------------------

-- =================================================================
-- This script creates all necessary database objects for a professional-grade Inspections Module.
-- Architecture: Decoupled, Versioned, and Workflow-Driven.
-- =================================================================

-- Step 1: Define all the necessary ENUM types for the module.
-------------------------------------------------------------------
CREATE TYPE inspection_form_status_enum AS ENUM ('Draft', 'Published', 'Archived');
CREATE TYPE inspection_form_item_type_enum AS ENUM ('Pass/Fail', 'Text', 'Number', 'Dropdown', 'DateTime', 'Signature', 'Odometer', 'Percentage', 'Fraction', 'Photo');
CREATE TYPE inspection_workflow_trigger_type_enum AS ENUM ('InspectionAnyItemFailedTrigger', 'InspectionFormSubmittedTrigger', 'InspectionAnyItemPassedTrigger');
CREATE TYPE inspection_workflow_action_type_enum AS ENUM ('InspectionChangeVehicleStatusAction', 'InspectionCreateIssueAction', 'InspectionSendEmailAction');
CREATE TYPE inspection_submission_status_enum AS ENUM ('Scheduled', 'In-Progress', 'Completed', 'Cancelled');
CREATE TYPE inspection_item_result_status_enum AS ENUM ('Pass', 'Fail', 'N/A');

-- =================================================================
-- Part A: The Form Engine (The "What")
-- This group of tables defines the structure and rules of your inspection forms.
-- =================================================================

-- Table 1: The Master Inspection Form Templates
CREATE TABLE public.inspection_forms (
    form_version_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), -- The unique ID for this specific VERSION. // Change:its value should be TEXT and it should be form_id and version merged together
    form_id TEXT NOT NULL, -- A human-readable and system-wide unique ID for the form group.
    name TEXT NOT NULL, 
    version INT NOT NULL,
    status inspection_form_status_enum NOT NULL DEFAULT 'Draft',
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by TEXT REFERENCES public.ops_team(id),
    UNIQUE (form_id, version) -- A form group can only have one version number 2, 3, etc.
);
COMMENT ON TABLE public.inspection_forms IS 'Stores versioned templates for each inspection form (e.g., "Daily Pre-Trip DVIR v1", "v2", etc.).';

// change : think about this
-- Table 2: The Sections within a Form
CREATE TABLE public.inspection_form_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_version_id UUID NOT NULL REFERENCES public.inspection_forms(form_version_id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    position INT NOT NULL
);
COMMENT ON TABLE public.inspection_form_sections IS 'Stores the ordered sections for each form version (e.g., "Exterior", "Engine Compartment").';

-- Table 3: The Individual Fields or "Building Blocks" for Each Form
CREATE TABLE public.inspection_form_items (
    item_id TEXT PRIMARY KEY, -- A readable, unique ID like 'daily-pre-trip-dvir-v1-check-tyres'
    form_version_id UUID NOT NULL REFERENCES public.inspection_forms(form_version_id) ON DELETE CASCADE,
    section_id UUID NOT NULL REFERENCES public.inspection_form_sections(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    item_type inspection_form_item_type_enum NOT NULL,
    position INT NOT NULL,
    options JSONB, -- For 'Dropdown' type, stores the list of options.
    rules JSONB    -- For conditional logic.
);
COMMENT ON TABLE public.inspection_form_items IS 'Stores the individual fields/questions for each form version, grouped by section.';
COMMENT ON COLUMN public.inspection_form_items.rules IS 'Stores validation rules, e.g., {"require_photo_on_fail": true, "on_out_of_range": "FAIL"}.';

-- =================================================================
-- Part B: The Workflow Engine (The "If-Then" Logic)
-- =================================================================

-- Table 4: The "IF" part of a rule (The Trigger)
CREATE TABLE public.inspection_workflows (
    workflow_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_version_id UUID NOT NULL REFERENCES public.inspection_forms(form_version_id) ON DELETE CASCADE,
    trigger_type inspection_workflow_trigger_type_enum NOT NULL, 
    trigger_config JSONB,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by TEXT REFERENCES public.ops_team(id)
);
COMMENT ON TABLE public.inspection_workflows IS 'Stores the "IF" part of a workflow rule (the trigger).';

-- Table 5: The "THEN" part of a rule (The Actions)
CREATE TABLE public.inspection_workflow_actions (
    action_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id UUID NOT NULL REFERENCES public.inspection_workflows(workflow_id) ON DELETE CASCADE,
    action_type inspection_workflow_action_type_enum NOT NULL,
    action_config JSONB,
    action_order INT NOT NULL DEFAULT 1
);
COMMENT ON TABLE public.inspection_workflow_actions IS 'Stores the "THEN" part of a workflow rule (the actions). A single workflow can have multiple actions.';

-- =================================================================
-- Part C: The Submission Engine (The "Results")
-- =================================================================

-- Table 6: The Master Record for a Submitted Inspection
CREATE TABLE public.inspection_submissions (
    submission_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_number TEXT NOT NULL REFERENCES public.vehicles(vehicle_number),
    trip_id TEXT REFERENCES public.trips(trip_id),
    form_version_id UUID NOT NULL REFERENCES public.inspection_forms(form_version_id),
    status inspection_submission_status_enum NOT NULL,
    completed_by TEXT REFERENCES public.ops_team(id),
    completed_at TIMESTAMPTZ,
    meter_reading INT
);
COMMENT ON TABLE public.inspection_submissions IS 'The master record for a single, completed inspection event.';

-- Table 7: The Answer for Every Single Item on a Submitted Checklist
CREATE TABLE public.inspection_item_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES public.inspection_submissions(submission_id) ON DELETE CASCADE,
    item_id TEXT NOT NULL REFERENCES public.inspection_form_items(item_id),
    result_status inspection_item_result_status_enum NOT NULL,
    result_value JSONB,
    notes TEXT,
    photo_urls TEXT[] -- An array of URLs to handle multiple photos.
);
COMMENT ON TABLE public.inspection_item_results IS 'Stores the result for every single checklist item on a submitted inspection.';