# 📧 Document Expiry Email Notification System - Complete Beginner's Guide

## 🎓 What We're Building

We're creating an **automated email notification system** that:
- Checks vehicle documents every day
- Finds documents expiring soon (3 days, 10 days, weekly, monthly)
- Sends Gmail notifications automatically
- Prevents duplicate emails

---

## 📚 Part 1: Understanding the Architecture

### What is a Supabase Edge Function?

Think of it like a **small program that runs in the cloud**:
- It's written in TypeScript/JavaScript
- It runs on Supabase's servers (not your computer)
- It can access your database
- It can send emails, make API calls, etc.

**Real-world analogy**: Like a waiter in a restaurant:
- You (the database) have information (expiring documents)
- The waiter (Edge Function) takes that info and delivers it (sends email)

### How It Works Together

```
┌─────────────────────────────────────────────────────────────┐
│                    YOUR DATABASE (Supabase)                  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  vehicle_documents table                             │  │
│  │  - Has expiry dates                                  │  │
│  │  - Has vehicle numbers, document types, etc.        │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  pg_cron (Database Scheduler)                        │  │
│  │  - Like an alarm clock                               │  │
│  │  - Runs every day at 9 AM                           │  │
│  │  - Says "Hey, check for expiring documents!"        │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────┬───────────────────────────────┘
                              │
                              │ Calls
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              SUPABASE EDGE FUNCTION                          │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  1. Query database for expiring documents            │  │
│  │  2. Calculate days until expiry                      │  │
│  │  3. Check if notification already sent               │  │
│  │  4. Send email via Gmail SMTP                        │  │
│  │  5. Record that notification was sent               │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────┬───────────────────────────────┘
                              │
                              │ Sends Email
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    GMAIL SMTP SERVER                         │
│  - Receives email request                                   │
│  - Delivers email to recipient                              │
└─────────────────────────────────────────────────────────────┘
```

---

## 📚 Part 2: Understanding Each Component

### 1. Database Function
**What it does**: A reusable query stored in the database
**Why**: Instead of writing the same query every time, we save it once

**Example**:
```sql
-- This is like a saved recipe
CREATE FUNCTION get_expiring_documents(days INTEGER) 
RETURNS documents...
```

### 2. Notification Tracking Table
**What it does**: Remembers which emails we've already sent
**Why**: Prevents sending the same email multiple times

**Example**:
```
Document ID: abc-123
Notification Type: "3_days"
Sent At: 2025-01-15
→ We know we sent the 3-day warning for this document
```

### 3. Edge Function
**What it does**: The main program that does all the work
**Why**: It's where all the logic lives

**What it does step-by-step**:
1. Wake up (triggered by pg_cron)
2. Ask database: "What documents expire in 3 days?"
3. Ask database: "What documents expire in 10 days?"
4. Check: "Did I already send emails for these?"
5. Send emails for new ones
6. Remember: "I sent these emails today"

### 4. pg_cron
**What it does**: A scheduler (like a calendar alarm)
**Why**: Automatically runs our function every day

**Think of it like**:
- Setting an alarm on your phone
- But instead of waking you up, it runs our function

---

## 📚 Part 3: Notification Schedule Explained

### When Emails Are Sent

| Days Until Expiry | Notification Type | When It Sends | Example |
|-------------------|-------------------|---------------|---------|
| **30 days** | Monthly | Once, exactly 30 days before | If expires Jan 30, sends Jan 1 |
| **10 days** | 10 Days | Once, exactly 10 days before | If expires Jan 30, sends Jan 20 |
| **7 days** | Weekly | Every 7 days until expiry | If expires Jan 30, sends Jan 23, Jan 16, Jan 9... |
| **3 days** | 3 Days | Once, exactly 3 days before | If expires Jan 30, sends Jan 27 |

### Why This Schedule?

- **30 days**: Early warning, plenty of time to renew
- **10 days**: Reminder, still time to act
- **Weekly**: Regular reminders as deadline approaches
- **3 days**: Final urgent warning

---

## 📚 Part 4: Gmail SMTP Explained

### What is SMTP?

**SMTP** = Simple Mail Transfer Protocol
- It's the "language" email servers use to talk to each other
- Like how HTTP is the language for websites

### Gmail SMTP Settings

To send emails through Gmail, you need:
1. **Gmail address**: Your email (e.g., ops.twilight@gmail.com)
2. **App Password**: A special password (not your regular password)
   - Why? Gmail requires "App Passwords" for security
   - How to get? We'll show you in setup

### How It Works

```
Your Edge Function → Gmail SMTP Server → Recipient's Email
     (sends)              (delivers)           (receives)
```

---

## 🛠️ Part 5: Step-by-Step Implementation

We'll implement this in 5 steps:

1. **Step 1**: Create database function (query expiring documents)
2. **Step 2**: Create tracking table (remember sent emails)
3. **Step 3**: Create Edge Function (the main program)
4. **Step 4**: Set up Gmail credentials (email sending)
5. **Step 5**: Schedule with pg_cron (automatic daily runs)

---

## 🔐 Part 6: Security & Best Practices

### Why We Use Environment Variables

**Environment Variables** = Secret settings stored securely
- Like a password manager for your code
- Never hardcode passwords in code!

**Example**:
```typescript
// ❌ BAD - Don't do this!
const password = "myPassword123";

// ✅ GOOD - Do this!
const password = Deno.env.get("GMAIL_PASSWORD");
```

### Why We Track Notifications

**Problem**: Without tracking, we might send:
- Same email 10 times in one day
- Emails for documents that already expired
- Emails to wrong people

**Solution**: Track every email we send, check before sending

---

## 📝 Part 7: Testing Strategy

### How to Test

1. **Test Database Function**: Run it manually, see if it finds documents
2. **Test Edge Function**: Call it manually, see if it sends emails
3. **Test Scheduling**: Wait a day, see if it runs automatically

### Test Scenarios

1. Document expiring in 3 days → Should send "3 days" email
2. Document expiring in 10 days → Should send "10 days" email
3. Document already notified → Should NOT send duplicate
4. Document already expired → Should NOT send email

---

## 🎯 Next Steps

Now that you understand the concepts, let's build it step by step!
    
Each file we create will have:
- ✅ Detailed comments explaining every line
- ✅ Beginner-friendly explanations
- ✅ Error handling
- ✅ Testing instructions

Let's start! 🚀
lets start
