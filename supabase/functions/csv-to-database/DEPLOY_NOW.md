# Deploy Edge Function - Quick Guide

You're getting 404 because the function isn't deployed yet. Here's how to deploy it:

---

## 🚀 Option 1: Deploy via Supabase Dashboard (Easiest)

### Step 1: Go to Edge Functions
1. Open: https://app.supabase.com
2. Select your project: `yzizseitwlbpehhmaope`
3. Click **"Edge Functions"** in left sidebar

### Step 2: Create New Function
1. Click **"Create a new function"** button
2. Function name: `csv-to-database`
3. Click **"Create function"**

### Step 3: Paste the Code
1. You'll see a code editor with some default code
2. **Delete all existing code** (Select All → Delete)
3. Open this file: `supabase/functions/csv-to-database/index.ts`
4. **Copy ALL the code** (Ctrl+A, Ctrl+C)
5. **Paste it** into the Supabase editor (Ctrl+V)
6. Click **"Deploy"** button (top right)

### Step 4: Wait for Deployment
- You'll see: "Deploying function..."
- Then: "Function deployed successfully!"
- The function is now live!

### Step 5: Test Again in Postman
- Use the same URL: `https://yzizseitwlbpehhmaope.supabase.co/functions/v1/csv-to-database`
- It should work now!

---

## 💻 Option 2: Deploy via CLI (If you have it)

### Step 1: Install Supabase CLI (if not installed)
- Download: https://github.com/supabase/cli/releases
- Extract and add to PATH

### Step 2: Login
```bash
supabase login
```

### Step 3: Link Your Project
```bash
cd "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main"
supabase link --project-ref yzizseitwlbpehhmaope
```

### Step 4: Deploy
```bash
supabase functions deploy csv-to-database
```

### Step 5: Wait for Success
You'll see: `Function csv-to-database deployed successfully!`

---

## ✅ Verify Deployment

After deploying, check:

1. **Supabase Dashboard:**
   - Go to: Edge Functions
   - You should see `csv-to-database` in the list
   - Status should be "Active"

2. **Test in Postman:**
   - Use the same request
   - Should get response (not 404)

---

## 🐛 Still Getting 404?

### Check Function Name
- Make sure function name is exactly: `csv-to-database`
- Not: `csv_to_database` or `csv-to-db` or anything else

### Check URL
- Should be: `https://yzizseitwlbpehhmaope.supabase.co/functions/v1/csv-to-database`
- Make sure `/functions/v1/` is in the URL

### Check Deployment
- Go to Dashboard → Edge Functions
- Is `csv-to-database` listed?
- If not, deploy it first!

---

## 📝 Quick Steps Summary

1. ✅ Go to Supabase Dashboard → Edge Functions
2. ✅ Create new function: `csv-to-database`
3. ✅ Copy code from `supabase/functions/csv-to-database/index.ts`
4. ✅ Paste into editor
5. ✅ Click Deploy
6. ✅ Test in Postman

---

**The function needs to be deployed before you can use it!** Use Option 1 (Dashboard) - it's the easiest! 🚀
