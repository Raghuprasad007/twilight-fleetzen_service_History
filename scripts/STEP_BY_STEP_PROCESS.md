# Step-by-Step Process: Gmail Delay Report Processing with Supabase

This document explains exactly what happens when the script runs, step by step.

## 📋 Overview

**Goal**: Read emails with CSV attachments, extract GPS times, and update the `trip_stop_events` table in Supabase.

**Input**: Gmail emails with subject "Daily Bus Delay Reports" containing CSV files  
**Output**: Updated `actual_time` field in `trip_stop_events` table

---

## 🔄 Complete Process Flow

### **STEP 1: Connect to Gmail** 📧

```
Script → Gmail IMAP Server (imap.gmail.com:993)
```

**What happens:**
- Script connects to Gmail using IMAP (Internet Message Access Protocol)
- Authenticates using your Gmail username and app password
- Opens the INBOX folder

**Code:**
```python
mail = imaplib.IMAP4_SSL('imap.gmail.com', 993)
mail.login('your-email@gmail.com', 'app-password')
```

**Result**: ✅ Connected to Gmail

---

### **STEP 2: Search for Emails** 🔍

```
Script → Gmail: "Find emails with subject 'Daily Bus Delay Reports'"
```

**What happens:**
- Searches INBOX for emails matching the subject
- Retrieves email IDs (up to MAX_EMAILS, default: 100)

**Code:**
```python
search_criteria = '(SUBJECT "Daily Bus Delay Reports")'
status, messages = mail.search(None, search_criteria)
email_ids = messages[0].split()
```

**Example Result:**
```
Found 3 emails:
- Email ID: 12345
- Email ID: 12346
- Email ID: 12347
```

---

### **STEP 3: Extract CSV Attachments** 📎

```
For each email:
  Script → Download email → Extract attachments → Filter CSV files
```

**What happens:**
- Downloads each email's content
- Walks through all email parts (body, attachments)
- Finds attachments with filename pattern: `service_XXX_DD-MM-YYYY.csv`
- Extracts the CSV file data

**Code:**
```python
for email_id in email_ids:
    attachments = get_email_attachments(mail, email_id)
    # Checks: filename matches 'service_709_20-01-2026.csv'
```

**Example Result:**
```
Email 12345:
  - service_709_20-01-2026.csv ✅ (matches pattern)
  - service_659_20-01-2026.csv ✅ (matches pattern)
  - delay_summary_20-01-2026.csv ❌ (skipped - doesn't match)

Total: 2 CSV files found
```

---

### **STEP 4: Extract Trip ID from Filename** 🆔

```
Filename: service_709_20-01-2026.csv
    ↓
Extract: service_id = 709, date = 20-01-2026
    ↓
Convert date: 20-01-2026 → 20260120 (YYYYMMDD)
    ↓
Trip ID: 709_20260120
```

**What happens:**
- Parses filename using regex pattern
- Extracts service_id and date
- Converts date from `DD-MM-YYYY` to `YYYYMMDD` format
- Combines: `{service_id}_{YYYYMMDD}`

**Code:**
```python
match = re.match(r'^service_(\d+)_(\d{2})-(\d{2})-(\d{4})\.csv$', filename)
# service_709_20-01-2026.csv
# Group 1: 709 (service_id)
# Group 2: 20 (day)
# Group 3: 01 (month)
# Group 4: 2026 (year)

trip_id = f"{service_id}_{year}{month}{day}"
# Result: "709_20260120"
```

**Example:**
```
service_709_20-01-2026.csv → trip_id: 709_20260120
service_659_20-01-2026.csv → trip_id: 659_20260120
```

---

### **STEP 5: Parse CSV with Pandas** 📊

```
CSV File Data (bytes)
    ↓
pandas.read_csv()
    ↓
DataFrame with columns: Sr No, City Name, Point Name, GPS Time, etc.
```

**What happens:**
- Pandas reads the CSV file
- Automatically handles:
  - Multiline quoted fields (like "Sch Time" with line breaks)
  - Encoding issues
  - Malformed rows
- Creates a DataFrame (table-like structure)

**Code:**
```python
df = pd.read_csv(pd.io.common.BytesIO(csv_data))
# Result: DataFrame with rows and columns
```

**Example DataFrame:**
```
   Sr No  City Name    Point Name              GPS Time        Delay
0      1  Tirupati     BMR Harini Parking      20-01-2026 20:51 PM  -14M
1      2  Tirupati     BMR Harini Parking      20-01-2026 21:15 PM  0M
2      3  Tirupati     RTC Bus Stand           20-01-2026 21:18 PM  -2M
...
```

---

### **STEP 6: Fetch Trip Stop Events from Supabase** 🗄️

```
Script → Supabase API: "Get all trip_stop_events for trip_id = 709_20260120"
    ↓
Supabase → Database: SELECT * FROM trip_stop_events WHERE trip_id = '709_20260120'
    ↓
Returns: List of stop events with id, point_name, sequence_order, actual_time
```

**What happens:**
- Makes ONE API call to Supabase to get ALL stop events for this trip_id
- This is much more efficient than querying one-by-one
- Creates lookup dictionaries for fast matching

**Code:**
```python
response = supabase.table('trip_stop_events')\
    .select('id,point_name,sequence_order,actual_time')\
    .eq('trip_id', '709_20260120')\
    .execute()

stop_events = response.data
# Result: [
#   {'id': 'uuid-1', 'point_name': 'BMR Harini Parking', 'sequence_order': 1, 'actual_time': None},
#   {'id': 'uuid-2', 'point_name': 'RTC Bus Stand', 'sequence_order': 3, 'actual_time': None},
#   ...
# ]
```

**Example Result:**
```
Found 31 stop events for trip_id: 709_20260120
- BMR Harini Parking (seq: 1)
- RTC Bus Stand (seq: 3)
- Leela Mahal Circle (seq: 4)
...
```

---

### **STEP 7: Parse GPS Time from CSV** ⏰

```
CSV GPS Time: "20-01-2026 20:51 PM"
    ↓
Parse: day=20, month=01, year=2026, hour=20, minute=51, ampm=PM
    ↓
Convert 12-hour to 24-hour: 20:51 PM → 20:51 (already 24-hour)
    ↓
ISO Format: "2026-01-20T20:51:00"
```

**What happens:**
- Extracts date and time components from GPS Time string
- Converts 12-hour format (AM/PM) to 24-hour format
- Formats as ISO 8601 timestamp (required by Supabase)

**Code:**
```python
match = re.match(r'(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2})\s+(AM|PM)', gps_time_str)
# "20-01-2026 20:51 PM"
# day=20, month=01, year=2026, hour=20, minute=51, ampm=PM

if ampm == 'PM' and hour != 12:
    hour += 12  # 8 PM → 20

dt = datetime(year, month, day, hour, minute)
iso_string = dt.strftime('%Y-%m-%dT%H:%M:%S')
# Result: "2026-01-20T20:51:00"
```

**Example:**
```
"20-01-2026 20:51 PM" → "2026-01-20T20:51:00"
"21-01-2026 00:03 AM" → "2026-01-21T00:03:00"
"20-01-2026 17:52 PM" → "2026-01-20T17:52:00"
```

---

### **STEP 8: Match CSV Rows to Database Records** 🔗

```
For each CSV row:
  Point Name: "BMR Harini Parking"
      ↓
  Look in stop_events: Find record with point_name = "BMR Harini Parking"
      ↓
  If found: Use that record's ID
  If not found: Try matching by sequence_order (Sr No)
```

**What happens:**
- For each row in the CSV DataFrame:
  1. Get `Point Name` from CSV
  2. Look up in `stop_events_by_point` dictionary (fast lookup)
  3. If not found, try matching by `sequence_order` (Sr No)
  4. If match found, prepare update with the stop event's `id`

**Code:**
```python
# Create lookup dictionaries
stop_events_by_point = {se['point_name']: se for se in stop_events}
stop_events_by_seq = {se['sequence_order']: se for se in stop_events}

for row in df.iterrows():
    point_name = row['Point Name']
    
    # Try by point_name first
    if point_name in stop_events_by_point:
        stop_event = stop_events_by_point[point_name]
    # Fallback to sequence_order
    elif sr_no in stop_events_by_seq:
        stop_event = stop_events_by_seq[sr_no]
    
    if stop_event:
        updates.append({
            'id': stop_event['id'],
            'actual_time': parsed_gps_time
        })
```

**Example Matching:**
```
CSV Row 1:
  Point Name: "BMR Harini Parking"
  GPS Time: "20-01-2026 20:51 PM"
  → Found in DB: id = "uuid-1"
  → Prepare update: {"id": "uuid-1", "actual_time": "2026-01-20T20:51:00"}

CSV Row 2:
  Point Name: "RTC Bus Stand"
  GPS Time: "20-01-2026 21:18 PM"
  → Found in DB: id = "uuid-2"
  → Prepare update: {"id": "uuid-2", "actual_time": "2026-01-20T21:18:00"}
```

---

### **STEP 9: Batch Update Supabase** 💾

```
Prepared Updates: [
  {"id": "uuid-1", "actual_time": "2026-01-20T20:51:00"},
  {"id": "uuid-2", "actual_time": "2026-01-20T21:18:00"},
  ...
]
    ↓
For each update (in batches of 50):
  Script → Supabase API: PATCH /trip_stop_events?id=eq.uuid-1
    Body: {"actual_time": "2026-01-20T20:51:00"}
    ↓
  Supabase → Database: UPDATE trip_stop_events SET actual_time = ... WHERE id = 'uuid-1'
    ↓
  Response: Success (204) or Error
```

**What happens:**
- Processes updates in batches (default: 50 rows per batch)
- For each update:
  - Makes PATCH request to Supabase REST API
  - Updates the `actual_time` field for that specific stop event
  - Waits a small delay (0.1 seconds) to avoid rate limits
- Continues even if some updates fail

**Code:**
```python
for update in updates:
    response = supabase.table('trip_stop_events')\
        .update({'actual_time': update['actual_time']})\
        .eq('id', update['id'])\
        .execute()
    
    if response.data:
        success_count += 1
    else:
        error_count += 1
    
    time.sleep(0.1)  # Rate limiting
```

**Example API Call:**
```http
PATCH https://fpmfqdhyfclwtpqhhhtp.supabase.co/rest/v1/trip_stop_events?id=eq.uuid-1
Headers:
  apikey: your_supabase_key
  Authorization: Bearer your_supabase_key
  Content-Type: application/json
Body:
  {
    "actual_time": "2026-01-20T20:51:00"
  }
```

**Database Update:**
```sql
UPDATE trip_stop_events 
SET actual_time = '2026-01-20T20:51:00' 
WHERE id = 'uuid-1';
```

---

### **STEP 10: Mark Emails as Read** ✅

```
Script → Gmail: "Mark these emails as read"
    ↓
Gmail: Updates email status to "Read"
```

**What happens:**
- Marks processed emails as read (if configured)
- Optionally archives emails (if configured)

**Code:**
```python
if CONFIG['MARK_EMAILS_AS_READ']:
    mail.store(email_id, '+FLAGS', '\\Seen')
```

---

### **STEP 11: Log Results** 📝

```
Script → Log File + Console:
  "Files processed: 2/2"
  "Rows processed: 62"
  "Errors: 0"
```

**What happens:**
- Writes summary to log file
- Displays results in console
- Records any errors for troubleshooting

---

## 📊 Complete Example Flow

Let's trace one complete file through the process:

### **Input Email:**
```
Subject: Daily Bus Delay Reports - 20-01-2026
Attachment: service_709_20-01-2026.csv
```

### **CSV Content (first 3 rows):**
```csv
Sr No,City Name,Point Name,Address,Point Type,Sch Time,GPS Time,Delay
1,Tirupati,BMR Harini Parking,"Near Hotel...",Boarding,"21:05 PM /",20-01-2026 20:51 PM,-14M
2,Tirupati,BMR Harini Parking,Near MS Subbulakshmi Circle,Boarding,"21:15 PM /",20-01-2026 21:15 PM,0M
3,Tirupati,RTC Bus Stand,"IntrCity Boarding Zone...",Boarding,"21:20 PM /",20-01-2026 21:18 PM,-2M
```

### **Processing Steps:**

1. **Extract Trip ID:**
   - Filename: `service_709_20-01-2026.csv`
   - Trip ID: `709_20260120`

2. **Parse CSV:**
   - DataFrame with 31 rows

3. **Fetch from Supabase:**
   ```python
   GET /trip_stop_events?trip_id=eq.709_20260120
   # Returns 31 stop events
   ```

4. **Match and Prepare Updates:**
   ```python
   Row 1: "BMR Harini Parking" + "20-01-2026 20:51 PM"
     → Match: id="uuid-1", point_name="BMR Harini Parking"
     → Update: {"id": "uuid-1", "actual_time": "2026-01-20T20:51:00"}
   
   Row 2: "BMR Harini Parking" + "20-01-2026 21:15 PM"
     → Match: id="uuid-1" (same point, different time - updates same record)
     → Update: {"id": "uuid-1", "actual_time": "2026-01-20T21:15:00"}
   
   Row 3: "RTC Bus Stand" + "20-01-2026 21:18 PM"
     → Match: id="uuid-2", point_name="RTC Bus Stand"
     → Update: {"id": "uuid-2", "actual_time": "2026-01-20T21:18:00"}
   ```

5. **Update Supabase:**
   ```python
   PATCH /trip_stop_events?id=eq.uuid-1
   Body: {"actual_time": "2026-01-20T20:51:00"}
   
   PATCH /trip_stop_events?id=eq.uuid-2
   Body: {"actual_time": "2026-01-20T21:18:00"}
   ```

6. **Database Result:**
   ```sql
   -- Before:
   trip_stop_events:
   id: uuid-1, point_name: "BMR Harini Parking", actual_time: NULL
   id: uuid-2, point_name: "RTC Bus Stand", actual_time: NULL
   
   -- After:
   trip_stop_events:
   id: uuid-1, point_name: "BMR Harini Parking", actual_time: "2026-01-20T20:51:00"
   id: uuid-2, point_name: "RTC Bus Stand", actual_time: "2026-01-20T21:18:00"
   ```

---

## 🔢 API Call Summary

For **50 files** with **30 rows each**:

| Operation | API Calls | Description |
|-----------|-----------|-------------|
| Fetch Stop Events | 50 | One per file (batch fetch) |
| Update Stop Events | 1,500 | One per row (individual updates) |
| **Total** | **1,550** | Much better than 3,000+ with old approach |

---

## ⚠️ Important Notes

1. **Trip ID Format**: Must match database format exactly
   - Filename: `service_709_20-01-2026.csv`
   - Trip ID: `709_20260120` (YYYYMMDD, not DD-MM-YYYY)

2. **Matching Strategy**: 
   - Primary: `point_name` (must match exactly, case-sensitive)
   - Fallback: `sequence_order` (Sr No from CSV)

3. **GPS Time Format**: 
   - Input: `"20-01-2026 20:51 PM"` (DD-MM-YYYY HH:MM AM/PM)
   - Output: `"2026-01-20T20:51:00"` (ISO 8601)

4. **Rate Limiting**: 
   - 0.1 second delay between updates
   - Prevents hitting Supabase rate limits

5. **Error Handling**: 
   - Continues processing even if some rows fail
   - Logs all errors for review

---

## 🎯 End Result

After processing, the `trip_stop_events` table has:
- ✅ `actual_time` field populated with GPS times from CSV
- ✅ Accurate timestamps for when the bus actually reached each stop
- ✅ Data ready for punctuality analysis and reporting
