# Troubleshoot Email Delivery Issues

## Problem: Email Not Received

If you're not receiving emails even though SendGrid shows "202 Accepted" or "Deferred", follow these steps:

---

## Step 1: Check SendGrid Activity Logs

1. **Go to SendGrid Activity Page**
   - Visit: https://app.sendgrid.com/activity
   - Log in to your SendGrid account

2. **Search for Your Email**
   - Search for: `raghudasaridev@gmail.com`
   - Or search by date: Today's date

3. **Check the Status**
   - **Delivered** ✅: Email was sent successfully
     - Check your inbox AND spam folder
     - Check if email was filtered by Gmail
   - **Deferred** ⏳: Email is being retried
     - Wait 15-30 minutes
     - SendGrid will retry automatically
     - Check again later
   - **Bounced** ❌: Email was rejected
     - Click on the event to see the reason
     - Common reasons: Invalid email, mailbox full, etc.
   - **Dropped** 🚫: Email was blocked
     - Click on the event to see the reason
     - Common reasons: Spam filter, blacklist, etc.

---

## Step 2: Check Your Email Inbox

### Gmail Specific Checks:

1. **Check Spam/Junk Folder**
   - Go to Gmail → Spam folder
   - Search for "Weekly Document Expiry Report"

2. **Check All Mail**
   - Go to Gmail → All Mail
   - Search for: `from:raghudasaridev@gmail.com`

3. **Check Filters**
   - Go to Gmail Settings → Filters and Blocked Addresses
   - Make sure emails from `raghudasaridev@gmail.com` aren't being filtered

4. **Check Promotions Tab** (if using Gmail tabs)
   - The email might be in the "Promotions" tab instead of "Primary"

---

## Step 3: Verify SendGrid Configuration

### Check Sender Verification:

1. **Go to Sender Authentication**
   - Visit: https://app.sendgrid.com/settings/sender_auth/senders
   - Find `raghudasaridev@gmail.com`
   - Make sure it shows **"Verified"** with a green checkmark ✅

2. **If Not Verified:**
   - Click on the sender
   - Check if verification email was sent
   - Verify the email address

### Check API Key:

1. **Go to API Keys**
   - Visit: https://app.sendgrid.com/settings/api_keys
   - Make sure your API key is active
   - Make sure it has "Mail Send" permission

---

## Step 4: Check SendGrid Account Limits

1. **Go to Account Overview**
   - Visit: https://app.sendgrid.com/account
   - Check your plan (Free tier: 100 emails/day)

2. **Check Daily Sending Limit**
   - Free tier: 100 emails per day
   - If you've sent many test emails, you might have hit the limit
   - Wait until tomorrow or upgrade your plan

3. **Check Rate Limits**
   - Free tier has rate limits
   - If you sent multiple emails quickly, you might be rate limited
   - Wait 15-30 minutes before trying again

---

## Step 5: Test Email Delivery

### Option 1: Send a Test Email via SendGrid

1. **Go to SendGrid Email API**
   - Visit: https://app.sendgrid.com/guide
   - Or use their test tool

2. **Send a Simple Test Email**
   - From: `raghudasaridev@gmail.com`
   - To: `raghudasaridev@gmail.com`
   - Subject: "Test Email"
   - Body: "This is a test"

3. **Check if Test Email Arrives**
   - If test email arrives: The issue is with the Edge Function
   - If test email doesn't arrive: The issue is with SendGrid configuration

### Option 2: Check Edge Function Logs

1. **Go to Supabase Dashboard**
   - Navigate to Edge Functions → `document-expiry-notifications`
   - Click on "Logs"

2. **Check for Errors**
   - Look for any error messages
   - Check if email was actually sent (202 status)

---

## Step 6: Common Issues and Solutions

### Issue 1: Email in Spam Folder

**Solution:**
- Mark email as "Not Spam" in Gmail
- Add `raghudasaridev@gmail.com` to contacts
- Wait for Gmail to learn it's not spam

### Issue 2: SendGrid Rate Limiting

**Solution:**
- Wait 15-30 minutes
- Don't send multiple test emails quickly
- Check SendGrid Activity for retry status

### Issue 3: Sender Not Verified

**Solution:**
- Verify `raghudasaridev@gmail.com` in SendGrid
- Check verification email in inbox
- Complete verification process

### Issue 4: Gmail Filtering

**Solution:**
- Check Gmail filters
- Check Promotions tab
- Check All Mail folder

### Issue 5: SendGrid Account Issues

**Solution:**
- Check if account is active
- Check if account is suspended
- Verify API key is valid
- Check daily sending limits

---

## Step 7: Verify Email Address

Make sure:
- ✅ `raghudasaridev@gmail.com` is a valid Gmail address
- ✅ You have access to this email inbox
- ✅ Email address is spelled correctly (no typos)
- ✅ Email address is verified in SendGrid

---

## Step 8: Check Supabase Secrets

1. **Go to Supabase Dashboard**
   - Navigate to Edge Functions → Secrets

2. **Verify These Secrets Are Set:**
   - ✅ `SENDGRID_API_KEY` - Your SendGrid API key
   - ✅ `GMAIL_USER` - `raghudasaridev@gmail.com`
   - ✅ `NOTIFICATION_EMAIL` - `raghudasaridev@gmail.com` (or your preferred email)

3. **Check Secret Values:**
   - Make sure `GMAIL_USER` matches the verified sender in SendGrid
   - Make sure `SENDGRID_API_KEY` is correct and active

---

## Quick Diagnostic Checklist

- [ ] Checked SendGrid Activity page for email status
- [ ] Checked Spam/Junk folder in Gmail
- [ ] Checked All Mail folder in Gmail
- [ ] Verified sender email in SendGrid (shows as "Verified")
- [ ] Checked SendGrid account limits (not exceeded)
- [ ] Waited 15-30 minutes for deferred emails to retry
- [ ] Verified email address is correct
- [ ] Checked Supabase secrets are set correctly
- [ ] Checked Edge Function logs for errors

---

## Still Not Working?

If you've tried all the above and still not receiving emails:

1. **Check SendGrid Activity for Specific Error**
   - Click on the email event
   - Read the error message
   - This will tell you exactly what's wrong

2. **Try Sending to a Different Email**
   - Update `NOTIFICATION_EMAIL` secret to a different email
   - Test if that email receives the notification
   - This helps identify if it's a Gmail-specific issue

3. **Contact SendGrid Support**
   - If SendGrid shows "Delivered" but you don't receive it
   - This might be a Gmail filtering issue
   - SendGrid support can help investigate

---

## Expected Behavior

- **SendGrid Status**: Should show "Delivered" after a few minutes
- **Email Delivery**: Should arrive within 1-5 minutes of "Delivered" status
- **If Deferred**: SendGrid will retry automatically (can take 15-30 minutes)

---

## Summary

Most common reasons emails aren't received:
1. **In Spam Folder** - Check spam/junk folder
2. **Rate Limited** - Wait 15-30 minutes
3. **Sender Not Verified** - Verify sender in SendGrid
4. **Gmail Filtering** - Check filters and tabs
5. **Account Limits** - Check SendGrid daily limits

Start with checking SendGrid Activity page - that will tell you exactly what's happening! 🔍
