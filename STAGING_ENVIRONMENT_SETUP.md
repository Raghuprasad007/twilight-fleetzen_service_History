# 🧪 Staging Environment Setup Guide

This guide will help you set up a **staging environment** to test the document expiry notification system before deploying to production.

---

## 📋 What is Staging?

**Staging** is a separate environment that mirrors production but is safe for testing. It allows you to:
- ✅ Test changes without affecting production
- ✅ Verify emails are sent correctly
- ✅ Check database functions work properly
- ✅ Ensure everything runs smoothly before going live

---

## 🎯 Overview: What We'll Do

1. **Create a new Supabase project** (staging)
2. **Copy database migrations** to staging
3. **Deploy Edge Function** to staging
4. **Set up environment secrets** in staging
5. **Configure pg_cron** for staging
6. **Test everything** in staging
7. **Document differences** between staging and production

---

## ✅ Step 1: Create Staging Supabase Project

### Instructions:

1. **Go to Supabase Dashboard**: https://supabase.com/dashboard
2. **Click "New Project"** button (top right)
3. **Fill in project details**:
   - **Name**: `Twilight FleetZen - Staging` (or similar)
   - **Database Password**: Create a strong password (save it!)
   - **Region**: Choose the same region as production (for consistency)
   - **Pricing Plan**: Free tier is fine for staging
4. **Click "Create new project"**
5. **Wait for project to initialize** (2-3 minutes)

### ✅ Checkpoint:
- [ ] Staging project created
- [ ] Project URL noted (e.g., `https://xxxxx.supabase.co`)
- [ ] Service role key saved (Settings → API → service_role key)

---

## ✅ Step 2: Copy Database Schema

**What this does**: Sets up the same database structure as production.

### Option A: Copy from Production (If you have access)

1. **In Production Project**:
   - Go to SQL Editor
   - Run: `pg_dump` or export schema (if available)

2. **In Staging Project**:
   - Go to SQL Editor
   - Paste and run the schema

### Option B: Run Migrations Manually (Recommended)

1. **In Staging Project**, go to **SQL Editor**
2. **Run Migration 1**: Copy and paste `supabase/migrations/20250115000000_create_document_expiry_notifications.sql`
3. **Click "Run"**
4. **Verify**: Should see "Success. No rows returned"

### What Just Happened?

You created:
- ✅ `document_expiry_notifications` table
- ✅ `get_expiring_documents()` function
- ✅ `get_expired_documents()` function
- ✅ Helper functions for notifications

### ✅ Checkpoint:
- [ ] Migration 1 ran successfully
- [ ] No errors appeared
- [ ] Tables and functions created

---

## ✅ Step 3: Add Test Data (Optional but Recommended)

**Why?** You need test documents to verify emails are sent correctly.

### Instructions:

1. **Go to Table Editor** → `vehicles` table
2. **Add a test vehicle** (if not exists):
   ```sql
   INSERT INTO public.vehicles (vehicle_number, make_model, status)
   VALUES ('TEST-001', 'Test Vehicle', 'Active')
   ON CONFLICT DO NOTHING;
   ```

3. **Go to Table Editor** → `vehicle_documents` table
4. **Add test documents with different expiry dates**:

   ```sql
   -- Document expiring in 1 day (tomorrow)
   INSERT INTO public.vehicle_documents (
     vehicle_number, document_type, expiry_date, status
   ) VALUES (
     'TEST-001', 'INSURANCE', CURRENT_DATE + INTERVAL '1 day', 'Active'
   );

   -- Document expiring in 7 days
   INSERT INTO public.vehicle_documents (
     vehicle_number, document_type, expiry_date, status
   ) VALUES (
     'TEST-001', 'PERMIT', CURRENT_DATE + INTERVAL '7 days', 'Active'
   );

   -- Document expiring in 30 days
   INSERT INTO public.vehicle_documents (
     vehicle_number, document_type, expiry_date, status
   ) VALUES (
     'TEST-001', 'TAX', CURRENT_DATE + INTERVAL '30 days', 'Active'
   );

   -- Expired document (for testing expired notifications)
   INSERT INTO public.vehicle_documents (
     vehicle_number, document_type, expiry_date, status
   ) VALUES (
     'TEST-001', 'LICENSE', CURRENT_DATE - INTERVAL '5 days', 'Active'
   );
   ```

5. **Verify test data**:
   ```sql
   SELECT vehicle_number, document_type, expiry_date, 
          (expiry_date - CURRENT_DATE) as days_until_expiry
   FROM public.vehicle_documents
   WHERE vehicle_number = 'TEST-001';
   ```

### ✅ Checkpoint:
- [ ] Test vehicle created
- [ ] Test documents added (1 day, 7 days, 30 days, expired)
- [ ] Verified data looks correct

---

## ✅ Step 4: Set Up Environment Secrets

**What this does**: Stores email credentials securely in staging.

### Instructions:

1. **In Staging Project**, go to **Settings** → **Edge Functions** → **Secrets**
2. **Add each secret**:

   **Secret 1: GMAIL_USER**
   - Name: `GMAIL_USER`
   - Value: `ops.twilight@gmail.com` (or your test email)
   - Click "Save"

   **Secret 2: GMAIL_APP_PASSWORD**
   - Name: `GMAIL_APP_PASSWORD`
   - Value: Your Gmail app password (same as production)
   - Click "Save"

   **Secret 3: SENDGRID_API_KEY**
   - Name: `SENDGRID_API_KEY`
   - Value: Your SendGrid API key (same as production)
   - Click "Save"

   **Secret 4: NOTIFICATION_EMAIL** (Optional - for testing)
   - Name: `NOTIFICATION_EMAIL`
   - Value: Your test email (e.g., `your-test-email@gmail.com`)
   - This is where staging emails will be sent
   - Click "Save"

### ⚠️ Important Notes:

- **For Staging**: Consider using a different email address for `NOTIFICATION_EMAIL` so you can distinguish staging emails from production emails
- **Example**: Use `ops.twilight.staging@gmail.com` or add `[STAGING]` prefix in subject (we'll configure this)

### ✅ Checkpoint:
- [ ] GMAIL_USER added
- [ ] GMAIL_APP_PASSWORD added
- [ ] SENDGRID_API_KEY added
- [ ] NOTIFICATION_EMAIL added (optional)

---

## ✅ Step 5: Deploy Edge Function to Staging

**What this does**: Uploads the function code to staging.

### Instructions:

1. **In Staging Project**, go to **Edge Functions**
2. **Click "Create a new function"**
3. **Function name**: `document-expiry-notifications`
4. **Open the function file**:
   - File: `supabase/functions/document-expiry-notifications/index.ts`
   - Copy ALL contents (Ctrl+A, Ctrl+C)
5. **Paste into Supabase editor**
6. **Optional: Add staging identifier** (recommended):

   Find this line (around line 39):
   ```typescript
   const NOTIFICATION_EMAIL = Deno.env.get('NOTIFICATION_EMAIL') || 'ops.twilight@gmail.com'
   ```

   Add staging prefix to subject (around line 100-150, in `createEmailSubject` function):
   ```typescript
   // Add [STAGING] prefix for staging environment
   const STAGING_PREFIX = Deno.env.get('ENVIRONMENT') === 'staging' ? '[STAGING] ' : '';
   ```

   Then modify subject creation:
   ```typescript
   return `${STAGING_PREFIX}Vehicle Documents Expiring in ${days} Day${days !== 1 ? 's' : ''}`;
   ```

   **OR** simply set `NOTIFICATION_EMAIL` to a different test email (easier approach).

7. **Click "Deploy"**
8. **Wait for deployment** (should see "Function deployed successfully")

### ✅ Checkpoint:
- [ ] Function deployed to staging
- [ ] No deployment errors
- [ ] Function appears in Edge Functions list

---

## ✅ Step 6: Test Edge Function Manually

**What this does**: Verifies the function works before scheduling.

### Instructions:

1. **Go to Edge Functions** → `document-expiry-notifications`
2. **Click "Invoke Function"** (or "Test" tab)
3. **Request Body**: `{}`
4. **Click "Invoke"** or "Send Request"
5. **Check the logs**:

   **Expected Output:**
   ```
   🚀 Document Expiry Notification Function Started
   📧 Emails will be sent TO: your-test-email@gmail.com
   🔍 Checking for documents expiring in 1 days...
   📋 Found X document(s) expiring in 1 days
   📧 Sending email to: your-test-email@gmail.com
   ✅ Email sent successfully via SendGrid!
   ✅ FUNCTION COMPLETED SUCCESSFULLY
   ```

6. **Check your email inbox**:
   - You should receive emails for each notification type (1 day, 7 days, 30 days, expired)
   - Verify tables look correct
   - Verify dates are formatted as "DD Month YYYY"
   - Verify expired documents have red text

### Troubleshooting:

**If you see errors:**
- Check secrets are set correctly (Step 4)
- Verify SendGrid API key is valid
- Check test data exists (Step 3)
- Review error messages in logs

**If no emails received:**
- Check spam folder
- Verify `NOTIFICATION_EMAIL` secret is set
- Check SendGrid dashboard for delivery status

### ✅ Checkpoint:
- [ ] Function invoked successfully
- [ ] Logs show no errors
- [ ] Emails received in inbox
- [ ] Email format looks correct

---

## ✅ Step 7: Set Up pg_cron Schedule (Optional for Staging)

**What this does**: Automatically runs the function daily (optional in staging).

### Instructions:

1. **In Staging Project**, go to **SQL Editor**
2. **Click "New Query"**
3. **Open**: `supabase/migrations/20250115000001_setup_pg_cron_schedule.sql`
4. **Copy contents**
5. **Replace values**:
   - `project_url`: Your **staging** project URL
   - `service_role_key`: Your **staging** service role key
6. **Optional: Change schedule for testing**:
   - Change `'0 9 * * *'` to `'*/15 * * * *'` (every 15 minutes for testing)
   - Or `'0 */2 * * *'` (every 2 hours)
   - **Remember to change back to daily** (`'0 9 * * *'`) when done testing!
7. **Paste and run SQL**
8. **Verify schedule**:
   ```sql
   SELECT * FROM cron.job;
   ```

### ⚠️ Important:

- **For Staging**: You might want to schedule it less frequently or manually trigger it
- **For Production**: Use `'0 9 * * *'` (daily at 9 AM)

### ✅ Checkpoint:
- [ ] pg_cron schedule created (or skipped for manual testing)
- [ ] Verified job appears in `cron.job` table

---

## ✅ Step 8: Verify Everything Works

### Test Checklist:

1. **Test 1-Day Notifications**:
   - Create document expiring tomorrow
   - Run function
   - ✅ Should receive email with 1-day notification

2. **Test 7-Day Notifications**:
   - Create document expiring in 7 days
   - Run function
   - ✅ Should receive email with 7-day notification

3. **Test 30-Day Notifications**:
   - Create document expiring in 30 days
   - Run function
   - ✅ Should receive email with 30-day notification

4. **Test Expired Documents**:
   - Create document with past expiry date
   - Run function
   - ✅ Should receive email with red text

5. **Test Duplicate Prevention**:
   - Run function twice in same day
   - ✅ Second run should skip (already sent today)

6. **Test Grouped Emails**:
   - Create multiple documents expiring in 1 day
   - Run function
   - ✅ Should receive ONE email with all documents in a table

### ✅ Checkpoint:
- [ ] All test cases passed
- [ ] Emails look correct
- [ ] No duplicate emails sent
- [ ] Tables formatted correctly

---

## 📊 Staging vs Production Comparison

| Feature | Staging | Production |
|---------|---------|------------|
| **Project** | Separate Supabase project | Main Supabase project |
| **Email Address** | Test email (e.g., `ops.twilight.staging@gmail.com`) | `ops.twilight@gmail.com` |
| **Subject Prefix** | Optional `[STAGING]` prefix | No prefix |
| **Schedule** | Manual or frequent (for testing) | Daily at 9 AM |
| **Test Data** | Test vehicles/documents | Real production data |
| **Purpose** | Testing changes | Live notifications |

---

## 🔄 Deploying Changes: Staging → Production

**Workflow:**

1. **Make changes** in staging
2. **Test thoroughly** in staging
3. **Verify emails** look correct
4. **Once satisfied**, apply same changes to production:
   - Copy updated Edge Function code
   - Run any new migrations
   - Update secrets if needed
   - Test in production

---

## 🧹 Cleanup: Reset Staging for Testing

**To reset staging and test again:**

```sql
-- Clear all notification records
DELETE FROM public.document_expiry_notifications;

-- Clear test documents (optional)
DELETE FROM public.vehicle_documents WHERE vehicle_number = 'TEST-001';

-- Verify cleared
SELECT COUNT(*) FROM public.document_expiry_notifications;
```

---

## 📝 Staging Environment Checklist

Use this checklist when setting up staging:

- [ ] Staging Supabase project created
- [ ] Database migrations run
- [ ] Test data added
- [ ] Environment secrets configured
- [ ] Edge Function deployed
- [ ] Function tested manually
- [ ] Emails received and verified
- [ ] pg_cron scheduled (optional)
- [ ] All test cases passed
- [ ] Ready for ongoing testing

---

## 🆘 Troubleshooting Staging Issues

### Issue: Function not deploying
- **Solution**: Check function name matches exactly (`document-expiry-notifications`)
- **Solution**: Verify code syntax is correct

### Issue: Emails not sending
- **Solution**: Check secrets are set correctly
- **Solution**: Verify SendGrid API key is valid
- **Solution**: Check spam folder

### Issue: Database errors
- **Solution**: Verify migrations ran successfully
- **Solution**: Check test data exists

### Issue: Wrong email address
- **Solution**: Verify `NOTIFICATION_EMAIL` secret is set correctly
- **Solution**: Check function code uses correct environment variable

---

## 🎉 Success!

Your staging environment is now set up and ready for testing!

**Next Steps:**
1. Test all notification types
2. Verify email formatting
3. Test edge cases
4. Once satisfied, deploy to production

**Questions?** Let me know if you need help with any step!
