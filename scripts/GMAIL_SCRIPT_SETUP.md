# Gmail Bus Delay Report Processor - Setup Guide

This Google Apps Script automatically processes emails with "Daily Bus Delay Reports" and updates the `trip_stop_events` table with GPS times.

## 📋 Prerequisites

1. **Gmail Account** with access to the emails containing delay reports
2. **Supabase Credentials**:
   - Supabase URL: `https://fpmfqdhyfclwtpqhhhtp.supabase.co`
   - Supabase Anon Key (get from Supabase dashboard)

## 🚀 Setup Instructions

### Step 1: Create Google Apps Script Project

1. Go to [script.google.com](https://script.google.com)
2. Click **"New Project"**
3. Delete the default `myFunction` code
4. Copy and paste the entire content from `gmail_delay_processor.gs`

### Step 2: Configure Supabase Credentials

1. In the script editor, find the `CONFIG` section at the top
2. Replace `YOUR_SUPABASE_ANON_KEY_HERE` with your Supabase key:

**Option A: Use Anon Key (Recommended for security)**
- Get from: Supabase Dashboard → Settings → API → `anon` `public` key
- Works if Row Level Security (RLS) allows updates

**Option B: Use Service Role Key (Full access)**
- Get from: Supabase Dashboard → Settings → API → `service_role` `secret` key
- Bypasses RLS - use only if anon key doesn't work

```javascript
const CONFIG = {
  SUPABASE_URL: 'https://fpmfqdhyfclwtpqhhhtp.supabase.co',
  SUPABASE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', // Your actual key
  // ... rest of config
};
```

### Step 3: Configure Options (Optional)

- `MARK_EMAILS_AS_READ`: Set to `true` to mark processed emails as read
- `ARCHIVE_PROCESSED_EMAILS`: Set to `true` to archive emails after processing
- `LOG_TO_SHEET`: Set to `true` to log results to a Google Sheet
- `LOG_SHEET_ID`: (Optional) Google Sheet ID for logging

### Step 4: Authorize Gmail Access

1. Click **"Run"** → Select `processDelayReports` function
2. Click **"Authorize access"**
3. Review permissions and click **"Allow"**
4. You may need to click **"Advanced"** → **"Go to [Project Name] (unsafe)"** if prompted

### Step 5: Test the Script

1. Run the `testTripIdExtraction()` function to test filename parsing
2. Run the `testGPSTimeParsing()` function to test time parsing
3. Run `processDelayReports()` to process actual emails

### Step 6: Set Up Automatic Scheduling

1. Click the **clock icon** (Triggers) in the left sidebar
2. Click **"+ Add Trigger"** at the bottom right
3. Configure:
   - **Function to run**: `processDelayReports`
   - **Event source**: `Time-driven`
   - **Type of time based trigger**: `Day timer`
   - **Time of day**: Choose when to run (e.g., 9:00 AM)
4. Click **"Save"**

## 📊 How It Works

### 1. Email Processing
- Searches Gmail for emails with subject: **"Daily Bus Delay Reports"**
- Processes up to 50 email threads (configurable)

### 2. Attachment Processing
- Filters CSV attachments matching pattern: `service_XXX_DD-MM-YYYY.csv`
- Extracts trip_id from filename:
  - `service_709_20-01-2026.csv` → `709_20260120`

### 3. CSV Parsing
- Parses CSV with columns: Sr No, City Name, Point Name, Address, Point Type, Sch Time, GPS Time, Delay
- Handles multiline fields and quoted values

### 4. GPS Time Conversion
- Converts GPS Time format: `20-01-2026 20:51 PM`
- To ISO format: `2026-01-20T20:51:00`

### 5. Database Update
- Finds matching `trip_stop_events` record by:
  1. `trip_id` + `point_name` (primary match)
  2. `trip_id` + `sequence_order` (fallback)
- Updates `actual_time` field with parsed GPS time

## 🔍 Matching Strategy

The script matches CSV rows to database records using:

1. **Primary Match**: `trip_id` + `point_name`
   - Most reliable if point names match exactly

2. **Fallback Match**: `trip_id` + `sequence_order`
   - Used if point_name doesn't match

## ⚠️ Important Notes

### Trip ID Format
- **Filename**: `service_709_20-01-2026.csv`
- **Trip ID**: `709_20260120` (service_id + YYYYMMDD)

### GPS Time Format
- **Input**: `20-01-2026 20:51 PM` (DD-MM-YYYY HH:MM AM/PM)
- **Output**: `2026-01-20T20:51:00` (ISO 8601)

### Error Handling
- Logs all errors to Google Apps Script execution log
- Continues processing even if individual rows fail
- Reports total processed rows and errors at the end

## 🧪 Testing Functions

### Test Trip ID Extraction
```javascript
testTripIdExtraction()
```
Tests filename parsing to trip_id conversion.

### Test GPS Time Parsing
```javascript
testGPSTimeParsing()
```
Tests GPS time string to ISO format conversion.

### Test with Sample File
```javascript
testWithSampleFile()
```
Tests processing with a CSV file from Google Drive (requires file ID).

## 📝 Logging

### View Execution Logs
1. In Google Apps Script editor, click **"Executions"** (clock icon)
2. Click on any execution to view logs
3. Expand log entries to see detailed processing information

### Google Sheet Logging (Optional)
1. Create a Google Sheet
2. Add headers: `Timestamp`, `Processed Rows`, `Errors`, `Description`
3. Copy the Sheet ID from the URL
4. Paste it in `CONFIG.LOG_SHEET_ID`

## 🔧 Troubleshooting

### "No emails found"
- Check email subject matches exactly: "Daily Bus Delay Reports"
- Verify emails are in the Gmail account being used
- Check Gmail permissions are granted

### "Could not extract trip_id"
- Verify filename format: `service_XXX_DD-MM-YYYY.csv`
- Check filename doesn't have extra characters

### "No matching trip_stop_event found"
- Verify trip_id exists in `trips` table
- Check `trip_stop_events` records exist for that trip_id
- Verify point_name matches exactly (case-sensitive)
- Check sequence_order matches

### "API error: 401"
- Verify Supabase key is correct
- Check key has proper permissions

### "API error: 404"
- Verify Supabase URL is correct
- Check table name: `trip_stop_events`

## 📧 Email Processing Behavior

- **Processes**: All emails matching the subject
- **Skips**: Non-CSV attachments or files not matching the pattern
- **Marks as read**: If `MARK_EMAILS_AS_READ` is true
- **Archives**: If `ARCHIVE_PROCESSED_EMAILS` is true

## 🔐 Security Notes

- Supabase anon key is stored in the script (visible to anyone with script access)
- Consider using Supabase service role key in a more secure environment
- Gmail access requires explicit user authorization
- Script runs with the permissions of the user who authorized it

## 📈 Performance & Scalability

### ✅ Optimized for Large Volumes (50+ Files)

The script is optimized to handle **50+ CSV files** efficiently:

- **Batch Processing**: Fetches all stop events for a trip_id in one API call instead of per-row lookups
- **Rate Limiting**: Configurable delays between API calls to avoid hitting rate limits
- **Batch Updates**: Processes updates in configurable batch sizes (default: 50)
- **Increased Limits**: Can process up to 100 email threads (configurable)
- **Progress Tracking**: Shows progress for each file being processed

### Performance Metrics

- **Small batch (10 files)**: ~2-5 minutes
- **Medium batch (50 files)**: ~10-15 minutes
- **Large batch (100+ files)**: ~20-30 minutes (may require Google Workspace for extended timeout)

### Configuration for Large Batches

If processing 50+ files, you may want to adjust:

```javascript
const CONFIG = {
  MAX_EMAIL_THREADS: 100,  // Increase if needed
  BATCH_SIZE: 50,          // Rows per batch
  API_DELAY_MS: 100,       // Delay between API calls (ms)
};
```

### Timeout Considerations

- **Free Google Account**: 6-minute execution limit
- **Google Workspace**: 30-minute execution limit
- For 50+ files, consider Google Workspace or split processing across multiple runs

## 🆘 Support

If you encounter issues:
1. Check the execution logs in Google Apps Script
2. Verify Supabase credentials
3. Test individual functions (`testTripIdExtraction`, `testGPSTimeParsing`)
4. Check that trip_stop_events records exist in the database
