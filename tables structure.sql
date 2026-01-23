-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.debug_logs (
  id integer NOT NULL DEFAULT nextval('debug_logs_id_seq'::regclass),
  message text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT debug_logs_pkey PRIMARY KEY (id)
);
CREATE TABLE public.document_types (
  name USER-DEFINED NOT NULL,
  description text NOT NULL,
  is_renewable boolean NOT NULL DEFAULT true,
  CONSTRAINT document_types_pkey PRIMARY KEY (name)
);
CREATE TABLE public.dpay_breakdown_rules (
  reason USER-DEFINED NOT NULL,
  default_payment_decision USER-DEFINED NOT NULL,
  ui_helper_text text,
  CONSTRAINT dpay_breakdown_rules_pkey PRIMARY KEY (reason)
);
CREATE TABLE public.dpay_cancellation_rules (
  reason USER-DEFINED NOT NULL,
  ui_helper_text text,
  default_payment_decision USER-DEFINED NOT NULL DEFAULT 'NO_PAYMENT'::dpay_payment_decision_enum,
  CONSTRAINT dpay_cancellation_rules_pkey PRIMARY KEY (reason)
);
CREATE TABLE public.dpay_route_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  service_id text NOT NULL,
  effective_from_date date NOT NULL,
  batta_amount numeric NOT NULL,
  salary_component numeric NOT NULL,
  total_payment numeric NOT NULL,
  halt_batta_amount numeric NOT NULL DEFAULT 400,
  status USER-DEFINED NOT NULL DEFAULT 'Active'::dpay_rule_status_enum,
  helper_batta_amount numeric DEFAULT 650,
  helper_salary_component numeric DEFAULT 0,
  helper_total_payment numeric DEFAULT 650,
  helper_halt_batta_amount numeric DEFAULT 300,
  CONSTRAINT dpay_route_rules_pkey PRIMARY KEY (id),
  CONSTRAINT dpay_route_rules_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(service_id)
);
CREATE TABLE public.dpay_settlement_details (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  settlement_id uuid NOT NULL,
  staff_id text NOT NULL,
  net_amount_paid numeric NOT NULL,
  pair_key text,
  advance_deducted numeric DEFAULT 0,
  penalty_deducted numeric DEFAULT 0,
  staff_type USER-DEFINED NOT NULL,
  CONSTRAINT dpay_settlement_details_pkey PRIMARY KEY (id),
  CONSTRAINT dpay_settlement_details_settlement_id_fkey FOREIGN KEY (settlement_id) REFERENCES public.dpay_settlements(settlement_id)
);
CREATE TABLE public.dpay_settlements (
  settlement_id uuid NOT NULL DEFAULT gen_random_uuid(),
  settlement_date timestamp with time zone NOT NULL DEFAULT now(),
  settlement_type USER-DEFINED NOT NULL,
  total_amount numeric NOT NULL,
  status USER-DEFINED NOT NULL DEFAULT 'Generated'::dpay_settlement_status_enum,
  processed_by_admin_id text,
  remarks text,
  staff_type USER-DEFINED NOT NULL,
  CONSTRAINT dpay_settlements_pkey PRIMARY KEY (settlement_id),
  CONSTRAINT dpay_settlements_processed_by_admin_id_fkey FOREIGN KEY (processed_by_admin_id) REFERENCES public.ops_team(id)
);
CREATE TABLE public.dpay_staff_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  staff_id text NOT NULL,
  extra_amount numeric NOT NULL,
  description text NOT NULL,
  start_date date NOT NULL,
  end_date date,
  status USER-DEFINED NOT NULL DEFAULT 'Active'::dpay_rule_status_enum,
  service_ids ARRAY,
  staff_type USER-DEFINED NOT NULL,
  CONSTRAINT dpay_staff_rules_pkey PRIMARY KEY (id)
);
CREATE TABLE public.dpay_transactions (
  transaction_id uuid NOT NULL DEFAULT gen_random_uuid(),
  staff_id text NOT NULL,
  trip_id text,
  transaction_type USER-DEFINED NOT NULL,
  amount numeric NOT NULL,
  status USER-DEFINED NOT NULL DEFAULT 'Unsettled'::dpay_transaction_status_enum,
  settlement_id uuid,
  parent_transaction_id uuid,
  notes text,
  transaction_date timestamp with time zone NOT NULL DEFAULT now(),
  settlement_detail_id uuid,
  staff_type USER-DEFINED NOT NULL,
  CONSTRAINT dpay_transactions_pkey PRIMARY KEY (transaction_id),
  CONSTRAINT dpay_transactions_parent_transaction_id_fkey FOREIGN KEY (parent_transaction_id) REFERENCES public.dpay_transactions(transaction_id),
  CONSTRAINT fk_settlement_id FOREIGN KEY (settlement_id) REFERENCES public.dpay_settlements(settlement_id),
  CONSTRAINT dpay_transactions_settlement_detail_id_fkey FOREIGN KEY (settlement_detail_id) REFERENCES public.dpay_settlement_details(id),
  CONSTRAINT dpay_transactions_trip_id_fkey FOREIGN KEY (trip_id) REFERENCES public.trips(trip_id)
);
CREATE TABLE public.driver_payment_option_meta (
  option_key USER-DEFINED NOT NULL,
  label text NOT NULL,
  description text NOT NULL,
  CONSTRAINT driver_payment_option_meta_pkey PRIMARY KEY (option_key)
);
CREATE TABLE public.drivers (
  driver_id text NOT NULL,
  full_name text NOT NULL,
  photo_url text,
  phone_number text NOT NULL UNIQUE,
  date_of_birth date,
  permanent_address text,
  license_number text NOT NULL UNIQUE,
  license_class text,
  license_expiry_date date NOT NULL,
  license_scan_url text,
  date_of_joining date DEFAULT now(),
  status USER-DEFINED NOT NULL DEFAULT 'Active'::driver_status_enum,
  bank_account_number text,
  bank_name text,
  ifsc_code text,
  created_at timestamp with time zone DEFAULT now(),
  payment_option USER-DEFINED NOT NULL DEFAULT 'BATTA_AND_SALARY'::driver_payment_option_enum,
  CONSTRAINT drivers_pkey PRIMARY KEY (driver_id)
);
CREATE TABLE public.fuel_entries (
  entry_id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_number text NOT NULL,
  entry_datetime timestamp with time zone NOT NULL,
  odometer_reading integer,
  liters_filled numeric NOT NULL,
  is_full_tank boolean NOT NULL DEFAULT false,
  status USER-DEFINED NOT NULL DEFAULT 'Pending'::fuel_entry_status_enum,
  created_at timestamp with time zone DEFAULT now(),
  price_per_litre numeric NOT NULL,
  CONSTRAINT fuel_entries_pkey PRIMARY KEY (entry_id),
  CONSTRAINT fuel_entries_vehicle_number_fkey FOREIGN KEY (vehicle_number) REFERENCES public.vehicles(vehicle_number)
);
CREATE TABLE public.helpers (
  helper_id text NOT NULL,
  full_name text NOT NULL,
  photo_url text,
  phone_number text NOT NULL UNIQUE,
  date_of_birth date,
  permanent_address text,
  aadhar_card_number text,
  aadhar_scan_url text,
  date_of_joining date DEFAULT now(),
  status USER-DEFINED NOT NULL DEFAULT 'Active'::helper_status_enum,
  payment_option USER-DEFINED NOT NULL DEFAULT 'ONLY_SALARY'::driver_payment_option_enum,
  bank_account_number text,
  bank_name text,
  ifsc_code text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT helpers_pkey PRIMARY KEY (helper_id)
);
CREATE TABLE public.inspection_form_items (
  item_id text NOT NULL,
  form_version_id text NOT NULL,
  section_id uuid NOT NULL,
  item_name text NOT NULL,
  item_type USER-DEFINED NOT NULL,
  position integer NOT NULL,
  options jsonb,
  rules jsonb,
  CONSTRAINT inspection_form_items_pkey PRIMARY KEY (item_id),
  CONSTRAINT inspection_form_items_form_version_id_fkey FOREIGN KEY (form_version_id) REFERENCES public.inspection_forms(form_version_id),
  CONSTRAINT inspection_form_items_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.inspection_form_sections(id)
);
CREATE TABLE public.inspection_form_sections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  form_version_id text NOT NULL,
  name text NOT NULL,
  position integer NOT NULL,
  CONSTRAINT inspection_form_sections_pkey PRIMARY KEY (id),
  CONSTRAINT inspection_form_sections_form_version_id_fkey FOREIGN KEY (form_version_id) REFERENCES public.inspection_forms(form_version_id)
);
CREATE TABLE public.inspection_forms (
  form_version_id text NOT NULL,
  form_id text NOT NULL,
  name text NOT NULL,
  version integer NOT NULL,
  status USER-DEFINED NOT NULL DEFAULT 'Draft'::inspection_form_status_enum,
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by text,
  form_tags ARRAY,
  CONSTRAINT inspection_forms_pkey PRIMARY KEY (form_version_id),
  CONSTRAINT inspection_forms_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.ops_team(id)
);
CREATE TABLE public.inspection_item_results (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL,
  item_id text NOT NULL,
  result_status USER-DEFINED NOT NULL,
  result_value jsonb,
  notes text,
  photo_urls ARRAY,
  CONSTRAINT inspection_item_results_pkey PRIMARY KEY (id),
  CONSTRAINT inspection_item_results_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.inspection_form_items(item_id),
  CONSTRAINT inspection_item_results_submission_id_fkey FOREIGN KEY (submission_id) REFERENCES public.inspection_submissions(submission_id)
);
CREATE TABLE public.inspection_scheduling_rules (
  rule_id uuid NOT NULL DEFAULT gen_random_uuid(),
  rule_type USER-DEFINED NOT NULL DEFAULT 'trip-based'::inspection_rule_type_enum,
  rule_name text NOT NULL,
  configuration jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by text,
  CONSTRAINT inspection_scheduling_rules_pkey PRIMARY KEY (rule_id),
  CONSTRAINT inspection_scheduling_rules_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.ops_team(id)
);
CREATE TABLE public.inspection_submissions (
  submission_id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_number text NOT NULL,
  trip_id text,
  form_version_id text NOT NULL,
  status USER-DEFINED NOT NULL,
  completed_by text,
  completed_at timestamp with time zone,
  meter_reading integer,
  CONSTRAINT inspection_submissions_pkey PRIMARY KEY (submission_id),
  CONSTRAINT inspection_submissions_vehicle_number_fkey FOREIGN KEY (vehicle_number) REFERENCES public.vehicles(vehicle_number),
  CONSTRAINT inspection_submissions_trip_id_fkey FOREIGN KEY (trip_id) REFERENCES public.trips(trip_id),
  CONSTRAINT inspection_submissions_form_version_id_fkey FOREIGN KEY (form_version_id) REFERENCES public.inspection_forms(form_version_id),
  CONSTRAINT inspection_submissions_completed_by_fkey FOREIGN KEY (completed_by) REFERENCES public.ops_team(id)
);
CREATE TABLE public.inspection_tags (
  tag_value text NOT NULL,
  tag_name text NOT NULL,
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by text,
  is_active boolean NOT NULL DEFAULT true,
  CONSTRAINT inspection_tags_pkey PRIMARY KEY (tag_value),
  CONSTRAINT inspection_tags_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.ops_team(id)
);
CREATE TABLE public.inspection_workflow_actions (
  action_id uuid NOT NULL DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL,
  action_type USER-DEFINED NOT NULL,
  action_config jsonb,
  action_order integer NOT NULL DEFAULT 1,
  CONSTRAINT inspection_workflow_actions_pkey PRIMARY KEY (action_id),
  CONSTRAINT inspection_workflow_actions_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.inspection_workflows(workflow_id)
);
CREATE TABLE public.inspection_workflows (
  workflow_id uuid NOT NULL DEFAULT gen_random_uuid(),
  form_version_id text NOT NULL,
  trigger_type USER-DEFINED NOT NULL,
  trigger_config jsonb,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by text,
  CONSTRAINT inspection_workflows_pkey PRIMARY KEY (workflow_id),
  CONSTRAINT inspection_workflows_form_version_id_fkey FOREIGN KEY (form_version_id) REFERENCES public.inspection_forms(form_version_id),
  CONSTRAINT inspection_workflows_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.ops_team(id)
);
CREATE TABLE public.issue_categories (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  default_priority_id uuid,
  requires_odometer boolean NOT NULL DEFAULT false,
  CONSTRAINT issue_categories_pkey PRIMARY KEY (id),
  CONSTRAINT issue_categories_default_priority_id_fkey FOREIGN KEY (default_priority_id) REFERENCES public.issue_priorities(id)
);
CREATE TABLE public.issue_comments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  issue_id uuid NOT NULL,
  commenter_staff_id text NOT NULL,
  commenter_staff_type USER-DEFINED NOT NULL,
  comment_text text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT issue_comments_pkey PRIMARY KEY (id),
  CONSTRAINT issue_comments_issue_id_fkey FOREIGN KEY (issue_id) REFERENCES public.issues(id)
);
CREATE TABLE public.issue_priorities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  color_hex text,
  position integer NOT NULL,
  CONSTRAINT issue_priorities_pkey PRIMARY KEY (id)
);
CREATE TABLE public.issues (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  issue_number integer NOT NULL DEFAULT nextval('issues_issue_number_seq'::regclass) UNIQUE,
  vehicle_number text NOT NULL,
  category_id uuid,
  summary text NOT NULL,
  attached_media ARRAY,
  status USER-DEFINED NOT NULL DEFAULT 'Open'::issue_status_enum,
  priority_id uuid,
  due_date date,
  source USER-DEFINED NOT NULL,
  source_submission_id uuid,
  source_item_id text,
  reported_by_staff_id text NOT NULL,
  reported_by_staff_type USER-DEFINED NOT NULL DEFAULT 'OpsTeam'::trip_staff_type_enum,
  reported_at timestamp with time zone NOT NULL DEFAULT now(),
  assignee_id text,
  resolved_by_id text,
  resolved_at timestamp with time zone,
  closing_remarks text,
  closed_by_id text,
  closed_at timestamp with time zone,
  reopened_by_id text,
  reopened_at timestamp with time zone,
  odometer_at_creation integer,
  odometer_at_resolution integer,
  work_order_id uuid,
  CONSTRAINT issues_pkey PRIMARY KEY (id),
  CONSTRAINT issues_vehicle_number_fkey FOREIGN KEY (vehicle_number) REFERENCES public.vehicles(vehicle_number),
  CONSTRAINT issues_vehicle_number_fkey_new FOREIGN KEY (vehicle_number) REFERENCES public.vehicles(vehicle_number),
  CONSTRAINT issues_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.issue_categories(id),
  CONSTRAINT issues_priority_id_fkey FOREIGN KEY (priority_id) REFERENCES public.issue_priorities(id),
  CONSTRAINT issues_source_submission_id_fkey FOREIGN KEY (source_submission_id) REFERENCES public.inspection_submissions(submission_id),
  CONSTRAINT issues_source_item_id_fkey FOREIGN KEY (source_item_id) REFERENCES public.inspection_form_items(item_id),
  CONSTRAINT issues_assignee_id_fkey FOREIGN KEY (assignee_id) REFERENCES public.ops_team(id),
  CONSTRAINT issues_resolved_by_id_fkey FOREIGN KEY (resolved_by_id) REFERENCES public.ops_team(id),
  CONSTRAINT issues_closed_by_id_fkey FOREIGN KEY (closed_by_id) REFERENCES public.ops_team(id),
  CONSTRAINT issues_reopened_by_id_fkey FOREIGN KEY (reopened_by_id) REFERENCES public.ops_team(id)
);
CREATE TABLE public.ops_team (
  id text NOT NULL,
  name text NOT NULL,
  phone_number text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  parking_location_id text,
  created_at timestamp with time zone DEFAULT now(),
  role USER-DEFINED NOT NULL DEFAULT 'Fleet Manager'::ops_role,
  user_id uuid UNIQUE,
  CONSTRAINT ops_team_pkey PRIMARY KEY (id),
  CONSTRAINT fk_parking_location FOREIGN KEY (parking_location_id) REFERENCES public.parking_locations(parking_id)
);
CREATE TABLE public.parking_locations (
  parking_id text NOT NULL,
  parking_name text NOT NULL,
  city USER-DEFINED NOT NULL,
  lat numeric,
  long numeric,
  parking_fee_per_day numeric,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT parking_locations_pkey PRIMARY KEY (parking_id)
);
CREATE TABLE public.redbus_ratings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  service_id text NOT NULL,
  rating_date date NOT NULL CHECK (rating_date <= CURRENT_DATE),
  rating numeric NOT NULL CHECK (rating >= 0::numeric AND rating <= 5::numeric),
  number_of_ratings integer NOT NULL CHECK (number_of_ratings >= 0),
  srp integer,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT redbus_ratings_pkey PRIMARY KEY (id),
  CONSTRAINT redbus_ratings_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(service_id)
);
CREATE TABLE public.schedule_stops (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  schedule_id uuid NOT NULL,
  sequence_order integer NOT NULL,
  point_name text NOT NULL,
  address text,
  city text,
  departure_time time without time zone,
  latitude numeric,
  longitude numeric,
  point_type text,
  is_boarding boolean,
  is_dropping boolean,
  CONSTRAINT schedule_stops_pkey PRIMARY KEY (id),
  CONSTRAINT schedule_stops_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES public.service_schedules(id)
);
CREATE TABLE public.service_schedules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  service_id text NOT NULL,
  effective_start_date date NOT NULL,
  effective_end_date date,
  status text NOT NULL DEFAULT 'Active'::text,
  version integer NOT NULL,
  CONSTRAINT service_schedules_pkey PRIMARY KEY (id),
  CONSTRAINT service_schedules_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(service_id)
);
CREATE TABLE public.services (
  service_id text NOT NULL,
  pair_service_id text,
  service_name text NOT NULL,
  status USER-DEFINED NOT NULL DEFAULT 'Active'::service_status_enum,
  no_of_seats integer,
  source_city_id text,
  source_city text NOT NULL,
  destination_city_id text,
  destination_city text NOT NULL,
  scheduled_distance_gps numeric,
  scheduled_distance_odometer numeric,
  redbus_route_id text,
  redbus_from_city_id bigint,
  redbus_to_city_id bigint,
  redbus_avg_rating numeric,
  count_of_ratings integer,
  redbus_srp numeric,
  mg_data jsonb,
  created_at timestamp with time zone DEFAULT now(),
  max_drivers integer NOT NULL DEFAULT 2 CHECK (max_drivers > 0 AND max_drivers < 3),
  max_helpers integer DEFAULT 1 CHECK (max_helpers >= 0),
  parking_location_id text,
  rule_id uuid,
  CONSTRAINT services_pkey PRIMARY KEY (service_id),
  CONSTRAINT services_parking_location_id_fkey FOREIGN KEY (parking_location_id) REFERENCES public.parking_locations(parking_id),
  CONSTRAINT services_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES public.inspection_scheduling_rules(rule_id)
);
CREATE TABLE public.trip_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  trip_id text NOT NULL,
  event_type USER-DEFINED NOT NULL,
  reason text NOT NULL,
  notes text,
  payment_decision USER-DEFINED NOT NULL,
  event_timestamp timestamp with time zone NOT NULL DEFAULT now(),
  created_by_admin_id text,
  CONSTRAINT trip_events_pkey PRIMARY KEY (id),
  CONSTRAINT trip_events_trip_id_fkey FOREIGN KEY (trip_id) REFERENCES public.trips(trip_id),
  CONSTRAINT trip_events_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.ops_team(id)
);
CREATE TABLE public.trip_staff_assignments (
  trip_id text NOT NULL,
  staff_id text NOT NULL,
  slot_number integer NOT NULL DEFAULT 1,
  staff_type USER-DEFINED NOT NULL,
  CONSTRAINT trip_staff_assignments_pkey PRIMARY KEY (slot_number, staff_id, trip_id),
  CONSTRAINT trip_drivers_trip_id_fkey FOREIGN KEY (trip_id) REFERENCES public.trips(trip_id)
);
CREATE TABLE public.trip_stop_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  trip_id text NOT NULL,
  sequence_order integer NOT NULL,
  city text,
  point_name text NOT NULL,
  address text,
  point_type USER-DEFINED,
  latitude numeric,
  longitude numeric,
  scheduled_time timestamp with time zone,
  actual_time timestamp with time zone,
  punctuality_status USER-DEFINED NOT NULL DEFAULT 'Pending'::punctuality_status_enum,
  CONSTRAINT trip_stop_events_pkey PRIMARY KEY (id),
  CONSTRAINT trip_stop_events_trip_id_fkey FOREIGN KEY (trip_id) REFERENCES public.trips(trip_id)
);
CREATE TABLE public.trips (
  trip_id text NOT NULL,
  service_id text NOT NULL,
  vehicle_number text,
  trip_status USER-DEFINED NOT NULL DEFAULT 'Scheduled'::trip_status_enum,
  departure_datetime timestamp with time zone NOT NULL,
  arrival_datetime timestamp with time zone,
  start_odometer integer,
  end_odometer integer,
  seats_booked integer,
  total_revenue numeric,
  pre_trip_inspection_completed boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  calculated_mileage numeric,
  processing_fuel_entry_id uuid,
  CONSTRAINT trips_pkey PRIMARY KEY (trip_id),
  CONSTRAINT trips_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(service_id),
  CONSTRAINT trips_vehicle_number_fkey FOREIGN KEY (vehicle_number) REFERENCES public.vehicles(vehicle_number),
  CONSTRAINT trips_processing_fuel_entry_id_fkey FOREIGN KEY (processing_fuel_entry_id) REFERENCES public.fuel_entries(entry_id)
);
CREATE TABLE public.vehicle_documents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_number text NOT NULL,
  document_type USER-DEFINED NOT NULL,
  issue_date date,
  expiry_date date,
  document_number text,
  vendor_name text,
  renewal_cost numeric,
  assigned_to text,
  status USER-DEFINED NOT NULL DEFAULT 'Active'::document_status_enum_new,
  file_url text,
  remarks text,
  CONSTRAINT vehicle_documents_pkey PRIMARY KEY (id),
  CONSTRAINT vehicle_documents_vehicle_number_fkey FOREIGN KEY (vehicle_number) REFERENCES public.vehicles(vehicle_number),
  CONSTRAINT vehicle_documents_document_type_fkey FOREIGN KEY (document_type) REFERENCES public.document_types(name),
  CONSTRAINT vehicle_documents_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES public.ops_team(id)
);
CREATE TABLE public.vehicles (
  vehicle_number text NOT NULL,
  make_model USER-DEFINED NOT NULL,
  chassis_number text NOT NULL,
  type USER-DEFINED NOT NULL,
  ownership USER-DEFINED NOT NULL,
  registration_date date,
  engine_number text,
  product_type USER-DEFINED NOT NULL,
  body_type USER-DEFINED NOT NULL,
  seat_capacity integer,
  fuel_tank_capacity integer,
  current_odometer integer NOT NULL,
  status USER-DEFINED NOT NULL,
  gps_id text,
  fuel_card_number text,
  created_at timestamp with time zone DEFAULT now(),
  owner_name text,
  parking_location_id text,
  inspection_tags ARRAY DEFAULT '{}'::text[],
  fleet_manager_id text,
  CONSTRAINT vehicles_pkey PRIMARY KEY (vehicle_number),
  CONSTRAINT vehicles_parking_location_id_fkey FOREIGN KEY (parking_location_id) REFERENCES public.parking_locations(parking_id),
  CONSTRAINT vehicles_fleet_manager_id_fkey FOREIGN KEY (fleet_manager_id) REFERENCES public.ops_team(id)
);