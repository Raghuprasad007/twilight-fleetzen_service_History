-- ============================================================================
-- MIGRATION: Create Document Expiry Notification System
-- ============================================================================
-- This migration creates:
-- 1. A table to track which notifications have been sent
-- 2. A function to get expiring documents
-- 
-- WHY: We need to remember which emails we've sent to avoid duplicates
-- ============================================================================

-- ============================================================================
-- STEP 1: Create Notification Tracking Table
-- ============================================================================
-- This table is like a "log book" that remembers:
-- - Which document we notified about
-- - What type of notification (3 days, 10 days, etc.)
-- - When we sent it
-- - Who we sent it to
--
-- Think of it like a receipt for every email we send
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.document_expiry_notifications (
  -- Unique ID for each notification record
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Which document this notification is about
  -- References the vehicle_documents table
  -- NULL allowed for grouped notifications (one email per notification type)
  document_id UUID REFERENCES public.vehicle_documents(id) ON DELETE CASCADE,
  
  -- Type of notification sent
  -- Values: '3_days', '10_days', 'weekly', 'monthly'
  notification_type TEXT NOT NULL,
  
  -- When we sent this notification
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Who received this email
  recipient_email TEXT NOT NULL,
  
  -- Days until expiry when notification was sent
  -- Useful for debugging and reporting
  days_until_expiry INTEGER NOT NULL,
  
  -- Date when notification was sent (for unique index to prevent duplicates)
  -- This is set automatically via trigger (see below)
  sent_date DATE NOT NULL DEFAULT CURRENT_DATE
);

-- Add index for faster queries
-- When we check "did we send this notification?", this makes it fast
CREATE INDEX IF NOT EXISTS idx_document_expiry_notifications_document_id 
  ON public.document_expiry_notifications(document_id);

CREATE INDEX IF NOT EXISTS idx_document_expiry_notifications_sent_at 
  ON public.document_expiry_notifications(sent_at);

-- Create unique index to prevent duplicate notifications on the same day
-- For grouped notifications (document_id is NULL), track by notification_type + date only
-- For individual notifications (document_id is set), track by document + type + date
CREATE UNIQUE INDEX IF NOT EXISTS unique_daily_notification 
  ON public.document_expiry_notifications(COALESCE(document_id, '00000000-0000-0000-0000-000000000000'::uuid), notification_type, sent_date);

-- Create trigger to automatically set sent_date when a record is inserted
-- This ensures sent_date always matches the date part of sent_at
CREATE OR REPLACE FUNCTION public.set_notification_sent_date()
RETURNS TRIGGER AS $$
BEGIN
  -- Set sent_date to the date part of sent_at (in UTC timezone)
  NEW.sent_date := (NEW.sent_at AT TIME ZONE 'UTC')::date;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_notification_sent_date
  BEFORE INSERT ON public.document_expiry_notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_notification_sent_date();

-- Add comment to explain the table
COMMENT ON TABLE public.document_expiry_notifications IS 
  'Tracks all document expiry email notifications sent to prevent duplicates';

-- ============================================================================
-- STEP 2: Create Function to Get Expiring Documents
-- ============================================================================
-- This function is like asking the database:
-- "Show me all documents that expire in exactly X days"
--
-- WHY USE A FUNCTION?
-- - Reusable: We can call it with different day values (3, 10, etc.)
-- - Clean: All the query logic is in one place
-- - Fast: Database optimizes it
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_expiring_documents(
  -- Input parameter: How many days until expiry?
  -- Example: If you pass 3, it finds documents expiring in 3 days
  p_days_until_expiry INTEGER
)
RETURNS TABLE (
  -- What information we return for each document
  id UUID,                          -- Document ID
  vehicle_number TEXT,              -- Which vehicle (e.g., "KA-01-AB-1234")
  document_type TEXT,               -- Type of document (e.g., "INSURANCE")
  expiry_date DATE,                -- When it expires
  document_number TEXT,             -- Document number (if available)
  vendor_name TEXT,                 -- Vendor name (if available)
  renewal_cost NUMERIC,            -- Cost to renew (if available)
  days_until_expiry INTEGER,       -- Calculated days until expiry
  assigned_to_email TEXT,          -- Email of person assigned to handle this
  assigned_to_name TEXT,           -- Name of assigned person
  vehicle_info JSONB               -- Additional vehicle information
) 
LANGUAGE plpgsql
STABLE  -- This means the function doesn't modify data, just reads it
AS $$
BEGIN
  -- This is the actual query that finds expiring documents
  RETURN QUERY
  SELECT 
    -- Select all the fields we need
    vd.id,
    vd.vehicle_number,
    vd.document_type::TEXT,  -- Convert enum to text for easier use
    vd.expiry_date,
    vd.document_number,
    vd.vendor_name,
    vd.renewal_cost,
    
    -- Calculate days until expiry
    -- Example: If expiry_date is Jan 30 and today is Jan 27, result is 3
    (vd.expiry_date - CURRENT_DATE)::INTEGER AS days_until_expiry,
    
    -- Get email and name of assigned person (if assigned)
    ot.email AS assigned_to_email,
    ot.name AS assigned_to_name,
    
    -- Get some vehicle info as JSON (useful for email templates)
    jsonb_build_object(
      'vehicle_number', v.vehicle_number,
      'make_model', v.make_model,
      'status', v.status
    ) AS vehicle_info
    
  FROM public.vehicle_documents vd
  
  -- Join with vehicles table to get vehicle info
  INNER JOIN public.vehicles v ON vd.vehicle_number = v.vehicle_number
  
  -- Join with ops_team to get assigned person's email/name
  LEFT JOIN public.ops_team ot ON vd.assigned_to = ot.id
  
  WHERE 
    -- Only documents with an expiry date (some might not expire)
    vd.expiry_date IS NOT NULL
    
    -- Only active or "expiring soon" documents (ignore expired/archived)
    AND vd.status IN ('Active', 'Expiring Soon')
    
    -- Only documents that expire in exactly the number of days specified
    -- Example: If p_days_until_expiry = 3, finds documents expiring in exactly 3 days
    AND (vd.expiry_date - CURRENT_DATE)::INTEGER = p_days_until_expiry
    
    -- Only future dates (don't notify about already-expired documents)
    AND vd.expiry_date >= CURRENT_DATE;
    
  -- The function automatically returns all matching rows
END;
$$;

-- Add comment to explain the function
COMMENT ON FUNCTION public.get_expiring_documents(INTEGER) IS 
  'Returns all vehicle documents expiring in exactly X days, with related vehicle and assignee information';

-- ============================================================================
-- STEP 3: Create Function to Get Expired Documents
-- ============================================================================
-- This function finds all documents that have already expired
-- (expiry_date < CURRENT_DATE)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_expired_documents()
RETURNS TABLE (
  id UUID,
  vehicle_number TEXT,
  document_type TEXT,
  expiry_date DATE,
  document_number TEXT,
  vendor_name TEXT,
  renewal_cost NUMERIC,
  days_since_expiry INTEGER,  -- How many days ago it expired (negative number)
  assigned_to_email TEXT,
  assigned_to_name TEXT,
  vehicle_info JSONB
) 
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    vd.id,
    vd.vehicle_number,
    vd.document_type::TEXT,
    vd.expiry_date,
    vd.document_number,
    vd.vendor_name,
    vd.renewal_cost,
    
    -- Calculate days since expiry (will be negative)
    -- Example: If expiry_date is Jan 15 and today is Jan 20, result is -5
    (CURRENT_DATE - vd.expiry_date)::INTEGER AS days_since_expiry,
    
    ot.email AS assigned_to_email,
    ot.name AS assigned_to_name,
    
    jsonb_build_object(
      'vehicle_number', v.vehicle_number,
      'make_model', v.make_model,
      'status', v.status
    ) AS vehicle_info
    
  FROM public.vehicle_documents vd
  INNER JOIN public.vehicles v ON vd.vehicle_number = v.vehicle_number
  LEFT JOIN public.ops_team ot ON vd.assigned_to = ot.id
  
  WHERE 
    vd.expiry_date IS NOT NULL
    AND vd.status IN ('Active', 'Expiring Soon')  -- Only active documents
    AND vd.expiry_date < CURRENT_DATE;  -- Already expired
    
END;
$$;

COMMENT ON FUNCTION public.get_expired_documents() IS 
  'Returns all vehicle documents that have already expired, with related vehicle and assignee information';

-- ============================================================================
-- STEP 3: Create Function to Check if Notification Already Sent
-- ============================================================================
-- This function checks: "Did we already send this type of notification 
-- for this document today?"
--
-- WHY: Prevents duplicate emails
-- ============================================================================

CREATE OR REPLACE FUNCTION public.has_notification_been_sent(
  p_document_id UUID,              -- Which document
  p_notification_type TEXT,        -- What type of notification
  p_check_date DATE DEFAULT CURRENT_DATE  -- Which day to check
)
RETURNS BOOLEAN  -- Returns TRUE if sent, FALSE if not sent
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  -- Variable to store the result
  notification_exists BOOLEAN;
BEGIN
  -- Check if a notification record exists
  SELECT EXISTS(
    SELECT 1 
    FROM public.document_expiry_notifications
    WHERE document_id = p_document_id
      AND notification_type = p_notification_type
      AND DATE(sent_at) = p_check_date
  ) INTO notification_exists;
  
  -- Return the result
  RETURN notification_exists;
END;
$$;

COMMENT ON FUNCTION public.has_notification_been_sent(UUID, TEXT, DATE) IS 
  'Checks if a specific notification type was already sent for a document on a given date';

-- ============================================================================
-- STEP 4: Create Function to Record Notification Sent
-- ============================================================================
-- This function saves a record that we sent a notification
-- Like writing in a log book: "Sent 3-day warning for document ABC on Jan 15"
-- ============================================================================

CREATE OR REPLACE FUNCTION public.record_notification_sent(
  p_document_id UUID,
  p_notification_type TEXT,
  p_recipient_email TEXT,
  p_days_until_expiry INTEGER
)
RETURNS UUID  -- Returns the ID of the created record
LANGUAGE plpgsql
AS $$
DECLARE
  notification_id UUID;
BEGIN
  -- Insert a new record
  INSERT INTO public.document_expiry_notifications (
    document_id,
    notification_type,
    recipient_email,
    days_until_expiry
  )
  VALUES (
    p_document_id,
    p_notification_type,
    p_recipient_email,
    p_days_until_expiry
  )
  RETURNING id INTO notification_id;
  
  -- Return the ID of the new record
  RETURN notification_id;
END;
$$;

COMMENT ON FUNCTION public.record_notification_sent(UUID, TEXT, TEXT, INTEGER) IS 
  'Records that a notification was sent for a document';

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================
-- Allow the Edge Function (running as authenticated user) to use these
-- ============================================================================

GRANT SELECT, INSERT ON public.document_expiry_notifications TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_expiring_documents(INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_expired_documents() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_notification_been_sent(UUID, TEXT, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_notification_sent(UUID, TEXT, TEXT, INTEGER) TO authenticated;
