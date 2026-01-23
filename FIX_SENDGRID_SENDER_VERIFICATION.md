# Fix SendGrid Sender Verification Error (403)

## Problem
You're getting this error:
```
403 {"errors":[{"message":"The from address does not match a verified Sender Identity. Mail cannot be sent until this error is resolved."}]}
```

This means your sender email (`ops.twilight@gmail.com`) needs to be **verified** in SendGrid.

---

## Solution: Verify Sender Email in SendGrid

### Step 1: Go to SendGrid Sender Authentication

1. **Go to SendGrid Dashboard**
   - Visit: https://app.sendgrid.com
   - Log in with your SendGrid account

2. **Navigate to Sender Authentication**
   - Click **Settings** (gear icon) in the left sidebar
   - Click **Sender Authentication**
   - Click **Single Sender Verification** (or "Verify a Single Sender")

---

### Step 2: Create and Verify a Sender

1. **Click "Create a Sender"**
   - You'll see a form to fill out

2. **Fill in the Sender Information**
   - **From Email Address**: `ops.twilight@gmail.com`
   - **From Name**: `Twilight FleetZen` (or any name you prefer)
   - **Reply To**: `ops.twilight@gmail.com` (same as from email)
   - **Address**: Your business address (required)
   - **City**: Your city
   - **State/Region**: Your state/region
   - **Country**: Your country
   - **ZIP Code**: Your ZIP code

3. **Click "Create"**

---

### Step 3: Verify Your Email

1. **Check Your Email Inbox**
   - SendGrid will send a verification email to `ops.twilight@gmail.com`
   - **Subject**: "Verify your Single Sender email address"
   - **From**: SendGrid

2. **Click the Verification Link**
   - Open the email
   - Click the verification link in the email
   - This will verify your sender identity

3. **Wait for Verification**
   - It may take a few minutes for SendGrid to process the verification
   - You'll see a green checkmark in SendGrid dashboard when verified

---

### Step 4: Test the Function Again

1. **Go to Supabase Dashboard**
   - Navigate to **Edge Functions**
   - Find `document-expiry-notifications`
   - Click **Invoke Function**
   - Click **Invoke**

2. **Check the Logs**
   - Look for: `✅ Email sent successfully via SendGrid!`
   - If you still see errors, check the error message

3. **Check Your Email**
   - Check `raghudasaridev@gmail.com` inbox
   - Also check **Spam/Junk** folder

---

## Alternative: Use Domain Authentication (Recommended for Production)

If you want better deliverability and don't want to verify individual emails:

1. **Go to Domain Authentication**
   - SendGrid Dashboard → **Settings** → **Sender Authentication**
   - Click **Domain Authentication**

2. **Add Your Domain**
   - Enter your domain (e.g., `twilight.com`)
   - Follow the DNS setup instructions
   - Add the required DNS records to your domain

3. **Verify Domain**
   - Once DNS records are added, SendGrid will verify your domain
   - After verification, you can send from any email on that domain

**Note**: This requires you to own a domain and have access to DNS settings.

---

## Quick Checklist

- [ ] Logged into SendGrid: https://app.sendgrid.com
- [ ] Went to Settings → Sender Authentication → Single Sender Verification
- [ ] Created a sender with email: `ops.twilight@gmail.com`
- [ ] Filled in all required information (address, city, etc.)
- [ ] Checked email inbox for verification email
- [ ] Clicked verification link in email
- [ ] Waited for verification to complete (green checkmark in SendGrid)
- [ ] Tested the Edge Function again
- [ ] Checked email inbox (and spam folder)

---

## Still Having Issues?

### Issue: Verification Email Not Received

1. **Check Spam Folder**
   - The verification email might be in spam/junk

2. **Resend Verification Email**
   - Go to SendGrid → Sender Authentication
   - Find your sender
   - Click "Resend Verification Email"

3. **Check Email Address**
   - Make sure `ops.twilight@gmail.com` is correct
   - Make sure you have access to that email inbox

---

### Issue: Still Getting 403 Error After Verification

1. **Wait a Few Minutes**
   - Verification can take 5-10 minutes to propagate

2. **Check Sender Status**
   - Go to SendGrid → Sender Authentication
   - Make sure your sender shows as "Verified" (green checkmark)

3. **Check API Key Permissions**
   - Go to SendGrid → Settings → API Keys
   - Make sure your API key has "Mail Send" permission

4. **Try Creating a New Sender**
   - Sometimes deleting and recreating helps
   - Make sure to verify the new one

---

## Why This Happens

SendGrid requires sender verification to:
- **Prevent spam**: Ensures emails are sent from legitimate sources
- **Improve deliverability**: Verified senders have better email delivery rates
- **Comply with email regulations**: Required by email service providers

---

## Need Help?

If you're still stuck:
1. Check SendGrid Activity page: https://app.sendgrid.com/activity
2. Check Supabase Edge Functions logs for detailed error messages
3. Make sure your SendGrid account is active and not suspended
4. Verify you're using the correct email address in `GMAIL_USER` secret

---

## Summary

**The fix**: Verify `ops.twilight@gmail.com` as a Sender Identity in SendGrid.

**Steps**:
1. Go to https://app.sendgrid.com/settings/sender_auth/senders/new
2. Create a sender with `ops.twilight@gmail.com`
3. Verify the email address (check inbox for verification email)
4. Test the function again

Once verified, your emails should send successfully! ✅
