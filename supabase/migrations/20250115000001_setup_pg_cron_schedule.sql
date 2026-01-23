-- ============================================================================
-- MIGRATION: Set Up pg_cron Schedule for Document Expiry Notifications
-- ============================================================================
-- 
-- WHAT THIS DOES:
-- Schedules the Edge Function to run automatically every day at 9 AM
--
-- HOW TO USE:
-- 1. Replace YOUR_PROJECT_ID with your actual Supabase project ID
-- 2. Replace YOUR_SERVICE_ROLE_KEY with your actual service role key
-- 3. Run this SQL in Supabase SQL Editor
--
-- WHERE TO FIND VALUES:
-- - Project ID: Settings → API → Project URL (the part before .supabase.co)
-- - Service Role Key: Settings → API → service_role key (click "Reveal")
--
-- ============================================================================

-- Enable pg_cron extension (if not already enabled)
-- pg_cron is like a scheduler that can run SQL commands on a schedule
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- ============================================================================
-- IMPORTANT: REPLACE THESE VALUES BEFORE RUNNING!
-- ============================================================================

-- Your Supabase project URL (without /functions/v1/...)
-- Example: 'https://fpmfqdhyfclwtpqhhhtp.supabase.co'
-- Find it in: Settings → API → Project URL
DO $$
DECLARE
  project_url TEXT := 'https://fpmfqdhyfclwtpqhhhtp.supabase.co';
  
  -- Your service role key (the secret one!)
  -- Find it in: Settings → API → service_role key (click "Reveal")
  -- ⚠️ KEEP THIS SECRET - Never share it publicly!
  service_role_key TEXT := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZwbWZxZGh5ZmNsd3RwcWhoaHRwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0OTk0NzAxNiwiZXhwIjoyMDY1NTIzMDE2fQ.dgKQojUwK_Nvbi2LCJdGXkROIQKSQ6kP3un5lNjvhFc';
  
  function_url TEXT;
  schedule_sql TEXT;
BEGIN
  -- Build the full function URL
  function_url := project_url || '/functions/v1/document-expiry-notifications';
  
  -- Build the SQL to schedule
  -- This creates a job that runs every day at 9 AM (0 9 * * *)
  -- Cron format: minute hour day month weekday
  -- 0 9 * * * = 9:00 AM every day
  schedule_sql := format(
    $sql$
      SELECT
        net.http_post(
          url := %L,
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer %s'
          ),
          body := '{}'::jsonb
        ) AS request_id;
    $sql$,
    function_url,
    service_role_key
  );
  
  -- Schedule the job
  -- Job name: 'document-expiry-daily-check' (you can change this)
  -- Schedule: '0 9 * * *' = 9 AM every day
  -- To change time, modify the cron expression:
  --   '0 9 * * *'  = 9 AM daily
  --   '0 8 * * *'  = 8 AM daily
  --   '0 9 * * 1'  = 9 AM every Monday
  --   '0 */6 * * *' = Every 6 hours
  PERFORM cron.schedule(
    'document-expiry-daily-check',  -- Job name (unique identifier)
    '0 9 * * *',                    -- Cron schedule: 9 AM daily
    schedule_sql                    -- SQL to execute
  );
  
  RAISE NOTICE '✅ Scheduled document expiry notifications to run daily at 9 AM';
  RAISE NOTICE 'Function URL: %', function_url;
END $$;

-- ============================================================================
-- VERIFY THE SCHEDULE WAS CREATED
-- ============================================================================
-- Run this query to see all scheduled jobs:
-- SELECT * FROM cron.job;

-- ============================================================================
-- USEFUL COMMANDS
-- ============================================================================

-- View all scheduled jobs:
-- SELECT jobid, schedule, command, active FROM cron.job;

-- View job execution history:
-- SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;

-- Unschedule a job (if needed):
-- SELECT cron.unschedule('document-expiry-daily-check');

-- Reschedule a job:
-- SELECT cron.unschedule('document-expiry-daily-check');
-- Then run the DO block above again with new schedule

-- ============================================================================
-- CRON SCHEDULE EXAMPLES
-- ============================================================================
-- '0 9 * * *'     - Every day at 9:00 AM
-- '0 9 * * 1-5'   - Every weekday (Mon-Fri) at 9:00 AM
-- '0 9,17 * * *'  - Every day at 9:00 AM and 5:00 PM
-- '0 */6 * * *'   - Every 6 hours
-- '0 0 * * 0'     - Every Sunday at midnight
-- '30 14 * * *'   - Every day at 2:30 PM
