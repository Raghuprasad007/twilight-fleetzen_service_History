# How to Upload CSV File to Edge Function

The Edge Function doesn't have a file upload UI. You need to call it via HTTP request. Here are the easiest ways:

---

## 🎯 Method 1: Using Postman (Easiest - Visual Interface)

### Step 1: Download Postman
- Download: https://www.postman.com/downloads/
- Install and open Postman

### Step 2: Create New Request
1. Click **"New"** → **"HTTP Request"**
2. Method: Select **"POST"**
3. URL: Enter your function URL:
   ```
   https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database
   ```
   Replace `YOUR_PROJECT` with your project reference

### Step 3: Set Authorization
1. Click **"Authorization"** tab
2. Type: Select **"Bearer Token"**
3. Token: Paste your Supabase anon key
   - Get it from: Supabase Dashboard → Settings → API → "anon public" key

### Step 4: Upload CSV File
1. Click **"Body"** tab
2. Select **"form-data"**
3. Add two fields:

   **Field 1:**
   - Key: `file`
   - Type: Change to **"File"** (dropdown on right)
   - Value: Click **"Select Files"** → Choose your CSV file
   
   **Field 2:**
   - Key: `trip_id`
   - Type: Keep as **"Text"**
   - Value: Enter your trip_id (e.g., `709_20260120`)

### Step 5: Send Request
1. Click **"Send"** button (blue button, top right)
2. Wait for response
3. Check the response panel at the bottom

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

## 🐍 Method 2: Using Python Script (Easiest - Automated)

### Step 1: Run the Test Script

I created a script for you. Just run:

```bash
python scripts/test_csv_to_database.py
```

It will ask you:
1. CSV file path (or press Enter for default)
2. Trip ID

### Step 2: Or Run with Arguments

```bash
python scripts/test_csv_to_database.py "C:\Users\hp\Downloads\service_709_20-01-2026.csv" "709_20260120"
```

**That's it!** The script will:
- Read your CSV file
- Upload it to the Edge Function
- Show you the result

---

## 💻 Method 3: Using cURL (Command Line)

### Windows PowerShell:

```powershell
# Navigate to your CSV file location
cd "C:\Users\hp\Downloads"

# Run this command (replace YOUR_PROJECT and YOUR_ANON_KEY)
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

**Get your credentials:**
1. Go to: https://app.supabase.com
2. Your Project → Settings → API
3. Copy:
   - **Project URL**: `https://YOUR_PROJECT.supabase.co`
   - **anon public key**: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

---

## 🌐 Method 4: Create a Simple HTML Form (For Testing)

Create `test_upload.html`:

```html
<!DOCTYPE html>
<html>
<head>
    <title>CSV Upload Test</title>
</head>
<body>
    <h1>Upload CSV File</h1>
    <form id="uploadForm">
        <p>
            <label>CSV File:</label><br>
            <input type="file" id="csvFile" accept=".csv" required>
        </p>
        <p>
            <label>Trip ID:</label><br>
            <input type="text" id="tripId" placeholder="709_20260120" required>
        </p>
        <p>
            <label>Supabase URL:</label><br>
            <input type="text" id="supabaseUrl" placeholder="https://YOUR_PROJECT.supabase.co" required>
        </p>
        <p>
            <label>Anon Key:</label><br>
            <input type="text" id="anonKey" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." required>
        </p>
        <p>
            <button type="submit">Upload CSV</button>
        </p>
    </form>
    <div id="result"></div>

    <script>
        document.getElementById('uploadForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const file = document.getElementById('csvFile').files[0];
            const tripId = document.getElementById('tripId').value;
            const supabaseUrl = document.getElementById('supabaseUrl').value;
            const anonKey = document.getElementById('anonKey').value;
            
            const formData = new FormData();
            formData.append('file', file);
            formData.append('trip_id', tripId);
            
            const resultDiv = document.getElementById('result');
            resultDiv.innerHTML = 'Uploading...';
            
            try {
                const response = await fetch(`${supabaseUrl}/functions/v1/csv-to-database`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${anonKey}`
                    },
                    body: formData
                });
                
                const result = await response.json();
                
                if (result.success) {
                    resultDiv.innerHTML = `
                        <h2>✅ Success!</h2>
                        <p>Trip ID: ${result.trip_id}</p>
                        <p>Rows Inserted: ${result.rows_inserted}</p>
                        <p>Total Rows: ${result.total_rows}</p>
                    `;
                } else {
                    resultDiv.innerHTML = `
                        <h2>❌ Error</h2>
                        <p>${result.error || 'Unknown error'}</p>
                    `;
                }
            } catch (error) {
                resultDiv.innerHTML = `
                    <h2>❌ Error</h2>
                    <p>${error.message}</p>
                `;
            }
        });
    </script>
</body>
</html>
```

Open this HTML file in your browser and use it to upload files!

---

## 📊 Where to See the Results

### 1. Check the Response
After uploading, you'll get a JSON response showing:
- `success`: true/false
- `rows_inserted`: Number of rows inserted
- `total_rows`: Total rows in CSV

### 2. Check Supabase Database
1. Go to: https://app.supabase.com
2. Your Project → **Table Editor**
3. Select table: **`trip_stop_events`**
4. Filter by: `trip_id = 709_20260120`
5. You should see all inserted rows!

### 3. Check Function Logs
1. Go to: Supabase Dashboard → **Edge Functions**
2. Click on: **`csv-to-database`**
3. Click: **"Logs"** tab
4. You'll see execution logs and any errors

---

## 🎯 Quick Start (Easiest Method)

**Just use the Python script:**

1. Open terminal/command prompt
2. Run:
   ```bash
   python scripts/test_csv_to_database.py
   ```
3. Enter your CSV file path when asked
4. Enter your trip_id when asked
5. Done! Check the response

**Or use Postman** if you prefer a visual interface.

---

## ❓ FAQ

**Q: Can I upload via Supabase Dashboard?**
A: No, Edge Functions don't have a built-in file upload UI. You need to call them via HTTP (Postman, cURL, or script).

**Q: Where is my CSV file stored?**
A: The CSV file is not stored. It's processed immediately and the data is inserted into the database.

**Q: How do I see if it worked?**
A: Check the response (shows rows_inserted) and verify in Table Editor → trip_stop_events.

**Q: Can I upload multiple files?**
A: Yes, but you need to call the function multiple times (once per file).

---

That's it! Use Postman or the Python script - both are easy! 🚀
