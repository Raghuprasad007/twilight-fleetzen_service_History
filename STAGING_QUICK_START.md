# 🚀 Staging Environment - Quick Start Guide

**Quick checklist to set up staging environment for testing document expiry notifications.**

---

## ⚡ Quick Setup (5 Steps)

### 1️⃣ Create Staging Project
- [ ] Go to https://supabase.com/dashboard
- [ ] Click "New Project"
- [ ] Name: `Twilight FleetZen - Staging`
- [ ] Save Project URL and Service Role Key

### 2️⃣ Run Database Migrations
- [ ] Go to SQL Editor in staging project
- [ ] Run: `supabase/migrations/20250115000000_create_document_expiry_notifications.sql`
- [ ] Run: `supabase/migrations/20250120000000_staging_setup.sql` (creates test data)

### 3️⃣ Set Up Secrets
Go to **Settings → Edge Functions → Secrets**:
- [ ] `GMAIL_USER` = `ops.twilight@gmail.com`
- [ ] `GMAIL_APP_PASSWORD` = (your Gmail app password)
- [ ] `SENDGRID_API_KEY` = (your SendGrid API key)
- [ ] `NOTIFICATION_EMAIL` = (your test email, e.g., `your-test@gmail.com`)
- [ ] `ENVIRONMENT` = `staging` (adds [STAGING] prefix to emails)

### 4️⃣ Deploy Edge Function
- [ ] Go to Edge Functions → Create new function
- [ ] Name: `document-expiry-notifications`
- [ ] Copy code from `supabase/functions/document-expiry-notifications/index.ts`
- [ ] Paste and Deploy

### 5️⃣ Test
- [ ] Click "Invoke Function"
- [ ] Check logs for success
- [ ] Check email inbox for test emails
- [ ] Verify emails have `[STAGING]` prefix

---

## ✅ Verification

**Expected Results:**
- ✅ Function runs without errors
- ✅ Emails received with `[STAGING]` prefix
- ✅ Tables formatted correctly
- ✅ Dates formatted as "DD Month YYYY"
- ✅ Expired documents show in red

---

## 🔄 Reset for Testing

To test again, run this SQL:

```sql
-- Clear notification history
DELETE FROM public.document_expiry_notifications;

-- Reset test document dates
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

## 📚 Full Guide

For detailed instructions, see: `STAGING_ENVIRONMENT_SETUP.md`

---

## 🆘 Troubleshooting

**No emails received?**
- Check spam folder
- Verify `NOTIFICATION_EMAIL` secret is set
- Check SendGrid dashboard: https://app.sendgrid.com/activity

**Function errors?**
- Verify all secrets are set
- Check test data exists: `SELECT * FROM vehicle_documents WHERE vehicle_number LIKE 'TEST-%'`
- Review function logs for specific errors

---

**Ready to test!** 🎉
