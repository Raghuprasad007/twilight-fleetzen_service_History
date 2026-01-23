# Fix SendGrid API Key Error (401)

## Problem
You're getting this error:
```
401 {"errors":[{"message":"The provided authorization grant is invalid, expired, or revoked"}]}
```

This means your SendGrid API key is **invalid, expired, or revoked**.

---

## Solution: Update Your SendGrid API Key

### Step 1: Get a New SendGrid API Key

1. **Go to SendGrid Dashboard**
   - Visit: https://app.sendgrid.com
   - Log in with your SendGrid account

2. **Navigate to API Keys**
   - Click **Settings** (gear icon) in the left sidebar
   - Click **API Keys**

3. **Create a New API Key**
   - Click **"Create API Key"** button
   - **Name**: `Twilight FleetZen Edge Function` (or any name you prefer)
   - **API Key Permissions**: Select **"Full Access"** (or at minimum, **"Mail Send"**)
   - Click **"Create & View"**

4. **Copy the API Key**
   - ⚠️ **IMPORTANT**: Copy the API key immediately!
   - It starts with `SG.` followed by a long string
   - Example: `SG.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
   - You won't be able to see it again after closing this window

---

### Step 2: Update the Secret in Supabase

1. **Go to Supabase Dashboard**
   - Visit: https://supabase.com/dashboard
   - Select your project: `yzizseitwlbpehhmaope`

2. **Navigate to Edge Functions Secrets**
   - Click **Edge Functions** in the left sidebar
   - Click **Secrets** tab (or go to **Settings** → **Edge Functions** → **Secrets**)

3. **Update SENDGRID_API_KEY**
   - Find `SENDGRID_API_KEY` in the list
   - Click **Edit** (or **Update**)
   - Paste your new API key
   - Click **Save**

   **OR** if it doesn't exist:
   - Click **Add Secret**
   - **Name**: `SENDGRID_API_KEY`
   - **Value**: Paste your new API key
   - Click **Save**

---

### Step 3: Verify Other Secrets Are Set

Make sure these secrets are also set correctly:

- ✅ `SENDGRID_API_KEY` - Your SendGrid API key (starts with `SG.`)
- ✅ `GMAIL_USER` - `ops.twilight@gmail.com` (or your Gmail address)
- ✅ `NOTIFICATION_EMAIL` - `raghudasaridev@gmail.com` (or where you want emails sent)
- ✅ `ENVIRONMENT` - `production` (optional, defaults to production)

---

### Step 4: Test the Function

1. **Go to Edge Functions**
   - Click **Edge Functions** in Supabase Dashboard
   - Find `document-expiry-notifications`
   - Click **Invoke Function**
   - Click **Invoke**

2. **Check the Logs**
   - Look for: `✅ Email sent successfully via SendGrid!`
   - If you see errors, check the error message

3. **Check Your Email**
   - Check `raghudasaridev@gmail.com` inbox
   - Also check **Spam/Junk** folder

---

## Alternative: Check SendGrid Account Status

If you're still having issues:

1. **Check SendGrid Account**
   - Make sure your SendGrid account is active
   - Free tier allows 100 emails/day
   - Check if you've exceeded the limit

2. **Verify Sender Email**
   - Go to SendGrid → **Settings** → **Sender Authentication**
   - Make sure `ops.twilight@gmail.com` is verified (if required)
   - Note: SendGrid allows sending from Gmail without verification, but some accounts may require it

3. **Check API Key Permissions**
   - Go to SendGrid → **Settings** → **API Keys**
   - Make sure your API key has **"Mail Send"** permission enabled

---

## Quick Checklist

- [ ] Got new SendGrid API key from https://app.sendgrid.com/settings/api_keys
- [ ] Copied the API key (starts with `SG.`)
- [ ] Updated `SENDGRID_API_KEY` secret in Supabase Dashboard
- [ ] Verified other secrets are set (`GMAIL_USER`, `NOTIFICATION_EMAIL`)
- [ ] Tested the function by invoking it manually
- [ ] Checked email inbox (and spam folder)

---

## Still Having Issues?

If you're still getting errors:

1. **Double-check the API key format**
   - Should start with `SG.`
   - Should be about 70+ characters long
   - No spaces or extra characters

2. **Try creating a completely new API key**
   - Delete the old one in SendGrid
   - Create a fresh one
   - Update it in Supabase

3. **Check SendGrid Activity Logs**
   - Go to SendGrid → **Activity**
   - See if there are any errors or blocks

4. **Verify SendGrid Account Status**
   - Make sure account is not suspended
   - Check if you've hit rate limits

---

## Need Help?

If you're still stuck, check:
- Supabase Edge Functions logs for detailed error messages
- SendGrid Activity page for delivery status
- Make sure you're using the correct project (`yzizseitwlbpehhmaope`)
