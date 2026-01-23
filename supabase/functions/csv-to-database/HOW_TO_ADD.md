# How to Add Edge Function Code - Step by Step

## 🎯 Option 1: Using Supabase Dashboard (Easiest)

### Step 1: Go to Edge Functions
1. Open: https://app.supabase.com
2. Select your project
3. Click **"Edge Functions"** in the left sidebar

### Step 2: Create New Function
1. Click **"Create a new function"** button
2. Function name: `csv-to-database`
3. Click **"Create function"**

### Step 3: Paste the Code
1. You'll see a code editor
2. **Delete all existing code** in the editor
3. **Copy the entire code** from `supabase/functions/csv-to-database/index.ts`
4. **Paste it** into the editor
5. Click **"Deploy"** button (top right)

### Step 4: Test It
1. Click **"Invoke"** tab
2. Use the test interface or use curl/Postman

---

## 🚀 Option 2: Using Supabase CLI (Recommended for Development)

### Step 1: Install CLI (if not installed)
- Download: https://github.com/supabase/cli/releases
- Extract and add to PATH

### Step 2: Login
```bash
supabase login
```

### Step 3: Link Project
```bash
cd "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main"
supabase link --project-ref YOUR_PROJECT_REF
```

### Step 4: Deploy
```bash
supabase functions deploy csv-to-database
```

The CLI will automatically use the code from:
`supabase/functions/csv-to-database/index.ts`

---

## 📝 Quick Copy-Paste Guide

### If using Dashboard:

1. **Open the file:**
   - `supabase/functions/csv-to-database/index.ts`

2. **Select All:**
   - Press `Ctrl + A` (Windows) or `Cmd + A` (Mac)

3. **Copy:**
   - Press `Ctrl + C` (Windows) or `Cmd + C` (Mac)

4. **Go to Supabase Dashboard:**
   - Edge Functions → Create/Edit function

5. **Paste:**
   - Delete existing code
   - Press `Ctrl + V` (Windows) or `Cmd + V` (Mac)

6. **Deploy:**
   - Click "Deploy" button

---

## ✅ Which Method to Use?

**Use Dashboard if:**
- ✅ You want the quickest way
- ✅ You're testing/learning
- ✅ You don't have CLI installed

**Use CLI if:**
- ✅ You're doing development
- ✅ You want version control
- ✅ You'll be updating frequently

---

## 🔍 Verify It Works

After deploying, test with:

```bash
curl -X POST \
  https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -F "file=@service_709_20-01-2026.csv" \
  -F "trip_id=709_20260120"
```

You should get a response like:
```json
{
  "success": true,
  "trip_id": "709_20260120",
  "rows_inserted": 31,
  "total_rows": 31
}
```

---

## 📂 File Location

The code is in:
```
twilight-fleetzen-main/
  supabase/
    functions/
      csv-to-database/
        index.ts  ← This is the code you paste
```

---

That's it! Just copy the code from `index.ts` and paste it into the Supabase Dashboard editor! 🎉
