# Step-by-Step Guide: Using the Process Delay CSV Edge Function

Complete guide to deploy and use the Edge Function for processing CSV files.

---

## 📋 Prerequisites

Before you start, make sure you have:

- ✅ Supabase project created
- ✅ Supabase CLI installed (for deployment)
- ✅ CSV file ready (format: `service_XXX_DD-MM-YYYY.csv`)
- ✅ Supabase anon key (for authentication)

---

## 🚀 STEP 1: Install Supabase CLI

### Windows:

1. **Download Supabase CLI:**
   - Go to: https://github.com/supabase/cli/releases
   - Download: `supabase_windows_amd64.zip`

2. **Extract and Add to PATH:**
   - Extract the zip file
   - Copy `supabase.exe` to a folder (e.g., `C:\supabase\`)
   - Add to PATH:
     - Right-click "This PC" → Properties
     - Advanced System Settings → Environment Variables
     - Edit "Path" → Add `C:\supabase\`

3. **Verify Installation:**
   ```bash
   supabase --version
   ```

### Mac/Linux:

```bash
brew install supabase/tap/supabase
# OR
npm install -g supabase
```

---

## 🔐 STEP 2: Login to Supabase

1. **Login via CLI:**
   ```bash
   supabase login
   ```
   - This will open your browser
   - Authorize the CLI

2. **Link Your Project:**
   ```bash
   cd "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main"
   supabase link --project-ref YOUR_PROJECT_REF
   ```
   
   **How to find Project Ref:**
   - Go to Supabase Dashboard: https://app.supabase.com
   - Select your project
   - Go to Settings → General
   - Copy "Reference ID" (looks like: `abcdefghijklmnop`)

---

## 📦 STEP 3: Deploy the Edge Function

1. **Navigate to Project Root:**
   ```bash
   cd "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main"
   ```

2. **Deploy the Function:**
   ```bash
   supabase functions deploy process-delay-csv
   ```

3. **Wait for Deployment:**
   - You'll see: `Deploying function process-delay-csv...`
   - Then: `Function process-delay-csv deployed successfully!`
   - Note the URL: `https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv`

---

## 🔑 STEP 4: Get Your Supabase Credentials

1. **Go to Supabase Dashboard:**
   - Visit: https://app.supabase.com
   - Select your project

2. **Get Anon Key:**
   - Go to: Settings → API
   - Copy "anon public" key
   - This is your `YOUR_ANON_KEY`

3. **Get Project URL:**
   - Same page: Settings → API
   - Copy "Project URL"
   - This is your `YOUR_PROJECT_URL`

---

## 🧪 STEP 5: Test the Function

### Method 1: Using cURL (Command Line)

1. **Open Command Prompt or PowerShell**

2. **Navigate to your CSV file location:**
   ```bash
   cd "C:\Users\hp\Downloads"
   ```

3. **Test with your CSV file:**
   ```bash
   curl -X POST ^
     "https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv" ^
     -H "Authorization: Bearer YOUR_ANON_KEY" ^
     -F "file=@service_709_20-01-2026.csv"
   ```

   **Replace:**
   - `YOUR_PROJECT` with your project reference
   - `YOUR_ANON_KEY` with your anon key
   - `service_709_20-01-2026.csv` with your actual filename

4. **Expected Response:**
   ```json
   {
     "success": true,
     "trip_id": "709_20260120",
     "rows_processed": 31,
     "errors": 0,
     "details": {
       "total_rows": 31,
       "matched_rows": 31,
       "unmatched_points": []
     }
   }
   ```

### Method 2: Using Python Script

1. **Create test script `test_edge_function.py`:**

```python
import requests
import os

# Configuration
SUPABASE_URL = "https://YOUR_PROJECT.supabase.co"
SUPABASE_ANON_KEY = "YOUR_ANON_KEY"
CSV_FILE_PATH = r"C:\Users\hp\Downloads\service_709_20-01-2026.csv"

# Read CSV file
with open(CSV_FILE_PATH, 'rb') as f:
    csv_data = f.read()

# Prepare request
url = f"{SUPABASE_URL}/functions/v1/process-delay-csv"
files = {
    'file': (os.path.basename(CSV_FILE_PATH), csv_data, 'text/csv')
}
headers = {
    'Authorization': f'Bearer {SUPABASE_ANON_KEY}'
}

# Send request
print("🚀 Sending CSV to Edge Function...")
response = requests.post(url, files=files, headers=headers)

# Print result
print(f"Status Code: {response.status_code}")
print(f"Response: {response.json()}")
```

2. **Run the script:**
   ```bash
   python test_edge_function.py
   ```

### Method 3: Using Postman

1. **Open Postman**

2. **Create New Request:**
   - Method: `POST`
   - URL: `https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv`

3. **Set Headers:**
   - Key: `Authorization`
   - Value: `Bearer YOUR_ANON_KEY`

4. **Set Body:**
   - Select: `form-data`
   - Key: `file` (type: File)
   - Value: Select your CSV file
   - Key: `trip_id` (type: Text, optional)
   - Value: `709_20260120` (if not in filename)

5. **Click Send**

---

## 🔄 STEP 6: Integrate with Python Script

Modify your Python script to use the Edge Function:

### Update `gmail_delay_processor_pandas.py`:

Add this function:

```python
import requests

def upload_csv_to_edge_function(csv_data: bytes, filename: str, trip_id: str):
    """Upload CSV to Edge Function for processing"""
    SUPABASE_URL = os.getenv('SUPABASE_URL', 'https://YOUR_PROJECT.supabase.co')
    SUPABASE_ANON_KEY = os.getenv('SUPABASE_ANON_KEY', '')
    
    url = f"{SUPABASE_URL}/functions/v1/process-delay-csv"
    
    files = {
        'file': (filename, csv_data, 'text/csv')
    }
    
    data = {
        'trip_id': trip_id
    }
    
    headers = {
        'Authorization': f'Bearer {SUPABASE_ANON_KEY}'
    }
    
    try:
        response = requests.post(url, files=files, data=data, headers=headers)
        response.raise_for_status()
        result = response.json()
        
        if result.get('success'):
            logger.info(f"   ✅ Edge Function processed {result['rows_processed']} rows")
            return result
        else:
            logger.error(f"   ❌ Edge Function error: {result.get('message')}")
            return None
    except Exception as e:
        logger.error(f"   ❌ Error calling Edge Function: {e}")
        return None
```

Then modify `process_csv_attachment` function:

```python
def process_csv_attachment(attachment, fileName):
    try:
        # Extract trip_id
        trip_id = extract_trip_id_from_filename(fileName)
        
        if not trip_id:
            return {
                'success': False,
                'error': f'Could not extract trip_id from filename: {fileName}',
                'rows_processed': 0
            }
        
        logger.log(f"   🆔 Trip ID: {trip_id}")
        
        # Get CSV content
        csv_blob = attachment.getAs(MimeType.PLAIN_TEXT)
        csv_content = csv_blob.getDataAsString()
        
        # Upload to Edge Function
        result = upload_csv_to_edge_function(
            csv_content.encode('utf-8'),
            fileName,
            trip_id
        )
        
        if result:
            return {
                'success': True,
                'rows_processed': result.get('rows_processed', 0),
                'errors': result.get('errors', 0),
                'trip_id': trip_id
            }
        else:
            return {
                'success': False,
                'error': 'Edge Function processing failed',
                'rows_processed': 0
            }
    
    except Exception as error:
        return {
            'success': False,
            'error': error.toString(),
            'rows_processed': 0
        }
```

---

## 📝 STEP 7: Add to .env File

Add these to your `.env` file:

```env
# Supabase Configuration
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=your_anon_key_here
```

---

## ✅ STEP 8: Verify It Works

1. **Check Supabase Dashboard:**
   - Go to: Edge Functions → `process-delay-csv`
   - Check "Logs" tab
   - You should see processing logs

2. **Check Database:**
   - Go to: Table Editor → `trip_stop_events`
   - Filter by your `trip_id`
   - Verify `actual_time` fields are updated

3. **Test with Multiple Files:**
   - Process a few CSV files
   - Verify all updates correctly

---

## 🐛 Troubleshooting

### Error: "Function not found"

**Solution:**
- Make sure you deployed: `supabase functions deploy process-delay-csv`
- Check function name matches exactly
- Verify you're using the correct project

### Error: "Unauthorized" or 401

**Solution:**
- Check your `Authorization` header: `Bearer YOUR_ANON_KEY`
- Verify anon key is correct
- Make sure there's a space after "Bearer"

### Error: "No trip_stop_events found"

**Solution:**
- Verify `trip_id` exists in `trips` table
- Check that `trip_stop_events` records exist for that `trip_id`
- Verify trip_id format: `709_20260120` (not `709_20-01-2026`)

### Error: "Could not extract trip_id"

**Solution:**
- Filename must match: `service_709_20-01-2026.csv`
- Or provide `trip_id` explicitly:
  - Query param: `?trip_id=709_20260120`
  - Header: `X-Trip-ID: 709_20260120`
  - Form data: `trip_id=709_20260120`

### Error: "No CSV content provided"

**Solution:**
- Check file is being sent correctly
- Verify Content-Type header
- For multipart: use `-F "file=@filename.csv"`
- For JSON: use `"csv_content": "..."`

---

## 📊 Example: Complete Workflow

### 1. Deploy Function:
```bash
supabase functions deploy process-delay-csv
```

### 2. Test with cURL:
```bash
curl -X POST \
  "https://abcdefghijklmnop.supabase.co/functions/v1/process-delay-csv" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -F "file=@service_709_20-01-2026.csv"
```

### 3. Check Response:
```json
{
  "success": true,
  "trip_id": "709_20260120",
  "rows_processed": 31,
  "errors": 0
}
```

### 4. Verify in Database:
- Go to Supabase Dashboard
- Table Editor → `trip_stop_events`
- Filter: `trip_id = 709_20260120`
- Check `actual_time` column is populated

---

## 🎯 Quick Reference

### Function URL:
```
https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv
```

### Required Headers:
```
Authorization: Bearer YOUR_ANON_KEY
```

### Request Methods:
- **Multipart Form Data** (Recommended): `-F "file=@filename.csv"`
- **JSON**: `{"csv_content": "...", "filename": "...", "trip_id": "..."}`
- **Raw CSV**: `--data-binary "@filename.csv"` with `X-Filename` header

### Trip ID Format:
- **Filename**: `service_709_20-01-2026.csv`
- **Trip ID**: `709_20260120` (service_id + YYYYMMDD)

---

## 🚀 Next Steps

1. ✅ Deploy the function
2. ✅ Test with one CSV file
3. ✅ Integrate with your Python script
4. ✅ Set up automatic processing
5. ✅ Monitor logs in Supabase Dashboard

---

## 💡 Tips

- **Use multipart/form-data** for file uploads (easiest)
- **Trip ID in filename** is automatic (no need to provide separately)
- **Check logs** in Supabase Dashboard for debugging
- **Test with one file first** before processing many files
- **Monitor database** to verify updates are working

---

That's it! Your Edge Function is ready to process CSV files and update your database! 🎉
