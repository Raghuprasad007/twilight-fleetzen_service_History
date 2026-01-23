# 🧪 Staging Setup with Different Gmail Account

**Guide to set up document expiry notifications in your second Supabase account using a different Gmail account for testing.**

---

## 🎯 What We'll Do

1. Set up the second Supabase project (staging)
2. Configure a different Gmail account for sending/receiving
3. Deploy the Edge Function
4. Test with the new Gmail account

---

## ✅ Step 1: Prepare Your Test Gmail Account

### Create/Use a Different Gmail Account

**Option A: Use Existing Gmail Account**
- Use a different Gmail account (e.g., `your-test-email@gmail.com`)
- Make sure you have access to this account

**Option B: Create New Gmail Account** (Recommended)
- Create a new Gmail account specifically for testing
- Example: `twilight-test@gmail.com` or `fleetzen-staging@gmail.com`

### Get Gmail App Password

1. **Go to Google Account**: https://myaccount.google.com/
2. **Sign in with your TEST Gmail account** (not the production one)
3. **Enable 2-Step Verification** (if not already enabled)
4. **Go to App Passwords**: https://myaccount.google.com/apppasswords
5. **Create New App Password**:
   - Select app: "Mail"
   - Select device: "Other (Custom name)"
   - Enter name: `Twilight FleetZen - Staging`
   - Click "Generate"
6. **Copy the 16-character password** (remove spaces)
   - Example: `abcd efgh ijkl mnop` → `abcdefghijklmnop`
   - ⚠️ **SAVE THIS** - you'll need it in Step 3!

### ✅ Checkpoint:
- [ ] Test Gmail account ready
- [ ] 2-Step Verification enabled
- [ ] App Password created and saved

---

## ✅ Step 2: Set Up SendGrid for Test Gmail (Optional)

**If you want to use SendGrid with the test Gmail:**

1. **Go to SendGrid Dashboard**: https://app.sendgrid.com/
2. **Settings → Sender Authentication**
3. **Add Single Sender** (or use existing):
   - Email: Your test Gmail address (e.g., `your-test-email@gmail.com`)
   - Name: `Twilight FleetZen - Staging`
   - Click "Create"
4. **Verify the email** (check inbox and click verification link)
5. **Note**: SendGrid allows sending from Gmail without domain verification, so this step is optional

**OR** you can use the same SendGrid API key from production (it supports multiple sender addresses).

### ✅ Checkpoint:
- [ ] SendGrid configured (optional)
- [ ] Test Gmail address added to SendGrid (if using SendGrid)

---

## ✅ Step 3: Set Up Second Supabase Project

### Instructions:

1. **Log in to your second Supabase account**
2. **Select or create a project**:
   - If you already have a project, select it
   - If not, create a new one: "New Project" → Name it (e.g., `Twilight FleetZen - Staging`)
3. **Save these values**:
   - **Project URL**: Settings → API → Project URL
     - Example: `https://xxxxx.supabase.co`
   - **Service Role Key**: Settings → API → service_role key (click "Reveal")
     - ⚠️ Keep this secret!

### ✅ Checkpoint:
- [ ] Second Supabase project ready
- [ ] Project URL saved
- [ ] Service Role Key saved

---

## ✅ Step 4: Run Database Migrations

### Instructions:

1. **In your second Supabase project**, go to **SQL Editor**
2. **Click "New Query"**
3. **Run Migration 1**:
   - Open: `supabase/migrations/20250115000000_create_document_expiry_notifications.sql`
   - Copy ALL contents (Ctrl+A, Ctrl+C)
   - Paste into SQL Editor
   - Click "Run"
   - ✅ Should see: "Success. No rows returned"

4. **Run Staging Setup** (creates test data):
   - Open: `supabase/migrations/20250120000000_staging_setup.sql`
   - Copy ALL contents
   - Paste into SQL Editor
   - Click "Run"
   - ✅ Should see: "Success. No rows returned"

### Verify Test Data:

Run this query to see test documents:

```sql
SELECT 
  vehicle_number,
  document_type,
  expiry_date,
  (expiry_date - CURRENT_DATE) as days_until_expiry
FROM public.vehicle_documents
WHERE vehicle_number IN ('TEST-001', 'TEST-002')
ORDER BY expiry_date ASC;
```

You should see test documents with various expiry dates.

### ✅ Checkpoint:
- [ ] Migration 1 ran successfully
- [ ] Staging setup SQL ran successfully
- [ ] Test data verified

---

## ✅ Step 5: Set Up Environment Secrets

**This is where you configure the DIFFERENT Gmail account!**

### Instructions:

1. **In your second Supabase project**, go to **Settings** → **Edge Functions** → **Secrets**
2. **Add each secret**:

   **Secret 1: GMAIL_USER**
   - Name: `GMAIL_USER`
   - Value: **Your TEST Gmail address** (e.g., `your-test-email@gmail.com`)
   - ⚠️ **This is different from production!**
   - Click "Save"

   **Secret 2: GMAIL_APP_PASSWORD**
   - Name: `GMAIL_APP_PASSWORD`
   - Value: **The app password from your TEST Gmail account** (16 characters, no spaces)
   - ⚠️ **This is from the test Gmail, not production!**
   - Click "Save"

   **Secret 3: SENDGRID_API_KEY**
   - Name: `SENDGRID_API_KEY`
   - Value: Your SendGrid API key (can be same as production)
   - Click "Save"

   **Secret 4: NOTIFICATION_EMAIL**
   - Name: `NOTIFICATION_EMAIL`
   - Value: **Where to send notifications** (can be same test Gmail or different)
   - Example: `your-test-email@gmail.com` or `your-personal-email@gmail.com`
   - Click "Save"

   **Secret 5: ENVIRONMENT** (Important!)
   - Name: `ENVIRONMENT`
   - Value: `staging`
   - This adds `[STAGING]` prefix to email subjects
   - Click "Save"

### ⚠️ Important Notes:

- **GMAIL_USER**: Use your TEST Gmail account (different from production)
- **GMAIL_APP_PASSWORD**: Use the app password from your TEST Gmail account
- **NOTIFICATION_EMAIL**: Where you want to receive test emails (can be any email)
- **ENVIRONMENT**: Set to `staging` to distinguish from production emails

### ✅ Checkpoint:
- [ ] GMAIL_USER = Test Gmail address
- [ ] GMAIL_APP_PASSWORD = Test Gmail app password
- [ ] SENDGRID_API_KEY = Your SendGrid key
- [ ] NOTIFICATION_EMAIL = Where to receive emails
- [ ] ENVIRONMENT = staging

---

## ✅ Step 6: Deploy Edge Function

### Instructions:

1. **In your second Supabase project**, go to **Edge Functions**
2. **Click "Create a new function"**
3. **Function name**: `document-expiry-notifications`
   - Must match exactly (lowercase, with hyphens)
4. **Open the function file**:
   - File: `supabase/functions/document-expiry-notifications/index.ts`
   - Copy ALL contents (Ctrl+A, Ctrl+C)
5. **Paste into Supabase editor**
6. **Click "Deploy"**
7. **Wait for deployment** (should see "Function deployed successfully")

### ✅ Checkpoint:
- [ ] Function deployed successfully
- [ ] No deployment errors
- [ ] Function appears in Edge Functions list

---

## ✅ Step 7: Test the Function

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
   📧 Emails will be sent FROM: your-test-email@gmail.com
   🔍 Checking for documents expiring in 1 days...
   📋 Found X document(s) expiring in 1 days
   📧 Sending email to: your-test-email@gmail.com
   ✅ Email sent successfully via SendGrid!
   ```

6. **Check your email inbox** (the one set in `NOTIFICATION_EMAIL`):
   - You should receive emails with `[STAGING]` prefix
   - Emails will be FROM your test Gmail account
   - Verify tables look correct
   - Verify dates formatted as "DD Month YYYY"

### What You Should See:

- ✅ Emails with subject: `[STAGING] Vehicle Documents Expiring in X Days`
- ✅ Emails FROM: Your test Gmail address
- ✅ Emails TO: Your notification email address
- ✅ Properly formatted tables
- ✅ Red text for expired documents

### ✅ Checkpoint:
- [ ] Function invoked successfully
- [ ] Logs show no errors
- [ ] Emails received in inbox
- [ ] Emails have `[STAGING]` prefix
- [ ] Emails FROM test Gmail account
- [ ] Email format looks correct

---

## 🔄 Reset and Test Again

To test multiple times, run this SQL:

```sql
-- Clear notification history (allows resending)
DELETE FROM public.document_expiry_notifications;

-- Update test document dates to trigger notifications
UPDATE public.vehicle_documents 
SET expiry_date = CURRENT_DATE + INTERVAL '1 day'
WHERE vehicle_number = 'TEST-001' AND document_type = 'INSURANCE';

UPDATE public.vehicle_documents 
SET expiry_date = CURRENT_DATE + INTERVAL '7 days'
WHERE vehicle_number = 'TEST-001' AND document_type = 'TAX';

UPDATE public.vehicle_documents 
SET expiry_date = CURRENT_DATE - INTERVAL '5 days'
WHERE vehicle_number = 'TEST-001' AND document_type = 'LICENSE';
```

Then invoke the function again.

---

## 📊 Comparison: Production vs Staging

| Feature | Production | Staging (Your Second Account) |
|---------|------------|-------------------------------|
| **Supabase Project** | Main project | Second Supabase account project |
| **Gmail Account** | `ops.twilight@gmail.com` | Your test Gmail account |
| **Email Subject** | `Vehicle Documents Expiring...` | `[STAGING] Vehicle Documents Expiring...` |
| **Notification Email** | `ops.twilight@gmail.com` | Your test notification email |
| **Purpose** | Live production | Testing and validation |

---

## 🆘 Troubleshooting

### Issue: No emails received

**Solutions:**
1. Check spam/junk folder
2. Verify `NOTIFICATION_EMAIL` secret is set correctly
3. Verify `GMAIL_USER` is your test Gmail address
4. Check SendGrid dashboard: https://app.sendgrid.com/activity
5. Verify Gmail app password is correct (16 characters, no spaces)

### Issue: Wrong email address sending

**Solutions:**
1. Verify `GMAIL_USER` secret matches your test Gmail account
2. Verify `GMAIL_APP_PASSWORD` is from the test Gmail account
3. Check SendGrid sender settings

### Issue: Function errors

**Solutions:**
1. Verify all secrets are set (especially `GMAIL_APP_PASSWORD`)
2. Check test data exists: `SELECT * FROM vehicle_documents WHERE vehicle_number LIKE 'TEST-%'`
3. Review function logs for specific error messages

### Issue: No [STAGING] prefix

**Solutions:**
1. Verify `ENVIRONMENT` secret is set to `staging`
2. Redeploy the function after adding the secret

---

## ✅ Final Checklist

Before testing, verify:

- [ ] Test Gmail account created/ready
- [ ] Test Gmail app password created
- [ ] Second Supabase project ready
- [ ] Database migrations run
- [ ] Test data created
- [ ] All secrets configured (with TEST Gmail credentials)
- [ ] Edge Function deployed
- [ ] Function tested successfully
- [ ] Emails received with `[STAGING]` prefix
- [ ] Emails FROM test Gmail account

---

## 🎉 Success!

Your staging environment is now set up with a different Gmail account!

**What You Can Do Now:**
- ✅ Test all notification types
- ✅ Verify email formatting
- ✅ Test edge cases
- ✅ Make changes without affecting production
- ✅ Once satisfied, deploy to production

**Questions?** Let me know if you need help with any step!
