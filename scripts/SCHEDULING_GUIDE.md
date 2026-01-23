# Scheduling Python Script to Run Daily - Complete Guide

This guide shows you how to automatically run the Gmail delay processor script daily.

## 🪟 Option 1: Windows Task Scheduler (Recommended for Windows)

### Step 1: Create a Batch File

Create `run_delay_processor.bat` in the `scripts/` directory:

```batch
@echo off
cd /d "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main\scripts"
python gmail_delay_processor_pandas.py >> logs\gmail_processor_%date:~-4,4%%date:~-7,2%%date:~-10,2%.log 2>&1
```

**Or use full path to Python:**
```batch
@echo off
cd /d "C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main\scripts"
"C:\Python39\python.exe" gmail_delay_processor_pandas.py >> logs\gmail_processor_%date:~-4,4%%date:~-7,2%%date:~-10,2%.log 2>&1
```

### Step 2: Create Logs Directory

```batch
mkdir logs
```

### Step 3: Set Up Task Scheduler

1. **Open Task Scheduler**
   - Press `Win + R`
   - Type `taskschd.msc` and press Enter

2. **Create Basic Task**
   - Click "Create Basic Task" in the right panel
   - Name: `Daily Bus Delay Report Processor`
   - Description: `Processes Gmail emails and updates Supabase database`

3. **Set Trigger**
   - Trigger: `Daily`
   - Start date: Today's date
   - Time: `09:00:00` (or your preferred time)
   - Recur every: `1 days`

4. **Set Action**
   - Action: `Start a program`
   - Program/script: `C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main\scripts\run_delay_processor.bat`
   - Start in: `C:\Users\hp\Desktop\Twilight Git\twilight-fleetzen-main\twilight-fleetzen-main\scripts`

5. **Configure Settings**
   - Check: "Run whether user is logged on or not"
   - Check: "Run with highest privileges" (if needed)
   - Check: "Configure for: Windows 10"

6. **Save**
   - Click "Finish"

### Step 4: Test the Task

1. Right-click the task → "Run"
2. Check the log file in `scripts\logs\` directory
3. Verify emails were processed

### Step 5: View Logs

Logs will be saved as:
- `logs\gmail_processor_20260120.log` (date format: YYYYMMDD)
- Also check `gmail_processor.log` in scripts directory

---

## 🐧 Option 2: Linux/Mac Cron

### Step 1: Make Script Executable

```bash
chmod +x gmail_delay_processor_pandas.py
```

### Step 2: Edit Crontab

```bash
crontab -e
```

### Step 3: Add Cron Job

```bash
# Run daily at 9:00 AM
0 9 * * * cd /path/to/scripts && /usr/bin/python3 gmail_delay_processor_pandas.py >> /path/to/logs/gmail_processor.log 2>&1
```

**Cron Format:**
```
* * * * *
│ │ │ │ │
│ │ │ │ └─── Day of week (0-7, 0 and 7 = Sunday)
│ │ │ └───── Month (1-12)
│ │ └─────── Day of month (1-31)
│ └───────── Hour (0-23)
└─────────── Minute (0-59)
```

**Examples:**
```bash
# Every day at 9 AM
0 9 * * * ...

# Every day at 9:30 AM
30 9 * * * ...

# Every Monday at 9 AM
0 9 * * 1 ...

# Twice daily (9 AM and 6 PM)
0 9,18 * * * ...
```

---

## 🐍 Option 3: Python Schedule Library (Always Running)

Create a scheduler script that runs continuously:

### Create `scheduler.py`:

```python
"""
Scheduler for Gmail Delay Processor
Runs the processor daily at specified time
"""

import schedule
import time
import logging
from datetime import datetime
from gmail_delay_processor_pandas import process_delay_reports

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('scheduler.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

def run_processor():
    """Run the delay report processor"""
    logger.info("=" * 60)
    logger.info("🚀 Starting scheduled delay report processing...")
    logger.info(f"⏰ Time: {datetime.now()}")
    
    try:
        process_delay_reports()
        logger.info("✅ Scheduled processing completed successfully")
    except Exception as e:
        logger.error(f"❌ Error during scheduled processing: {e}")
        # Don't raise - allow scheduler to continue
    
    logger.info("=" * 60)

# Schedule the job
# Run daily at 9:00 AM
schedule.every().day.at("09:00").do(run_processor)

# Or run at specific times
# schedule.every().day.at("09:00").do(run_processor)
# schedule.every().day.at("18:00").do(run_processor)

# Or run every N hours
# schedule.every(6).hours.do(run_processor)

logger.info("📅 Scheduler started")
logger.info("⏰ Next run: Daily at 09:00 AM")
logger.info("Press Ctrl+C to stop")

# Keep the script running
try:
    while True:
        schedule.run_pending()
        time.sleep(60)  # Check every minute
except KeyboardInterrupt:
    logger.info("🛑 Scheduler stopped by user")
```

### Install Schedule Library:

```bash
pip install schedule
```

### Run Scheduler:

```bash
python scheduler.py
```

**Note:** This script must run continuously. Use a service manager or keep it running in background.

---

## ☁️ Option 4: Cloud Services

### AWS Lambda (Serverless)

1. **Package script with dependencies**
2. **Create Lambda function**
3. **Set up EventBridge (CloudWatch Events) trigger**
4. **Schedule: `cron(0 9 * * ? *)`** (daily at 9 AM UTC)

### Google Cloud Functions

1. **Deploy function**
2. **Set up Cloud Scheduler**
3. **Trigger: `0 9 * * *`** (daily at 9 AM)

### Azure Functions

1. **Create Timer Trigger function**
2. **Cron expression: `0 0 9 * * *`** (daily at 9 AM)

---

## 🔄 Option 5: Supabase pg_cron (If Using Edge Function)

If you're using the Edge Function approach, you can schedule it with pg_cron:

```sql
-- Schedule Edge Function to run daily at 9 AM
SELECT cron.schedule(
  'process-delay-reports',
  '0 9 * * *',  -- Daily at 9 AM UTC
  $$
  SELECT
    net.http_post(
      url := 'https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer YOUR_ANON_KEY'
      ),
      body := jsonb_build_object(
        'csv_content', '...',  -- You'd need to fetch CSV first
        'trip_id', '...'
      )
    ) AS request_id;
  $$
);
```

**Note:** This requires fetching CSV from somewhere first (Gmail, S3, etc.)

---

## 🎯 Recommended Setup for Your Use Case

### For Windows (Your Current Setup):

**Best Option: Windows Task Scheduler**

1. ✅ Built into Windows (no extra software)
2. ✅ Runs even when you're not logged in
3. ✅ Reliable and tested
4. ✅ Easy to manage via GUI

**Quick Setup Script:**

Create `setup_scheduler.bat`:

```batch
@echo off
echo Setting up daily scheduler...

REM Create logs directory
if not exist "logs" mkdir logs

REM Create batch file
echo @echo off > run_delay_processor.bat
echo cd /d "%~dp0" >> run_delay_processor.bat
echo python gmail_delay_processor_pandas.py ^>^> logs\gmail_processor_%%date:~-4,4%%%%date:~-7,2%%%%date:~-10,2%%.log 2^>^&1 >> run_delay_processor.bat

echo.
echo Batch file created: run_delay_processor.bat
echo.
echo Now set up Task Scheduler:
echo 1. Open Task Scheduler (Win+R, type: taskschd.msc)
echo 2. Create Basic Task
echo 3. Set trigger: Daily at 9:00 AM
echo 4. Set action: Start program
echo 5. Program: %~dp0run_delay_processor.bat
echo 6. Start in: %~dp0
echo.
pause
```

---

## 🔍 Monitoring & Troubleshooting

### Check if Task Ran

1. **Task Scheduler:**
   - Open Task Scheduler
   - Find your task
   - Check "Last Run Result" (should be 0x0 for success)

2. **Log Files:**
   - Check `logs\gmail_processor_YYYYMMDD.log`
   - Check `gmail_processor.log`

3. **Test Manually:**
   ```bash
   python gmail_delay_processor_pandas.py
   ```

### Common Issues

**Issue: Task doesn't run**
- Check Task Scheduler "History" tab for errors
- Verify Python path is correct
- Check "Run whether user is logged on or not" is enabled
- Verify .env file is accessible

**Issue: "Python not found"**
- Use full path to Python: `C:\Python39\python.exe`
- Or add Python to system PATH

**Issue: "Module not found"**
- Install dependencies: `pip install -r requirements_gmail_processor.txt`
- Or use full Python path with pip

**Issue: "Gmail connection failed"**
- Verify Gmail app password is correct
- Check if IMAP is enabled in Gmail
- Test connection manually first

---

## 📊 Advanced: Multiple Schedules

### Run Twice Daily

**Task Scheduler:**
- Create two tasks:
  - Task 1: Daily at 9:00 AM
  - Task 2: Daily at 6:00 PM

**Cron:**
```bash
0 9,18 * * * cd /path/to/scripts && python3 gmail_delay_processor_pandas.py
```

**Python Schedule:**
```python
schedule.every().day.at("09:00").do(run_processor)
schedule.every().day.at("18:00").do(run_processor)
```

---

## 🔔 Email Notifications (Optional)

Add email notification on completion:

```python
import smtplib
from email.message import EmailMessage

def send_notification(success, rows_processed, errors):
    msg = EmailMessage()
    msg['Subject'] = f"Delay Report Processing - {'Success' if success else 'Failed'}"
    msg['From'] = 'your-email@gmail.com'
    msg['To'] = 'your-email@gmail.com'
    
    msg.set_content(f"""
    Processing completed:
    - Rows processed: {rows_processed}
    - Errors: {errors}
    - Status: {'Success' if success else 'Failed'}
    """)
    
    with smtplib.SMTP_SSL('smtp.gmail.com', 465) as smtp:
        smtp.login('your-email@gmail.com', 'app-password')
        smtp.send_message(msg)
```

---

## ✅ Quick Start Checklist

- [ ] Install Python dependencies: `pip install -r requirements_gmail_processor.txt`
- [ ] Create `.env` file with Gmail and Supabase credentials
- [ ] Test script manually: `python gmail_delay_processor_pandas.py`
- [ ] Create batch file: `run_delay_processor.bat`
- [ ] Set up Windows Task Scheduler
- [ ] Test scheduled run
- [ ] Verify logs are being created
- [ ] Monitor for a few days to ensure reliability

---

## 🎯 Summary

**For Windows (Your Setup):**
- ✅ Use **Windows Task Scheduler** (easiest, most reliable)
- ✅ Runs daily automatically
- ✅ No extra software needed
- ✅ Works even when you're not logged in

**Alternative Options:**
- Linux/Mac: Use cron
- Always-on server: Use Python schedule library
- Cloud: Use AWS Lambda, Google Cloud Functions, etc.

The script will run automatically every day at your specified time! 🚀
