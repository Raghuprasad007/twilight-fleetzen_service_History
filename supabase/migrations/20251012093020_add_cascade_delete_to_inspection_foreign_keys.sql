-- Migration: Add CASCADE delete to inspection form foreign key constraints
-- This allows deleting inspection forms and automatically cascading to related records

-- First, drop the existing foreign key constraints
ALTER TABLE public.inspection_form_sections 
DROP CONSTRAINT IF EXISTS inspection_form_sections_form_version_id_fkey;

ALTER TABLE public.inspection_form_items 
DROP CONSTRAINT IF EXISTS inspection_form_items_form_version_id_fkey;

ALTER TABLE public.inspection_form_items 
DROP CONSTRAINT IF EXISTS inspection_form_items_section_id_fkey;

ALTER TABLE public.inspection_submissions 
DROP CONSTRAINT IF EXISTS inspection_submissions_form_version_id_fkey;

ALTER TABLE public.inspection_workflows 
DROP CONSTRAINT IF EXISTS inspection_workflows_form_version_id_fkey;

-- Now add them back with CASCADE delete
ALTER TABLE public.inspection_form_sections 
ADD CONSTRAINT inspection_form_sections_form_version_id_fkey 
FOREIGN KEY (form_version_id) REFERENCES public.inspection_forms(form_version_id) ON DELETE CASCADE;

ALTER TABLE public.inspection_form_items 
ADD CONSTRAINT inspection_form_items_form_version_id_fkey 
FOREIGN KEY (form_version_id) REFERENCES public.inspection_forms(form_version_id) ON DELETE CASCADE;

ALTER TABLE public.inspection_form_items 
ADD CONSTRAINT inspection_form_items_section_id_fkey 
FOREIGN KEY (section_id) REFERENCES public.inspection_form_sections(id) ON DELETE CASCADE;

ALTER TABLE public.inspection_submissions 
ADD CONSTRAINT inspection_submissions_form_version_id_fkey 
FOREIGN KEY (form_version_id) REFERENCES public.inspection_forms(form_version_id) ON DELETE CASCADE;

ALTER TABLE public.inspection_workflows 
ADD CONSTRAINT inspection_workflows_form_version_id_fkey 
FOREIGN KEY (form_version_id) REFERENCES public.inspection_forms(form_version_id) ON DELETE CASCADE;
