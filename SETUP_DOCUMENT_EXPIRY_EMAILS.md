# 🚀 Setup Guide: Document Expiry Email Notifications

## 📋 Prerequisites Checklist

Before we start, make sure you have:
- [ ] A Supabase project (you already have one!)
- [ ] A Gmail account (for sending emails)
- [ ] Access to your Supabase dashboard
- [ ] Basic understanding of SQL (we'll explain everything)

---

## 🎯 Step-by-Step Setup

### Step 1: Get Gmail App Password

**Why?** Gmail requires a special "App Password" for security. You can't use your regular password.

**How to get it:**

1. **Go to your Google Account**: https://myaccount.google.com/
2. **Click "Security"** (left sidebar)
3. **Enable 2-Step Verification** (if not already enabled)
   - This is required to create App Passwords
4. **Go to "App Passwords"**:
   - Scroll down to "App Passwords"
   - Or go directly: https://myaccount.google.com/apppasswords
5. **Create App Password**:
   - Select app: "Mail"
   - Select device: "Other (Custom name)"
   - Enter name: "Twilight FleetZen"
   - Click "Generate"
6. **Copy the 16-character password**:
   - It will look like: `abcd efgh ijkl mnop`
   - Remove spaces: `abcdefghijklmnop`
   - **SAVE THIS** - you'll need it in Step 3!

**⚠️ Important**: This password is shown only once. Save it securely!

---

### Step 2: Run Database Migration

**What this does**: Creates the tables and functions we need in your database.

**How to do it:**

#### Option A: Using Supabase Dashboard (Easiest)

1. **Go to Supabase Dashboard**: https://supabase.com/dashboard
2. **Select your project**
3. **Go to "SQL Editor"** (left sidebar)
4. **Click "New Query"**
5. **Copy the entire contents** of this file:
   ```
   supabase/migrations/20250115000000_create_document_expiry_notifications.sql
   ```
6. **Paste it into the SQL Editor**
7. **Click "Run"** (or press Ctrl+Enter)
8. **Check for success**: You should see "Success. No rows returned"

#### Option B: Using Supabase CLI (Advanced)

```bash
# If you have Supabase CLI installed
cd twilight-fleetzen-main
supabase db push
```

**What gets created:**
- ✅ `document_expiry_notifications` table (tracks sent emails)
- ✅ `get_expiring_documents()` function (finds expiring documents)
- ✅ `has_notification_been_sent()` function (checks if already sent)
- ✅ `record_notification_sent()` function (saves notification record)

---

### Step 3: Set Environment Variables

**What are environment variables?**
- Secret settings stored securely in Supabase
- Like a password manager for your code
- Never visible in your code

**How to set them:**

1. **Go to Supabase Dashboard**
2. **Select your project**
3. **Go to "Settings"** → **"Edge Functions"** (left sidebar)
4. **Scroll to "Secrets"** section
5. **Add these secrets** (click "Add new secret" for each):

   | Secret Name | Value | Description |
   |------------|-------|-------------|
   | `GMAIL_USER` | `your-email@gmail.com` | Your Gmail address |
   | `GMAIL_APP_PASSWORD` | `abcdefghijklmnop` | The 16-char app password from Step 1 |
   | `NOTIFICATION_EMAIL` | `recipient@gmail.com` | Where to send notifications (optional, defaults to GMAIL_USER) |

   **Example:**
   ```
   GMAIL_USER = ops.twilight@gmail.com
   GMAIL_APP_PASSWORD = abcd efgh ijkl mnop (remove spaces)
   NOTIFICATION_EMAIL = fleetmanager@company.com
   ```

6. **Click "Save"** for each secret

**⚠️ Important**: 
- `GMAIL_USER` and `GMAIL_APP_PASSWORD` are REQUIRED
- `NOTIFICATION_EMAIL` is optional (defaults to GMAIL_USER if not set)

---

### Step 4: Deploy Edge Function

**What this does**: Uploads our function code to Supabase so it can run.

**How to do it:**

#### Option A: Using Supabase Dashboard

1. **Go to "Edge Functions"** (left sidebar)
2. **Click "Create a new function"**
3. **Name it**: `document-expiry-notifications`
4. **Copy the code** from:
   ```
   supabase/functions/document-expiry-notifications/index.ts
   ```
5. **Paste it into the editor**
6. **Click "Deploy"**

#### Option B: Using Supabase CLI (Recommended)

```bash
# Navigate to your project
cd twilight-fleetzen-main

# Deploy the function
supabase functions deploy document-expiry-notifications
```

**What happens:**
- ✅ Function code is uploaded to Supabase
- ✅ Function is now available at: `https://YOUR_PROJECT.supabase.co/functions/v1/document-expiry-notifications`

---

### Step 5: Test the Function Manually

**Before scheduling, let's test it works!**

1. **Go to Supabase Dashboard**
2. **Go to "Edge Functions"**
3. **Click on "document-expiry-notifications"**
4. **Click "Invoke Function"**
5. **Click "Invoke"**
6. **Check the logs**:
   - Should see: "Document Expiry Notification Function Started"
   - Should see: "Checking for documents expiring in X days..."
   - Should see: "Function completed successfully"

**If you see errors:**
- Check that environment variables are set correctly
- Check that Gmail app password is correct
- Check that migration was run successfully

---

### Step 6: Set Up Automatic Scheduling (pg_cron)

**What this does**: Makes the function run automatically every day at 9 AM.

**How to do it:**

1. **Go to Supabase Dashboard**
2. **Go to "SQL Editor"**
3. **Run this SQL** (replace with your actual values):

```sql
-- Enable pg_cron extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Get your project URL and service role key
-- Project URL: Found in Settings → API → Project URL
-- Service Role Key: Found in Settings → API → service_role key (secret!)

-- Schedule the function to run daily at 9 AM
SELECT cron.schedule(
  'document-expiry-daily-check',  -- Job name (can be anything)
  '0 9 * * *',                    -- Schedule: 9 AM every day
  $$                              -- Start of SQL to run
  SELECT
    net.http_post(
      url := 'https://YOUR_PROJECT_ID.supabase.co/functions/v1/document-expiry-notifications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
      ),
      body := '{}'::jsonb
    ) AS request_id;
  $$                               -- End of SQL
);
```

**How to find your values:**

1. **Project URL**:
   - Go to Settings → API
   - Copy "Project URL"
   - Example: `https://fpmfqdhyfclwtpqhhhtp.supabase.co`

2. **Service Role Key**:
   - Go to Settings → API
   - Find "service_role" key (⚠️ Keep this secret!)
   - Click "Reveal" to see it
   - Copy the entire key

**Replace in the SQL:**
- `YOUR_PROJECT_ID` → Your actual project ID (from URL)
- `YOUR_SERVICE_ROLE_KEY` → Your actual service role key

**Example (don't use this, use your own!):**
```sql
SELECT cron.schedule(
  'document-expiry-daily-check',
  '0 9 * * *',
  $$
  SELECT
    net.http_post(
      url := 'https://fpmfqdhyfclwtpqhhhtp.supabase.co/functions/v1/document-expiry-notifications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
      ),
      body := '{}'::jsonb
    ) AS request_id;
  $$
);
```

**Verify it's scheduled:**

```sql
-- Check all scheduled jobs
SELECT * FROM cron.job;
```

You should see your job listed!

---

## 🧪 Testing

### Test 1: Check Database Function

```sql
-- Test: Find documents expiring in 3 days
SELECT * FROM get_expiring_documents(3);

-- Test: Find documents expiring in 10 days
SELECT * FROM get_expiring_documents(10);
```

### Test 2: Check Notification Tracking

```sql
-- See all notifications sent
SELECT * FROM document_expiry_notifications 
ORDER BY sent_at DESC 
LIMIT 10;
```

### Test 3: Manual Function Test

1. Go to Edge Functions → document-expiry-notifications
2. Click "Invoke Function"
3. Check logs for success

### Test 4: Create Test Data

```sql
-- Create a test document expiring in 3 days
INSERT INTO vehicle_documents (
  vehicle_number,
  document_type,
  expiry_date,
  status,
  document_number
) VALUES (
  'TEST-VEHICLE-001',           -- Use an actual vehicle number from your database
  'INSURANCE',                  -- Document type
  CURRENT_DATE + INTERVAL '3 days',  -- Expires in 3 days
  'Active',                      -- Status
  'TEST-DOC-123'                 -- Document number
);

-- Now test the function - it should find this document!
```

---

## 🔍 Troubleshooting

### Problem: "Gmail authentication failed"

**Solution:**
- Double-check Gmail app password (no spaces!)
- Make sure 2-Step Verification is enabled
- Regenerate app password if needed

### Problem: "Function not found"

**Solution:**
- Make sure function is deployed
- Check function name matches exactly
- Verify in Edge Functions dashboard

### Problem: "No documents found"

**Solution:**
- Check that you have documents with expiry dates
- Verify documents have status 'Active' or 'Expiring Soon'
- Check that expiry dates are in the future

### Problem: "Duplicate emails sent"

**Solution:**
- Check that `document_expiry_notifications` table exists
- Verify migration was run successfully
- Check function logs for errors

### Problem: "pg_cron not working"

**Solution:**
- Verify pg_cron extension is enabled: `CREATE EXTENSION IF NOT EXISTS pg_cron;`
- Check job exists: `SELECT * FROM cron.job;`
- Check job history: `SELECT * FROM cron.job_run_details ORDER BY start_time DESC;`

---

## 📊 Monitoring

### Check Function Logs

1. Go to Edge Functions → document-expiry-notifications
2. Click "Logs" tab
3. See when function ran and what happened

### Check Notification History

```sql
-- See all notifications sent in last 7 days
SELECT 
  notification_type,
  COUNT(*) as count,
  DATE(sent_at) as date
FROM document_expiry_notifications
WHERE sent_at >= NOW() - INTERVAL '7 days'
GROUP BY notification_type, DATE(sent_at)
ORDER BY date DESC, notification_type;
```

### Check Scheduled Jobs

```sql
-- See all scheduled jobs
SELECT 
  jobid,
  schedule,
  command,
  nodename,
  nodeport,
  active
FROM cron.job;
```

---

## 🎉 Success!

If everything is set up correctly:

✅ Function runs daily at 9 AM  
✅ Finds expiring documents  
✅ Sends Gmail notifications  
✅ Prevents duplicate emails  
✅ Tracks all notifications  

**You're done!** 🎊

---

## 📚 Next Steps (Optional Enhancements)

1. **Add more notification types** (daily reminders, etc.)
2. **Customize email templates** (make them prettier)
3. **Add SMS notifications** (using Twilio)
4. **Add Slack notifications** (for team alerts)
5. **Create dashboard** (show expiring documents in UI)

---

## 🆘 Need Help?

If you get stuck:
1. Check the logs (Edge Functions → Logs)
2. Check database (SQL Editor → run test queries)
3. Verify environment variables are set
4. Review this guide step by step

Good luck! 🚀
