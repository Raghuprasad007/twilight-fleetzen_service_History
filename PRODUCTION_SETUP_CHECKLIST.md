# 🚀 Production Setup Checklist

**Complete checklist to set up document expiry notifications in your PRODUCTION account.**

---

## ✅ What You've Already Done

- [x] Added Edge Function (`document-expiry-notifications`)
- [x] Run SQL migration (`20250115000000_create_document_expiry_notifications.sql`)

---

## 📋 Next Steps for Production

### Step 1: Set Up Environment Secrets ⚠️ IMPORTANT

**Go to:** Supabase Dashboard → Settings → Edge Functions → Secrets

**Add these secrets:**

1. **GMAIL_USER**
   - Name: `GMAIL_USER`
   - Value: `ops.twilight@gmail.com`
   - Click "Save"

2. **GMAIL_APP_PASSWORD**
   - Name: `GMAIL_APP_PASSWORD`
   - Value: Your 16-character Gmail app password (no spaces)
   - ⚠️ Get it from: https://myaccount.google.com/apppasswords
   - Click "Save"

3. **SENDGRID_API_KEY**
   - Name: `SENDGRID_API_KEY`
   - Value: Your SendGrid API key
   - ⚠️ Get it from: https://app.sendgrid.com/settings/api_keys
   - Click "Save"

4. **NOTIFICATION_EMAIL** (Optional but recommended)
   - Name: `NOTIFICATION_EMAIL`
   - Value: `ops.twilight@gmail.com` (or where you want to receive notifications)
   - Click "Save"

5. **ENVIRONMENT** (Optional - for production, you can skip this)
   - Name: `ENVIRONMENT`
   - Value: `production` (or leave empty)
   - This is optional - only add if you want to distinguish environments

---

### Step 2: Verify Your Gmail App Password

**If you don't have a Gmail App Password yet:**

1. Go to: https://myaccount.google.com/apppasswords
2. Make sure 2-Step Verification is enabled
3. Select App: "Mail"
4. Select Device: "Other (Custom name)"
5. Enter Name: `Twilight FleetZen - Production`
6. Click "Generate"
7. Copy the 16-character password (remove spaces)
8. Save it securely
9. Add it to Supabase secrets as `GMAIL_APP_PASSWORD`

---

### Step 3: Test the Function Manually

**Before scheduling, test it works:**

1. Go to **Edge Functions** → `document-expiry-notifications`
2. Click **"Invoke Function"** (or "Test" tab)
3. Request Body: `{}`
4. Click **"Invoke"** or "Send Request"
5. **Check the logs:**
   - Should see: `🚀 Document Expiry Notification Function Started`
   - Should see: `📧 Emails will be sent TO: ops.twilight@gmail.com`
   - Should see: `✅ Email sent successfully via SendGrid!`
   - Should see: `✅ FUNCTION COMPLETED SUCCESSFULLY`
6. **Check your email inbox:**
   - Go to `ops.twilight@gmail.com`
   - Check inbox and spam folder
   - You should receive emails if there are documents expiring

**Expected Results:**
- ✅ Function runs without errors
- ✅ Emails are sent successfully
- ✅ Emails received in inbox (check spam if not in inbox)
- ✅ Email format looks correct (tables, dates formatted properly)

---

### Step 4: Set Up Automatic Scheduling

**To run automatically every day at 9 AM:**

1. Go to **SQL Editor** in Supabase Dashboard
2. Click **"New Query"**
3. Open file: `supabase/migrations/20250115000001_setup_pg_cron_schedule.sql`
4. **Copy ALL contents**
5. **Before pasting, find these values:**

   **Value 1: Project URL**
   - Go to: Settings → API
   - Find "Project URL"
   - Copy it (e.g., `https://fpmfqdhyfclwtpqhhhtp.supabase.co`)

   **Value 2: Service Role Key**
   - Still in Settings → API
   - Find "service_role" key (under "Project API keys")
   - Click "Reveal" to see it
   - Copy the ENTIRE key (it's very long!)
   - ⚠️ Keep this secret - never share it!

6. **Edit the SQL:**
   - Find: `project_url TEXT := 'https://fpmfqdhyfclwtpqhhhtp.supabase.co';`
   - Replace with your Project URL
   - Find: `service_role_key TEXT := 'eyJhbGc...';`
   - Replace with your Service Role Key

7. **Paste the edited SQL** into SQL Editor
8. **Click "Run"**
9. **Verify it's scheduled:**
   ```sql
   SELECT * FROM cron.job;
   ```
   You should see a job named `document-expiry-daily-check`

---

## ✅ Production Setup Checklist

Use this checklist to ensure everything is set up:

- [ ] **Secrets Configured:**
  - [ ] `GMAIL_USER` = `ops.twilight@gmail.com`
  - [ ] `GMAIL_APP_PASSWORD` = (16-character password, no spaces)
  - [ ] `SENDGRID_API_KEY` = (Your SendGrid API key)
  - [ ] `NOTIFICATION_EMAIL` = `ops.twilight@gmail.com` (optional)

- [ ] **Function Tested:**
  - [ ] Function invoked successfully
  - [ ] No errors in logs
  - [ ] Emails received (check spam if needed)
  - [ ] Email format looks correct

- [ ] **Automatic Scheduling:**
  - [ ] pg_cron schedule created
  - [ ] Job verified in `cron.job` table
  - [ ] Schedule set to daily at 9 AM

- [ ] **Production Ready:**
  - [ ] All secrets configured correctly
  - [ ] Function tested and working
  - [ ] Automatic scheduling active
  - [ ] Ready for daily automated notifications

---

## 🎯 What Happens Now

**Once set up, the system will:**

- ✅ **Run automatically** every day at 9 AM
- ✅ **Check for documents** expiring in:
  - 1 day (critical)
  - 3 days (urgent)
  - 7 days (weekly)
  - 10 days
  - 30 days (monthly)
  - Already expired
- ✅ **Send grouped emails** (one email per notification type)
- ✅ **Prevent duplicates** (won't send same notification twice in one day)
- ✅ **Track all notifications** in the database

---

## 📊 Monitor Your System

### Check Function Logs:
- Edge Functions → `document-expiry-notifications` → Logs
- See when it ran and what happened

### Check Notification History:
```sql
SELECT * FROM document_expiry_notifications 
ORDER BY sent_at DESC 
LIMIT 10;
```

### Check Scheduled Jobs:
```sql
SELECT * FROM cron.job;
```

### View Job Execution History:
```sql
SELECT * FROM cron.job_run_details 
ORDER BY start_time DESC 
LIMIT 10;
```

---

## 🆘 Troubleshooting

### Issue: Emails not sending

**Solutions:**
1. Check all secrets are set correctly
2. Verify `GMAIL_APP_PASSWORD` has no spaces (16 characters exactly)
3. Check SendGrid API key is valid
4. Check spam folder
5. Review function logs for specific errors

### Issue: Function errors

**Solutions:**
1. Check logs for specific error messages
2. Verify secrets are spelled correctly (case-sensitive)
3. Make sure Gmail app password is correct
4. Verify SendGrid API key is active

### Issue: No emails received

**Solutions:**
1. Check spam/junk folder
2. Verify `NOTIFICATION_EMAIL` secret is set correctly
3. Check SendGrid Activity page: https://app.sendgrid.com/activity
4. Verify there are documents expiring (check database)

### Issue: Duplicate emails

**Solutions:**
- The system prevents duplicates automatically
- If you see duplicates, check the `document_expiry_notifications` table
- Each notification type should only be sent once per day

---

## 🔄 Reset Notifications (If Needed)

**To clear notification history and allow resending:**

```sql
-- Clear all notification records
DELETE FROM public.document_expiry_notifications;
```

**⚠️ Warning:** This will allow the function to resend notifications that were already sent today.

---

## ✅ Success Criteria

Your production setup is complete when:

- ✅ All secrets are configured
- ✅ Function runs without errors
- ✅ Emails are received successfully
- ✅ Automatic scheduling is active
- ✅ System runs daily at 9 AM
- ✅ Notifications are tracked in database

---

## 🎉 Congratulations!

Your document expiry notification system is now set up in production!

**The system will:**
- Run automatically every day
- Send notifications for expiring documents
- Prevent duplicate emails
- Track all notifications

**Monitor it regularly** to ensure it's working correctly!

---

## 📞 Need Help?

If you encounter any issues:
1. Check the function logs
2. Review error messages
3. Verify all secrets are set correctly
4. Check the troubleshooting section above

**Ready to proceed?** Start with Step 1 (Set Up Environment Secrets)!
