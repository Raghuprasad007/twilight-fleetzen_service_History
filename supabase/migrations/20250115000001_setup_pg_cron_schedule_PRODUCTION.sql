-- ============================================================================
-- MIGRATION: Set Up pg_cron Schedule for Document Expiry Notifications
-- ============================================================================
-- 
-- WHAT THIS DOES:
-- Schedules the Edge Function to run automatically every Monday at 9 AM
-- Sends ONE consolidated email with all notifications (expired, 1-day, 3-day, 7-day, 10-day, 30-day)
--
-- PROJECT: yzizseitwlbpehhmaope
-- ============================================================================

-- Enable pg_cron extension (if not already enabled)
-- pg_cron is like a scheduler that can run SQL commands on a schedule
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- ============================================================================
-- IMPORTANT: If you had a previous daily schedule, unschedule it first
-- ============================================================================
-- If you previously ran this with a daily schedule ('document-expiry-daily-check'),
-- uncomment and run this line first to remove the old schedule:
-- SELECT cron.unschedule('document-expiry-daily-check');

-- ============================================================================
-- PRODUCTION CONFIGURATION
-- ============================================================================

DO $$
DECLARE
  -- Your Supabase project URL
  project_url TEXT := 'https://yzizseitwlbpehhmaope.supabase.co';
  
  -- Your service role key (KEEP THIS SECRET!)
  service_role_key TEXT := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl6aXpzZWl0d2xicGVoaG1hb3BlIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NDkxMzA2MywiZXhwIjoyMDcwNDg5MDYzfQ.kzMi_FT-3ojYeGGv-acbGbIsW6-ItULfusWARjk9r9w';
  
  function_url TEXT;
  schedule_sql TEXT;
BEGIN
  -- Build the full function URL
  function_url := project_url || '/functions/v1/document-expiry-notifications';
  
  -- Build the SQL to schedule
  -- This creates a job that runs every Monday at 9 AM (0 9 * * 1)
  -- Cron format: minute hour day month weekday
  -- 0 9 * * 1 = 9:00 AM every Monday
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
  -- Job name: 'document-expiry-weekly-check' (you can change this)
  -- Schedule: '0 9 * * 1' = 9 AM every Monday
  -- Cron format: minute hour day month weekday
  --   Weekday: 0 = Sunday, 1 = Monday, 2 = Tuesday, ..., 6 = Saturday
  -- To change time, modify the cron expression:
  --   '0 9 * * 1'  = 9 AM every Monday (current)
  --   '0 9 * * 0'  = 9 AM every Sunday
  --   '0 8 * * 1'  = 8 AM every Monday
  --   '0 9 * * 1-5' = 9 AM every weekday (Mon-Fri)
  PERFORM cron.schedule(
    'document-expiry-weekly-check',  -- Job name (unique identifier)
    '0 9 * * 1',                     -- Cron schedule: 9 AM every Monday
    schedule_sql                     -- SQL to execute
  );
  
  RAISE NOTICE '✅ Scheduled document expiry notifications to run every Monday at 9 AM';
  RAISE NOTICE 'Function URL: %', function_url;
END $$;

-- ============================================================================
-- VERIFY THE SCHEDULE WAS CREATED
-- ============================================================================
-- Run this query to see all scheduled jobs:
SELECT * FROM cron.job;

-- ============================================================================
-- USEFUL COMMANDS
-- ============================================================================

-- View all scheduled jobs:
-- SELECT jobid, schedule, command, active FROM cron.job;

-- View job execution history:
-- SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;

-- Unschedule a job (if needed):
-- SELECT cron.unschedule('document-expiry-weekly-check');

-- Reschedule a job:
-- SELECT cron.unschedule('document-expiry-weekly-check');
-- Then run the DO block above again with new schedule

-- ============================================================================
-- CRON SCHEDULE EXAMPLES
-- ============================================================================
-- '0 9 * * 1'     - Every Monday at 9:00 AM (current)
-- '0 9 * * 0'     - Every Sunday at 9:00 AM
-- '0 9 * * 1-5'   - Every weekday (Mon-Fri) at 9:00 AM
-- '0 8 * * 1'     - Every Monday at 8:00 AM
-- '0 9 * * *'     - Every day at 9:00 AM
-- '0 */6 * * *'   - Every 6 hours
-- '30 14 * * 1'   - Every Monday at 2:30 PM
