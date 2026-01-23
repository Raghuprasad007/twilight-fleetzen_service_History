-- ============================================================================
-- Remove Daily Document Expiry Check
-- ============================================================================
-- This removes the daily check and keeps only the weekly check
-- ============================================================================

-- Unschedule the daily check job
SELECT cron.unschedule('document-expiry-daily-check');

-- Verify it was removed (should return no rows)
SELECT * FROM cron.job WHERE jobname = 'document-expiry-daily-check';

-- Verify weekly check is still active (should return 1 row)
SELECT jobid, jobname, schedule, active 
FROM cron.job 
WHERE jobname = 'document-expiry-weekly-check';
