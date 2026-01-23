# Postman Setup - Step by Step

## 🎯 Your Project Details

**Project Reference:** `yzizseitwlbpehhmaope`  
**Function URL:** `https://yzizseitwlbpehhmaope.supabase.co/functions/v1/csv-to-database`

---

## 📋 Step-by-Step Postman Setup

### STEP 1: Open Postman
1. Download Postman if you don't have it: https://www.postman.com/downloads/
2. Open Postman

### STEP 2: Create New Request
1. Click **"New"** button (top left)
2. Select **"HTTP Request"**
3. Or click **"+"** tab to create a new request

### STEP 3: Set Request Method and URL
1. **Method:** Select **"POST"** from dropdown (left side)
2. **URL:** Enter this exactly:
   ```
   https://yzizseitwlbpehhmaope.supabase.co/functions/v1/csv-to-database
   ```

### STEP 4: Set Authorization
1. Click **"Authorization"** tab (below URL)
2. **Type:** Select **"Bearer Token"** from dropdown
3. **Token:** Paste your Supabase anon key here
   - Get it from: https://app.supabase.com → Your Project → Settings → API
   - Copy the **"anon public"** key
   - It looks like: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

### STEP 5: Set Body (Upload CSV File)
1. Click **"Body"** tab
2. Select **"form-data"** (radio button)
3. Add two fields:

   **Field 1 - File:**
   - **Key:** Type `file`
   - **Type:** Click dropdown on right → Select **"File"** (not "Text")
   - **Value:** Click **"Select Files"** → Choose your CSV file
     - Example: `C:\Users\hp\Downloads\service_709_20-01-2026.csv`
   
   **Field 2 - Trip ID:**
   - **Key:** Type `trip_id`
   - **Type:** Keep as **"Text"** (default)
   - **Value:** Type your trip_id
     - Example: `709_20260120`
     - Format: `service_id_YYYYMMDD`

### STEP 6: Send Request
1. Click the blue **"Send"** button (top right)
2. Wait for response (usually 1-3 seconds)

### STEP 7: Check Response
Look at the bottom panel. You should see:

**✅ Success Response:**
```json
{
  "success": true,
  "trip_id": "709_20260120",
  "rows_inserted": 31,
  "total_rows": 31
}
```

**❌ Error Response:**
```json
{
  "error": "trip_id is required"
}
```

---

## 📸 Visual Guide

### Postman Layout:
```
┌─────────────────────────────────────────┐
│ POST │ URL: https://.../csv-to-database │ [Send]
├─────────────────────────────────────────┤
│ Params │ Authorization │ Headers │ Body │
├─────────────────────────────────────────┤
│ Body Tab:                               │
│ ○ none  ○ form-data  ○ x-www-form-url   │
│                                         │
│ Key          │ Type │ Value             │
│ file         │ File │ [Select Files]    │
│ trip_id      │ Text │ 709_20260120      │
└─────────────────────────────────────────┘
```

---

## 🔑 Get Your Anon Key

1. Go to: https://app.supabase.com
2. Select your project (yzizseitwlbpehhmaope)
3. Click **"Settings"** (gear icon, left sidebar)
4. Click **"API"**
5. Find **"Project API keys"** section
6. Copy the **"anon public"** key
7. Paste it in Postman Authorization → Token field

---

## ✅ Quick Checklist

Before clicking Send, make sure:

- [ ] Method is **POST**
- [ ] URL is: `https://yzizseitwlbpehhmaope.supabase.co/functions/v1/csv-to-database`
- [ ] Authorization → Bearer Token is set with your anon key
- [ ] Body → form-data is selected
- [ ] `file` field is set to **File** type and CSV file is selected
- [ ] `trip_id` field has your trip_id value

---

## 🐛 Common Issues

### Issue: "Unauthorized" or 401 Error
**Fix:**
- Check Authorization tab → Bearer Token is set
- Make sure anon key is correct
- Format: `Bearer YOUR_KEY` (Postman adds "Bearer" automatically)

### Issue: "Function not found" or 404
**Fix:**
- Check URL is correct: `https://yzizseitwlbpehhmaope.supabase.co/functions/v1/csv-to-database`
- Make sure function is deployed
- Check function name: `csv-to-database` (not `process-delay-csv`)

### Issue: "No file provided"
**Fix:**
- Make sure `file` field type is **"File"** (not "Text")
- Click "Select Files" and choose your CSV file
- File should appear in the Value column

### Issue: "trip_id is required"
**Fix:**
- Add `trip_id` field in Body → form-data
- Make sure it's set to "Text" type
- Enter value like: `709_20260120`

---

## 📊 Example Request

**URL:**
```
https://yzizseitwlbpehhmaope.supabase.co/functions/v1/csv-to-database
```

**Authorization:**
```
Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl6aXpzZWl0d2xicGVoaG1hb3BlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ5MTMwNjMsImV4cCI6MjA3MDQ4OTA2M30.vKZEdntOG8yQcG4bjnQ1L9lQl2EhawMF-2rQ5Nr6xCo
```

**Body (form-data):**
```
file: [service_709_20-01-2026.csv] (File)
trip_id: 709_20260120 (Text)
```

---

## 🎯 That's It!

Once you click Send, you should see the response showing how many rows were inserted. Then check your Supabase database to verify the data!

---

**Need Help?**
- Check Supabase Dashboard → Edge Functions → csv-to-database → Logs
- Verify your CSV file format matches expected structure
- Make sure trip_id exists in your trips table
