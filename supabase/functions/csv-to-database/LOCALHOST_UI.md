# Access Supabase Studio (Maintenance UI) on Localhost

When you run `supabase start`, it automatically starts a web UI called **Supabase Studio** where you can manage your local database.

---

## 🚀 Quick Access

### Step 1: Start Supabase Locally

```bash
cd "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main"
supabase start
```

### Step 2: Open Studio URL

After `supabase start` completes, you'll see output like:

```
Started supabase local development setup.

         API URL: http://localhost:54321
     GraphQL URL: http://localhost:54321/graphql/v1
          DB URL: postgresql://postgres:postgres@localhost:54322/postgres
      Studio URL: http://localhost:54323    ← THIS IS THE UI!
    Inbucket URL: http://localhost:54324
```

**Open in browser:**
```
http://localhost:54323
```

---

## 🎯 What You Can Do in Studio

### 1. **Table Editor**
- View all tables
- Browse data
- Edit records
- Filter and search

### 2. **SQL Editor**
- Run SQL queries
- Test database operations
- View query results

### 3. **Database**
- View table structure
- See relationships
- Check constraints

### 4. **Edge Functions**
- View deployed functions
- See function logs
- Test functions

### 5. **Authentication**
- Manage users
- View sessions
- Test auth flows

---

## 📊 Access Studio

### Direct URL:
```
http://localhost:54323
```

### Or from Terminal:
After running `supabase start`, look for:
```
Studio URL: http://localhost:54323
```

Click it or copy-paste into browser.

---

## 🔐 Login Credentials

**Local Studio doesn't require login!**
- Just open the URL
- No username/password needed
- It's your local development environment

---

## 🎯 Common Tasks in Studio

### View Your Data:
1. Open: http://localhost:54323
2. Click **"Table Editor"** (left sidebar)
3. Select table: **`trip_stop_events`**
4. See all your data!

### Run SQL Query:
1. Click **"SQL Editor"** (left sidebar)
2. Type query:
   ```sql
   SELECT * FROM trip_stop_events WHERE trip_id = '709_20260120';
   ```
3. Click **"Run"**

### Check Edge Functions:
1. Click **"Edge Functions"** (left sidebar)
2. See your deployed functions
3. View logs

---

## 🛑 Stop Studio

When you stop Supabase:
```bash
supabase stop
```

Studio will also stop. Restart with:
```bash
supabase start
```

---

## 🔍 All Localhost URLs

When `supabase start` is running, you get:

| Service | URL | Purpose |
|---------|-----|---------|
| **Studio** | http://localhost:54323 | Web UI (Maintenance) |
| **API** | http://localhost:54321 | REST API |
| **GraphQL** | http://localhost:54321/graphql/v1 | GraphQL API |
| **Inbucket** | http://localhost:54324 | Email testing |

---

## ✅ Quick Checklist

- [ ] Run `supabase start`
- [ ] Wait for "Started supabase local development setup"
- [ ] Copy "Studio URL" from output
- [ ] Open in browser: http://localhost:54323
- [ ] No login required - just use it!

---

## 🐛 Troubleshooting

### Studio won't load
**Fix:** Make sure `supabase start` is still running

### Port 54323 already in use
**Fix:** 
```bash
supabase stop
supabase start
```

### Can't see my data
**Fix:** 
- Make sure you're testing against local database
- Check you inserted data into local instance
- Local and production databases are separate!

---

**That's it! Open http://localhost:54323 to access the maintenance UI!** 🎉
