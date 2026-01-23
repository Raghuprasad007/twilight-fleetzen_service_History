# Run Edge Function on Localhost

Guide to test your Edge Function locally before deploying.

---

## 📋 Prerequisites

1. **Supabase CLI installed**
   - Download: https://github.com/supabase/cli/releases
   - Extract and add to PATH

2. **Docker Desktop installed** (required for local Supabase)
   - Download: https://www.docker.com/products/docker-desktop
   - Install and start Docker Desktop

---

## 🚀 Step 1: Install Supabase CLI

### Windows:

1. **Download:**
   - Go to: https://github.com/supabase/cli/releases
   - Download: `supabase_windows_amd64.zip`

2. **Extract:**
   - Extract to a folder (e.g., `C:\supabase\`)

3. **Add to PATH:**
   - Right-click "This PC" → Properties
   - Advanced System Settings → Environment Variables
   - Edit "Path" → Add `C:\supabase\`

4. **Verify:**
   ```bash
   supabase --version
   ```

---

## 🔐 Step 2: Login to Supabase

```bash
supabase login
```

This will open your browser to authorize the CLI.

---

## 🔗 Step 3: Link Your Project

```bash
cd "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main"
supabase link --project-ref yzizseitwlbpehhmaope
```

Enter your database password when prompted (or press Enter if using connection pooling).

---

## 🏃 Step 4: Start Local Supabase

```bash
supabase start
```

**First time:** This will download Docker images (takes a few minutes)

**You'll see:**
```
Started supabase local development setup.

         API URL: http://localhost:54321
     GraphQL URL: http://localhost:54321/graphql/v1
          DB URL: postgresql://postgres:postgres@localhost:54322/postgres
      Studio URL: http://localhost:54323
    Inbucket URL: http://localhost:54324
      JWT secret: super-secret-jwt-token-with-at-least-32-characters-long
        anon key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
service_role key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Keep this terminal open!** (Don't close it)

---

## 🧪 Step 5: Serve Edge Function Locally

Open a **NEW terminal** and run:

```bash
cd "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main"
supabase functions serve csv-to-database
```

**You'll see:**
```
Serving csv-to-database on http://localhost:54321/functions/v1/csv-to-database
```

---

## 📡 Step 6: Test in Postman (Localhost)

### Update Postman Request:

**URL:**
```
http://localhost:54321/functions/v1/csv-to-database
```

**Authorization:**
- Type: Bearer Token
- Token: Use the `anon key` from Step 4 output
  - It looks like: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

**Body:**
- form-data
- `file`: Your CSV file
- `trip_id`: Your trip_id

**Click Send!**

---

## 🔍 Alternative: Test with cURL

```bash
curl -X POST \
  "http://localhost:54321/functions/v1/csv-to-database" \
  -H "Authorization: Bearer YOUR_LOCAL_ANON_KEY" \
  -F "file=@C:\Users\hp\Downloads\service_709_20-01-2026.csv" \
  -F "trip_id=709_20260120"
```

---

## 🛑 Stop Local Supabase

When done testing:

1. **Stop Function Server:**
   - In the terminal running `supabase functions serve`, press `Ctrl+C`

2. **Stop Local Supabase:**
   - In the terminal running `supabase start`, press `Ctrl+C`
   - Or run: `supabase stop`

---

## 📊 Local vs Production URLs

| Environment | URL |
|-------------|-----|
| **Local** | `http://localhost:54321/functions/v1/csv-to-database` |
| **Production** | `https://yzizseitwlbpehhmaope.supabase.co/functions/v1/csv-to-database` |

---

## 🐛 Troubleshooting

### Error: "Docker not running"
**Fix:** Start Docker Desktop application

### Error: "Port already in use"
**Fix:** 
```bash
supabase stop
supabase start
```

### Error: "Function not found"
**Fix:** Make sure you're in the project root directory when running `supabase functions serve`

### Error: "Cannot connect to database"
**Fix:** Make sure `supabase start` is running in another terminal

---

## ✅ Quick Start Commands

```bash
# Terminal 1: Start Supabase
supabase start

# Terminal 2: Serve Function
supabase functions serve csv-to-database

# Terminal 3: Test (optional)
curl -X POST "http://localhost:54321/functions/v1/csv-to-database" ...
```

---

## 🎯 Benefits of Local Testing

✅ **Faster iteration** - No need to deploy for each test  
✅ **No deployment limits** - Test as much as you want  
✅ **Easier debugging** - See logs immediately  
✅ **Offline testing** - Works without internet  

---

**That's it! Your function is now running on localhost!** 🚀

Test it in Postman using: `http://localhost:54321/functions/v1/csv-to-database`
