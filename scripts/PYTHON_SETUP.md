# Python Gmail Delay Processor Setup Guide

This Python script uses **pandas** for efficient CSV processing and handles Gmail emails with delay report attachments.

## 🎯 Advantages of Python + Pandas Solution

✅ **Better CSV Handling**: Pandas automatically handles multiline fields, encoding issues, and malformed data  
✅ **More Powerful**: Better error handling, logging, and data manipulation  
✅ **Easier Debugging**: Can run locally, test with sample files, use debugger  
✅ **No Time Limits**: Unlike Google Apps Script (6-30 min), Python can run as long as needed  
✅ **Better for Large Files**: Pandas is optimized for large datasets  
✅ **Flexible**: Can easily add features like data validation, reporting, etc.

## 📋 Prerequisites

1. **Python 3.8+** installed
2. **Gmail App Password** (not regular password)
3. **Supabase Credentials**

## 🚀 Setup Instructions

### Step 1: Install Dependencies

```bash
pip install -r requirements_gmail_processor.txt
```

Or install individually:
```bash
pip install pandas supabase python-dotenv
```

### Step 2: Enable Gmail IMAP Access

1. Go to your Google Account: https://myaccount.google.com/
2. Navigate to **Security** → **2-Step Verification** (enable if not already)
3. Go to **App Passwords**: https://myaccount.google.com/apppasswords
4. Generate a new app password for "Mail"
5. Copy the 16-character password (you'll use this in .env)

### Step 3: Configure Environment Variables

Create a `.env` file in the `scripts/` directory:

```env
# Gmail Configuration
GMAIL_USERNAME=your-email@gmail.com
GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx

# Supabase Configuration
SUPABASE_URL=https://fpmfqdhyfclwtpqhhhtp.supabase.co
SUPABASE_KEY=your_supabase_anon_or_service_role_key
```

**Important**: Use the **app password** (16 characters with spaces), not your regular Gmail password.

### Step 4: Test the Script

**Test Functions:**
```bash
# Test trip_id extraction
python gmail_delay_processor_pandas.py --test-trip-id

# Test GPS time parsing
python gmail_delay_processor_pandas.py --test-gps-time

# Test with a local CSV file (without Gmail)
python gmail_delay_processor_pandas.py --test-file path/to/service_709_20-01-2026.csv
```

**Run Full Processing:**
```bash
cd scripts
python gmail_delay_processor_pandas.py
```

## ⚙️ Configuration Options

You can modify the `CONFIG` dictionary in the script:

```python
CONFIG = {
    'MAX_EMAILS': 100,              # Max emails to process
    'BATCH_SIZE': 50,               # Rows per batch
    'API_DELAY_SECONDS': 0.1,       # Delay between API calls
    'MARK_EMAILS_AS_READ': True,    # Mark processed emails as read
    'ARCHIVE_PROCESSED_EMAILS': False,
    'LOG_LEVEL': 'INFO',            # DEBUG, INFO, WARNING, ERROR
    'LOG_FILE': 'gmail_processor.log',
}
```

## 📊 How It Works

### 1. Gmail Connection
- Connects to Gmail via IMAP
- Searches for emails with subject "Daily Bus Delay Reports"
- Extracts CSV attachments matching pattern: `service_XXX_DD-MM-YYYY.csv`

### 2. CSV Processing with Pandas
- Uses `pd.read_csv()` which automatically handles:
  - Multiline quoted fields
  - Encoding issues
  - Malformed rows
  - Data type inference
- Much more robust than manual CSV parsing

### 3. Trip ID Extraction
- Filename: `service_709_20-01-2026.csv`
- Trip ID: `709_20260120` (service_id + YYYYMMDD)

### 4. GPS Time Parsing
- Input: `"20-01-2026 20:51 PM"`
- Output: `"2026-01-20T20:51:00"` (ISO format)

### 5. Database Updates
- Fetches all `trip_stop_events` for a trip_id in one call
- Matches CSV rows to database records (by point_name or sequence_order)
- Batch updates with rate limiting

## 🔄 Scheduling (Optional)

### Option 1: Windows Task Scheduler
1. Open Task Scheduler
2. Create Basic Task
3. Set trigger (daily at specific time)
4. Action: Start a program
5. Program: `python`
6. Arguments: `C:\path\to\gmail_delay_processor_pandas.py`
7. Start in: `C:\path\to\scripts\`

### Option 2: Linux/Mac Cron
```bash
# Edit crontab
crontab -e

# Add line (runs daily at 9 AM)
0 9 * * * cd /path/to/scripts && /usr/bin/python3 gmail_delay_processor_pandas.py >> /path/to/logs/gmail_processor.log 2>&1
```

### Option 3: Python Schedule Library
Create a scheduler script:
```python
import schedule
import time
from gmail_delay_processor_pandas import process_delay_reports

# Schedule daily at 9 AM
schedule.every().day.at("09:00").do(process_delay_reports)

while True:
    schedule.run_pending()
    time.sleep(60)
```

## 📈 Performance

### For 50 Files (30-50 rows each):

| Metric | Value |
|--------|-------|
| CSV Parsing | ~1-2 seconds (pandas is fast!) |
| Database Lookups | ~50 API calls (1 per file) |
| Database Updates | ~1,500 API calls (1 per row) |
| Total Time | ~10-15 minutes |
| Memory Usage | Low (pandas is efficient) |

### Optimization Tips

**For Faster Processing:**
```python
'API_DELAY_SECONDS': 0.05,  # Reduce delay
'BATCH_SIZE': 100,          # Larger batches
```

**For More Reliable Processing:**
```python
'API_DELAY_SECONDS': 0.2,   # Increase delay
'BATCH_SIZE': 25,           # Smaller batches
```

## 🐛 Troubleshooting

### "IMAP connection failed"
- Verify Gmail username and app password
- Check if IMAP is enabled in Gmail settings
- Try enabling "Less secure app access" (if available)

### "No module named 'supabase'"
```bash
pip install supabase
```

### "No module named 'pandas'"
```bash
pip install pandas
```

### "Could not extract trip_id"
- Verify filename format: `service_XXX_DD-MM-YYYY.csv`
- Check for extra characters in filename

### "No trip_stop_events found"
- Verify trip_id exists in `trips` table
- Check that `trip_stop_events` records exist
- Verify point_name matches exactly (case-sensitive)

### "API rate limit exceeded"
- Increase `API_DELAY_SECONDS` to 0.2 or 0.5
- Reduce `BATCH_SIZE` to 25
- Check Supabase dashboard for rate limit status

## 📝 Logging

Logs are written to:
- **Console**: Real-time output
- **File**: `gmail_processor.log` (in script directory)

Log levels:
- `DEBUG`: Detailed information
- `INFO`: General information (default)
- `WARNING`: Warnings
- `ERROR`: Errors only

## 🔐 Security Notes

- **Never commit `.env` file** to version control
- Use **app password**, not regular Gmail password
- Consider using **service_role key** only on secure servers
- For production, use environment variables or secret management

## 🆚 Python vs Google Apps Script

| Feature | Python + Pandas | Google Apps Script |
|---------|----------------|---------------------|
| CSV Parsing | ✅ Excellent (pandas) | ⚠️ Manual parsing |
| Execution Time | ✅ Unlimited | ❌ 6-30 min limit |
| Debugging | ✅ Full debugger | ⚠️ Limited |
| Local Testing | ✅ Easy | ❌ Requires Gmail |
| Error Handling | ✅ Excellent | ⚠️ Basic |
| Large Files | ✅ Optimized | ⚠️ May timeout |
| Setup Complexity | ⚠️ Medium | ✅ Easy |
| Scheduling | ⚠️ External needed | ✅ Built-in |

## 📚 Additional Features You Can Add

1. **Data Validation**: Validate GPS times, check for duplicates
2. **Reporting**: Generate summary reports, send notifications
3. **Retry Logic**: Retry failed updates automatically
4. **Progress Tracking**: Save progress to resume if interrupted
5. **Email Notifications**: Send summary email after processing
6. **Database Backup**: Backup before updates

## 🆘 Support

If you encounter issues:
1. Check the log file: `gmail_processor.log`
2. Verify Gmail credentials
3. Test with a single email first
4. Check Supabase dashboard for API errors
5. Verify trip_stop_events records exist in database
