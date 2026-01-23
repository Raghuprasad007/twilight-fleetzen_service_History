# 🚀 Step-by-Step Setup - Let's Build This Together!

Follow these steps in order. I'll guide you through each one.

---

## ✅ Step 1: Get Gmail App Password

**Why?** Gmail needs a special password (not your regular password) for security.

### Instructions:

1. **Go to Google Account**: https://myaccount.google.com/
2. **Click "Security"** (left sidebar)
3. **Enable 2-Step Verification** (if not already enabled)
   - This is REQUIRED - you can't create app passwords without it
   - Follow Google's instructions to set it up
4. **Go to App Passwords**:
   - Scroll down to "App Passwords" section
   - OR go directly: https://myaccount.google.com/apppasswords
5. **Create New App Password**:
   - Select app: Choose "Mail"
   - Select device: Choose "Other (Custom name)"
   - Enter name: `Twilight FleetZen`
   - Click "Generate"
6. **Copy the Password**:
   - You'll see a 16-character password like: `abcd efgh ijkl mnop`
   - **Remove the spaces**: `abcdefghijklmnop`
   - **SAVE THIS SOMEWHERE SAFE** - you'll need it in Step 3!
   - ⚠️ You can only see it once!

### ✅ Checkpoint:
- [ ] I have 2-Step Verification enabled
- [ ] I created an App Password
- [ ] I saved the 16-character password (no spaces)

**Once you have the password, let me know and we'll move to Step 2!**

---

## ✅ Step 2: Run Database Migration

**What this does**: Creates the tables and functions in your database.

### Instructions:

1. **Open Supabase Dashboard**: https://supabase.com/dashboard
2. **Select your project** (the one with project_id: fpmfqdhyfclwtpqhhhtp)
3. **Click "SQL Editor"** (left sidebar, under "Database")
4. **Click "New Query"** button (top right)
5. **Open the migration file**:
   - File location: `supabase/migrations/20250115000000_create_document_expiry_notifications.sql`
   - Copy ALL the contents (Ctrl+A, then Ctrl+C)
6. **Paste into SQL Editor** (Ctrl+V)
7. **Click "Run"** button (or press Ctrl+Enter)
8. **Check the result**:
   - Should see: "Success. No rows returned"
   - If you see errors, let me know!

### What Just Happened?

You just created:
- ✅ `document_expiry_notifications` table (tracks sent emails)
- ✅ `get_expiring_documents()` function (finds expiring documents)
- ✅ Helper functions for checking and recording notifications

### ✅ Checkpoint:
- [ ] I ran the SQL migration
- [ ] I saw "Success. No rows returned"
- [ ] No errors appeared

**Once done, let me know and we'll move to Step 3!**

---

## ✅ Step 3: Set Environment Variables

**What this does**: Stores your Gmail credentials securely (like a password manager).

### Instructions:

1. **In Supabase Dashboard**, go to **"Settings"** (gear icon, bottom left)
2. **Click "Edge Functions"** (left sidebar)
3. **Scroll down to "Secrets"** section
4. **Add each secret** (click "Add new secret" for each):

   **Secret 1: GMAIL_USER**
   - Name: `GMAIL_USER`
   - Value: Your Gmail address (e.g., `ops.twilight@gmail.com`)
   - Click "Save"

   **Secret 2: GMAIL_APP_PASSWORD**
   - Name: `GMAIL_APP_PASSWORD`
   - Value: The 16-character password from Step 1 (NO SPACES!)
   - Click "Save"

   **Secret 3: NOTIFICATION_EMAIL** (Optional)
   - Name: `NOTIFICATION_EMAIL`
   - Value: Email where notifications should be sent (defaults to GMAIL_USER if not set)
   - Example: `fleetmanager@company.com`
   - Click "Save"

### ✅ Checkpoint:
- [ ] I added GMAIL_USER
- [ ] I added GMAIL_APP_PASSWORD (16 characters, no spaces)
- [ ] I added NOTIFICATION_EMAIL (optional)

**Once done, let me know and we'll move to Step 4!**

---

## ✅ Step 4: Deploy Edge Function

**What this does**: Uploads our function code to Supabase.

### Instructions:

#### Option A: Using Supabase Dashboard (Easier)

1. **Go to "Edge Functions"** (left sidebar)
2. **Click "Create a new function"** button
3. **Function name**: `document-expiry-notifications`
   - Must match exactly (lowercase, with hyphens)
4. **Open the function file**:
   - File location: `supabase/functions/document-expiry-notifications/index.ts`
   - Copy ALL the contents (Ctrl+A, then Ctrl+C)
5. **Paste into the editor** in Supabase dashboard
6. **Click "Deploy"** button
7. **Wait for deployment** (should see "Function deployed successfully")

#### Option B: Using Supabase CLI (If you have it installed)

```bash
cd twilight-fleetzen-main
supabase functions deploy document-expiry-notifications
```

### ✅ Checkpoint:
- [ ] Function is deployed
- [ ] I see "Function deployed successfully"
- [ ] Function appears in the Edge Functions list

**Once done, let me know and we'll move to Step 5!**

---

## ✅ Step 5: Test the Function Manually

**What this does**: Makes sure everything works before scheduling it.

### Instructions:

1. **Go to "Edge Functions"** in Supabase dashboard
2. **Click on "document-expiry-notifications"**
3. **Click "Invoke Function"** button (top right)
4. **Click "Invoke"** button
5. **Check the logs** (should appear below):
   - Look for: "🚀 Document Expiry Notification Function Started"
   - Look for: "Checking for documents expiring in X days..."
   - Look for: "✅ FUNCTION COMPLETED SUCCESSFULLY"

### What to Expect:

**If you have documents expiring soon:**
- You'll see emails being sent
- Logs will show: "📧 Email sent to..."

**If you don't have documents expiring:**
- Logs will show: "✅ No documents expiring in X days"
- This is normal! The function still works.

**If you see errors:**
- Check that environment variables are set (Step 3)
- Check that Gmail app password is correct
- Let me know what error you see!

### ✅ Checkpoint:
- [ ] I invoked the function
- [ ] I see logs showing it ran
- [ ] No errors appeared (or I noted the errors)

**Once done, let me know and we'll move to Step 6!**

---

## ✅ Step 6: Set Up Automatic Scheduling

**What this does**: Makes the function run automatically every day at 9 AM.

### Instructions:

1. **Go to "SQL Editor"** in Supabase dashboard
2. **Click "New Query"**
3. **Open the scheduling file**:
   - File location: `supabase/migrations/20250115000001_setup_pg_cron_schedule.sql`
   - Copy ALL the contents
4. **Before pasting, you need to find 2 values:**

   **Value 1: Project URL**
   - Go to Settings → API
   - Find "Project URL"
   - Copy it (e.g., `https://fpmfqdhyfclwtpqhhhtp.supabase.co`)

   **Value 2: Service Role Key**
   - Still in Settings → API
   - Find "service_role" key (under "Project API keys")
   - Click "Reveal" to see it
   - Copy the ENTIRE key (it's very long!)
   - ⚠️ Keep this secret - never share it!

5. **Edit the SQL**:
   - Find: `'https://YOUR_PROJECT_ID.supabase.co'`
   - Replace with your Project URL
   - Find: `'YOUR_SERVICE_ROLE_KEY'`
   - Replace with your Service Role Key
6. **Paste the edited SQL** into SQL Editor
7. **Click "Run"**
8. **Check for success**: Should see a message about scheduling

### Verify It's Scheduled:

Run this query in SQL Editor:

```sql
SELECT * FROM cron.job;
```

You should see your job listed!

### ✅ Checkpoint:
- [ ] I found my Project URL
- [ ] I found my Service Role Key
- [ ] I replaced both values in the SQL
- [ ] I ran the SQL
- [ ] I verified the job is scheduled

**Once done, you're finished! 🎉**

---

## 🎉 Congratulations!

Your automated email notification system is now set up and running!

### What Happens Now:

- ✅ Every day at 9 AM, the function runs automatically
- ✅ It finds documents expiring in 3, 10, 30 days
- ✅ It sends Gmail notifications
- ✅ It prevents duplicate emails
- ✅ It tracks all notifications

### How to Monitor:

1. **Check Function Logs**:
   - Edge Functions → document-expiry-notifications → Logs
   - See when it ran and what happened

2. **Check Notification History**:
   ```sql
   SELECT * FROM document_expiry_notifications 
   ORDER BY sent_at DESC 
   LIMIT 10;
   ```

3. **Check Scheduled Jobs**:
   ```sql
   SELECT * FROM cron.job;
   ```

---

## 🆘 Need Help?

If you get stuck at any step:
1. Let me know which step you're on
2. Share any error messages you see
3. I'll help you troubleshoot!

**Ready to start? Begin with Step 1!** 🚀
