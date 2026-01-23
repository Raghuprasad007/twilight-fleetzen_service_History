# 📧 Document Expiry Emails - Quick Reference

## 🎯 What We Built

An automated system that:
- ✅ Checks vehicle documents every day
- ✅ Finds documents expiring in 3, 10, 30 days
- ✅ Sends Gmail notifications automatically
- ✅ Prevents duplicate emails

---

## 📁 Files Created

| File | Purpose |
|------|---------|
| `supabase/migrations/20250115000000_create_document_expiry_notifications.sql` | Creates database tables and functions |
| `supabase/functions/document-expiry-notifications/index.ts` | Main Edge Function code |
| `supabase/migrations/20250115000001_setup_pg_cron_schedule.sql` | Sets up automatic scheduling |
| `SETUP_DOCUMENT_EXPIRY_EMAILS.md` | Complete setup instructions |
| `DOCUMENT_EXPIRY_EMAIL_GUIDE.md` | Learning guide with explanations |

---

## 🚀 Quick Setup (5 Steps)

### 1. Get Gmail App Password
- Go to: https://myaccount.google.com/apppasswords
- Create password for "Mail" → "Twilight FleetZen"
- Copy the 16-character password

### 2. Run Database Migration
- Go to Supabase Dashboard → SQL Editor
- Copy/paste: `supabase/migrations/20250115000000_create_document_expiry_notifications.sql`
- Click "Run"

### 3. Set Environment Variables
- Go to Settings → Edge Functions → Secrets
- Add:
  - `GMAIL_USER` = your-email@gmail.com
  - `GMAIL_APP_PASSWORD` = your-16-char-password
  - `NOTIFICATION_EMAIL` = recipient@gmail.com (optional)

### 4. Deploy Edge Function
- Go to Edge Functions → Create Function
- Name: `document-expiry-notifications`
- Copy/paste code from: `supabase/functions/document-expiry-notifications/index.ts`
- Click "Deploy"

### 5. Schedule It
- Go to SQL Editor
- Copy/paste: `supabase/migrations/20250115000001_setup_pg_cron_schedule.sql`
- **Replace** `YOUR_PROJECT_ID` and `YOUR_SERVICE_ROLE_KEY`
- Click "Run"

---

## 🧪 Testing

### Test Database Function
```sql
-- Find documents expiring in 3 days
SELECT * FROM get_expiring_documents(3);
```

### Test Edge Function
1. Go to Edge Functions → document-expiry-notifications
2. Click "Invoke Function"
3. Check logs for success

### Create Test Document
```sql
INSERT INTO vehicle_documents (
  vehicle_number,
  document_type,
  expiry_date,
  status
) VALUES (
  'YOUR-VEHICLE-NUMBER',  -- Use real vehicle from your DB
  'INSURANCE',
  CURRENT_DATE + INTERVAL '3 days',
  'Active'
);
```

---

## 📊 Notification Schedule

| Days Until Expiry | Notification Type | When |
|-------------------|-------------------|------|
| 30 days | Monthly | Once at 30 days |
| 10 days | 10 Days | Once at 10 days |
| 7, 14, 21, 28 days | Weekly | Every 7 days |
| 3 days | 3 Days | Once at 3 days |

---

## 🔍 Monitoring

### Check Function Logs
- Edge Functions → document-expiry-notifications → Logs

### Check Notification History
```sql
SELECT * FROM document_expiry_notifications 
ORDER BY sent_at DESC 
LIMIT 10;
```

### Check Scheduled Jobs
```sql
SELECT * FROM cron.job;
```

---

## 🐛 Common Issues

| Problem | Solution |
|---------|----------|
| Gmail auth failed | Check app password (no spaces!) |
| Function not found | Verify function is deployed |
| No documents found | Check expiry dates are in future |
| Duplicate emails | Verify migration ran successfully |

---

## 📚 Key Concepts Explained

### Edge Function
- Small program that runs in the cloud
- Can access database and send emails
- Runs when triggered (by pg_cron or manually)

### pg_cron
- Database scheduler
- Like an alarm clock for SQL
- Runs our function daily at 9 AM

### Gmail SMTP
- How emails are sent
- Requires app password (not regular password)
- Secure connection to Gmail servers

### Database Functions
- Saved SQL queries
- Reusable and fast
- `get_expiring_documents()` finds expiring docs

---

## 🎓 Learning Path

1. **Read**: `DOCUMENT_EXPIRY_EMAIL_GUIDE.md` (understand concepts)
2. **Follow**: `SETUP_DOCUMENT_EXPIRY_EMAILS.md` (step-by-step setup)
3. **Reference**: This file (quick lookup)

---

## 🔗 Important Links

- **Supabase Dashboard**: https://supabase.com/dashboard
- **Gmail App Passwords**: https://myaccount.google.com/apppasswords
- **Cron Schedule Generator**: https://crontab.guru/

---

## 💡 Next Steps (Optional)

- [ ] Customize email templates
- [ ] Add more notification types
- [ ] Create dashboard UI
- [ ] Add SMS notifications
- [ ] Add Slack notifications

---

**Need help?** Check `SETUP_DOCUMENT_EXPIRY_EMAILS.md` for detailed troubleshooting!
