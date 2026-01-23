-- ============================================================================
-- STAGING ENVIRONMENT SETUP
-- ============================================================================
-- This file contains SQL commands to set up a staging environment
-- Run this in your STAGING Supabase project
--
-- WHAT THIS DOES:
-- 1. Creates all necessary tables and functions (same as production)
-- 2. Sets up test data for easy testing
-- 3. Prepares environment for testing document expiry notifications
--
-- ============================================================================

-- ============================================================================
-- STEP 1: Run Main Migration (if not already run)
-- ============================================================================
-- First, make sure you've run the main migration:
-- supabase/migrations/20250115000000_create_document_expiry_notifications.sql
--
-- This file assumes that migration has already been run.
-- If not, run it first!

-- ============================================================================
-- STEP 2: Create Test Data
-- ============================================================================
-- This creates test vehicles and documents for testing notifications

-- Create test vehicle (if not exists)
INSERT INTO public.vehicles (vehicle_number, make_model, status)
VALUES ('TEST-001', 'Test Vehicle - Staging', 'Active')
ON CONFLICT (vehicle_number) DO NOTHING;

-- Create test vehicle 2
INSERT INTO public.vehicles (vehicle_number, make_model, status)
VALUES ('TEST-002', 'Test Vehicle 2 - Staging', 'Active')
ON CONFLICT (vehicle_number) DO NOTHING;

-- Clear any existing test documents (to start fresh)
DELETE FROM public.vehicle_documents WHERE vehicle_number IN ('TEST-001', 'TEST-002');

-- Create test documents with different expiry dates
-- Document expiring in 1 day (tomorrow)
INSERT INTO public.vehicle_documents (
  vehicle_number, document_type, expiry_date, status, document_number
) VALUES (
  'TEST-001', 'INSURANCE', CURRENT_DATE + INTERVAL '1 day', 'Active', 'TEST-INS-001'
);

-- Document expiring in 3 days
INSERT INTO public.vehicle_documents (
  vehicle_number, document_type, expiry_date, status, document_number
) VALUES (
  'TEST-001', 'PERMIT', CURRENT_DATE + INTERVAL '3 days', 'Active', 'TEST-PERM-001'
);

-- Document expiring in 7 days
INSERT INTO public.vehicle_documents (
  vehicle_number, document_type, expiry_date, status, document_number
) VALUES (
  'TEST-001', 'TAX', CURRENT_DATE + INTERVAL '7 days', 'Active', 'TEST-TAX-001'
);

-- Document expiring in 10 days
INSERT INTO public.vehicle_documents (
  vehicle_number, document_type, expiry_date, status, document_number
) VALUES (
  'TEST-002', 'INSURANCE', CURRENT_DATE + INTERVAL '10 days', 'Active', 'TEST-INS-002'
);

-- Document expiring in 30 days
INSERT INTO public.vehicle_documents (
  vehicle_number, document_type, expiry_date, status, document_number
) VALUES (
  'TEST-002', 'PERMIT', CURRENT_DATE + INTERVAL '30 days', 'Active', 'TEST-PERM-002'
);

-- Expired document (for testing expired notifications)
INSERT INTO public.vehicle_documents (
  vehicle_number, document_type, expiry_date, status, document_number
) VALUES (
  'TEST-001', 'LICENSE', CURRENT_DATE - INTERVAL '5 days', 'Active', 'TEST-LIC-001'
);

-- Another expired document
INSERT INTO public.vehicle_documents (
  vehicle_number, document_type, expiry_date, status, document_number
) VALUES (
  'TEST-002', 'TAX', CURRENT_DATE - INTERVAL '2 days', 'Active', 'TEST-TAX-002'
);

-- ============================================================================
-- STEP 3: Verify Test Data
-- ============================================================================
-- Run this query to see all test documents and their expiry status:

SELECT 
  vehicle_number,
  document_type,
  expiry_date,
  (expiry_date - CURRENT_DATE) as days_until_expiry,
  status,
  CASE 
    WHEN expiry_date < CURRENT_DATE THEN 'EXPIRED'
    WHEN expiry_date = CURRENT_DATE + 1 THEN '1 DAY'
    WHEN expiry_date = CURRENT_DATE + 3 THEN '3 DAYS'
    WHEN expiry_date = CURRENT_DATE + 7 THEN '7 DAYS'
    WHEN expiry_date = CURRENT_DATE + 10 THEN '10 DAYS'
    WHEN expiry_date = CURRENT_DATE + 30 THEN '30 DAYS'
    ELSE 'OTHER'
  END as notification_category
FROM public.vehicle_documents
WHERE vehicle_number IN ('TEST-001', 'TEST-002')
ORDER BY expiry_date ASC;

-- ============================================================================
-- STEP 4: Clear Notification History (Optional)
-- ============================================================================
-- If you want to start fresh with notifications, run this:
-- DELETE FROM public.document_expiry_notifications;

-- ============================================================================
-- STEP 5: Useful Queries for Testing
-- ============================================================================

-- Check documents expiring in 1 day
-- SELECT * FROM public.get_expiring_documents(1);

-- Check documents expiring in 7 days
-- SELECT * FROM public.get_expiring_documents(7);

-- Check expired documents
-- SELECT * FROM public.get_expired_documents();

-- Check notification history
-- SELECT * FROM public.document_expiry_notifications ORDER BY sent_at DESC LIMIT 10;

-- ============================================================================
-- STEP 6: Reset Test Data (When Needed)
-- ============================================================================
-- To reset and test again, run these commands:

-- Clear notifications
-- DELETE FROM public.document_expiry_notifications;

-- Update test documents to new dates
-- UPDATE public.vehicle_documents 
-- SET expiry_date = CURRENT_DATE + INTERVAL '1 day'
-- WHERE vehicle_number = 'TEST-001' AND document_type = 'INSURANCE';

-- ============================================================================
-- NOTES
-- ============================================================================
-- 1. Test documents use vehicle numbers 'TEST-001' and 'TEST-002'
-- 2. These are clearly marked as test data
-- 3. You can safely delete them when done testing
-- 4. The function will send emails for these test documents
-- 5. Make sure NOTIFICATION_EMAIL secret is set to your test email address
