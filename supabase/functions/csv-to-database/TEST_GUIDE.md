# How to Test the CSV to Database Edge Function

Complete guide to test your Edge Function with different methods.

---

## 📋 Prerequisites

Before testing, make sure you have:

- ✅ Edge Function deployed
- ✅ Your Supabase Project URL
- ✅ Your Supabase Anon Key
- ✅ A CSV file ready (e.g., `service_709_20-01-2026.csv`)

**Get your credentials:**
1. Go to: https://app.supabase.com → Your Project
2. Settings → API
3. Copy:
   - **Project URL**: `https://YOUR_PROJECT.supabase.co`
   - **anon public key**: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

---

## 🧪 Method 1: Using cURL (Command Line)

### Windows PowerShell:

```powershell
# Navigate to your CSV file location
cd "C:\Users\hp\Downloads"

# Test the function
curl.exe -X POST `
  "https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database" `
  -H "Authorization: Bearer YOUR_ANON_KEY" `
  -F "file=@service_709_20-01-2026.csv" `
  -F "trip_id=709_20260120"
```

### Windows Command Prompt:

```cmd
cd C:\Users\hp\Downloads

curl -X POST ^
  "https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database" ^
  -H "Authorization: Bearer YOUR_ANON_KEY" ^
  -F "file=@service_709_20-01-2026.csv" ^
  -F "trip_id=709_20260120"
```

### Mac/Linux:

```bash
cd ~/Downloads

curl -X POST \
  "https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -F "file=@service_709_20-01-2026.csv" \
  -F "trip_id=709_20260120"
```

**Replace:**
- `YOUR_PROJECT` with your project reference
- `YOUR_ANON_KEY` with your anon key
- `service_709_20-01-2026.csv` with your actual filename
- `709_20260120` with your actual trip_id

**Expected Response:**
```json
{
  "success": true,
  "trip_id": "709_20260120",
  "rows_inserted": 31,
  "total_rows": 31
}
```

---

## 🐍 Method 2: Using Python Script

### Create `test_csv_function.py`:

```python
import requests
import os

# Configuration
SUPABASE_URL = "https://YOUR_PROJECT.supabase.co"
SUPABASE_ANON_KEY = "YOUR_ANON_KEY"
CSV_FILE = r"C:\Users\hp\Downloads\service_709_20-01-2026.csv"
TRIP_ID = "709_20260120"

# Read CSV file
print(f"📄 Reading CSV file: {CSV_FILE}")
with open(CSV_FILE, 'rb') as f:
    csv_data = f.read()

# Prepare request
url = f"{SUPABASE_URL}/functions/v1/csv-to-database"
files = {
    'file': (os.path.basename(CSV_FILE), csv_data, 'text/csv')
}
data = {
    'trip_id': TRIP_ID
}
headers = {
    'Authorization': f'Bearer {SUPABASE_ANON_KEY}'
}

# Send request
print(f"\n🚀 Sending to Edge Function...")
print(f"   URL: {url}")
print(f"   Trip ID: {TRIP_ID}")

try:
    response = requests.post(url, files=files, data=data, headers=headers, timeout=30)
    
    print(f"\n📊 Status Code: {response.status_code}")
    
    if response.status_code == 200:
        result = response.json()
        print("✅ SUCCESS!")
        print(f"   Trip ID: {result.get('trip_id')}")
        print(f"   Rows Inserted: {result.get('rows_inserted', 0)}")
        print(f"   Total Rows: {result.get('total_rows', 0)}")
    else:
        print(f"❌ ERROR: {response.status_code}")
        print(f"   Response: {response.text}")
        
except Exception as e:
    print(f"❌ Error: {e}")
```

### Run it:

```bash
python test_csv_function.py
```

---

## 🌐 Method 3: Using Postman

### Step 1: Create New Request
1. Open Postman
2. Click "New" → "HTTP Request"
3. Method: `POST`
4. URL: `https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database`

### Step 2: Set Headers
1. Go to "Headers" tab
2. Add:
   - **Key**: `Authorization`
   - **Value**: `Bearer YOUR_ANON_KEY`

### Step 3: Set Body
1. Go to "Body" tab
2. Select: `form-data`
3. Add fields:
   - **Key**: `file` (type: File)
     - Click "Select Files"
     - Choose your CSV file
   - **Key**: `trip_id` (type: Text)
     - **Value**: `709_20260120`

### Step 4: Send
1. Click "Send" button
2. Check response in bottom panel

---

## 🌐 Method 4: Using Supabase Dashboard

### Step 1: Go to Edge Functions
1. Open: https://app.supabase.com
2. Your Project → Edge Functions
3. Click on `csv-to-database`

### Step 2: Use Invoke Tab
1. Click "Invoke" tab
2. You can test directly from there (limited functionality)
3. Better to use curl/Postman for file uploads

---

## 🔍 Method 5: Check Logs

### View Function Logs:
1. Go to: Supabase Dashboard → Edge Functions → `csv-to-database`
2. Click "Logs" tab
3. You'll see:
   - Function execution logs
   - Console.log outputs
   - Any errors

### What to Look For:
```
🚀 CSV to Database Function Started
📊 Parsing CSV for trip_id: 709_20260120
✅ Parsed 31 rows
✅ Inserted 31 records
```

---

## ✅ Verify Data in Database

### Step 1: Go to Table Editor
1. Supabase Dashboard → Table Editor
2. Select: `trip_stop_events`

### Step 2: Filter by Trip ID
1. Click filter icon
2. Column: `trip_id`
3. Operator: `=`
4. Value: `709_20260120`
5. Click "Apply"

### Step 3: Check Results
- You should see all inserted rows
- Check `actual_time` column has values
- Check `point_name` matches CSV

---

## 🐛 Troubleshooting

### Error: "Function not found" or 404

**Solution:**
- Verify function name: `csv-to-database`
- Check URL: `/functions/v1/csv-to-database`
- Make sure function is deployed

### Error: "Unauthorized" or 401

**Solution:**
- Check Authorization header format: `Bearer YOUR_ANON_KEY`
- Verify anon key is correct
- Make sure there's a space after "Bearer"

### Error: "No CSV content provided"

**Solution:**
- Check file path is correct
- Verify file exists
- For curl: Use `@` before filename: `@service_709_20-01-2026.csv`

### Error: "trip_id is required"

**Solution:**
- Make sure you're sending `trip_id` in form data
- Format: `trip_id=709_20260120` (no spaces)

### Error: "No valid data rows found"

**Solution:**
- Check CSV format matches expected structure
- Verify CSV has header row
- Check CSV has data rows

### Error: Database constraint violation

**Solution:**
- Check if `trip_id` exists in `trips` table
- Verify `trip_id` format is correct
- Check for duplicate records (if unique constraints exist)

---

## 📊 Expected CSV Format

Your CSV should have these columns:
```csv
Sr No,City Name,Point Name,Address,Point Type,Sch Time,GPS Time,Delay
1,Tirupati,BMR Harini Parking,"Address here",Boarding,"21:05 PM /",20-01-2026 20:51 PM,-14M
2,Tirupati,RTC Bus Stand,"Address here",Boarding,"21:20 PM /",20-01-2026 21:18 PM,-2M
```

---

## 🎯 Quick Test Checklist

- [ ] Function is deployed
- [ ] Have Supabase URL and Anon Key
- [ ] CSV file ready
- [ ] Know the trip_id
- [ ] Test with curl/Postman/Python
- [ ] Check response is success
- [ ] Verify data in database
- [ ] Check logs for any errors

---

## 💡 Quick Test Command (Copy & Paste)

**Replace YOUR_PROJECT, YOUR_ANON_KEY, and file path:**

```bash
curl -X POST "https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database" -H "Authorization: Bearer YOUR_ANON_KEY" -F "file=@C:\Users\hp\Downloads\service_709_20-01-2026.csv" -F "trip_id=709_20260120"
```

---

That's it! Test your function and verify the data is inserted correctly! 🚀
