"""
Gmail Bus Delay Report Processor (Python + Pandas)

This script:
1. Reads emails with subject "Daily Bus Delay Reports" from Gmail
2. Extracts CSV attachments
3. Uses pandas for efficient CSV processing
4. Parses trip_id from filename (service_XXX_DD-MM-YYYY.csv)
5. Updates trip_stop_events table with GPS Time as actual_time

Requirements:
    pip install pandas supabase imaplib email python-dotenv

Setup:
1. Enable Gmail IMAP access
2. Create app password in Gmail
3. Set environment variables in .env file
4. Run: python gmail_delay_processor_pandas.py
"""

import os
import re
import imaplib
import email
from email.header import decode_header
from datetime import datetime
import pandas as pd
import time
from typing import List, Dict, Optional, Tuple
from dotenv import load_dotenv
from supabase import create_client, Client
import logging

# Load environment variables
load_dotenv()

# ===============================
# CONFIGURATION
# ===============================
CONFIG = {
    # Gmail Configuration
    'GMAIL_IMAP_SERVER': 'imap.gmail.com',
    'GMAIL_IMAP_PORT': 993,
    'GMAIL_USERNAME': os.getenv('GMAIL_USERNAME', ''),
    'GMAIL_APP_PASSWORD': os.getenv('GMAIL_APP_PASSWORD', ''),  # Gmail App Password
    
    # Email Search
    'EMAIL_SUBJECT': 'Daily Bus Delay Reports',
    'MAX_EMAILS': 100,
    
    # Supabase Configuration
    'SUPABASE_URL': os.getenv('SUPABASE_URL', 'https://fpmfqdhyfclwtpqhhhtp.supabase.co'),
    'SUPABASE_KEY': os.getenv('SUPABASE_KEY', ''),  # Supabase anon or service_role key
    
    # Processing Options
    'MARK_EMAILS_AS_READ': True,
    'ARCHIVE_PROCESSED_EMAILS': False,
    
    # Batch Processing
    'BATCH_SIZE': 50,  # Rows per batch
    'API_DELAY_SECONDS': 0.1,  # Delay between API calls (seconds)
    
    # Logging
    'LOG_LEVEL': 'INFO',
    'LOG_FILE': 'gmail_processor.log',
}

# Setup logging
logging.basicConfig(
    level=getattr(logging, CONFIG['LOG_LEVEL']),
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(CONFIG['LOG_FILE']),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

# Initialize Supabase client
supabase: Optional[Client] = None
if CONFIG['SUPABASE_KEY']:
    try:
        supabase = create_client(CONFIG['SUPABASE_URL'], CONFIG['SUPABASE_KEY'])
        logger.info("✅ Supabase client initialized")
    except Exception as e:
        logger.error(f"❌ Failed to initialize Supabase client: {e}")
        supabase = None


# ===============================
# EMAIL PROCESSING
# ===============================
def connect_gmail() -> Optional[imaplib.IMAP4_SSL]:
    """Connect to Gmail IMAP server"""
    try:
        mail = imaplib.IMAP4_SSL(CONFIG['GMAIL_IMAP_SERVER'], CONFIG['GMAIL_IMAP_PORT'])
        mail.login(CONFIG['GMAIL_USERNAME'], CONFIG['GMAIL_APP_PASSWORD'])
        logger.info("✅ Connected to Gmail")
        return mail
    except Exception as e:
        logger.error(f"❌ Failed to connect to Gmail: {e}")
        return None


def search_emails(mail: imaplib.IMAP4_SSL, subject: str) -> List[str]:
    """Search for emails with specific subject"""
    try:
        mail.select('INBOX')
        search_criteria = f'(SUBJECT "{subject}")'
        status, messages = mail.search(None, search_criteria)
        
        if status != 'OK':
            logger.warning("⚠️  Email search failed")
            return []
        
        email_ids = messages[0].split()
        # Limit to MAX_EMAILS
        email_ids = email_ids[-CONFIG['MAX_EMAILS']:] if len(email_ids) > CONFIG['MAX_EMAILS'] else email_ids
        
        logger.info(f"📧 Found {len(email_ids)} email(s)")
        return [email_id.decode() for email_id in email_ids]
    except Exception as e:
        logger.error(f"❌ Error searching emails: {e}")
        return []


def get_email_attachments(mail: imaplib.IMAP4_SSL, email_id: str) -> List[Dict]:
    """Extract CSV attachments from email"""
    attachments = []
    
    try:
        status, msg_data = mail.fetch(email_id, '(RFC822)')
        
        if status != 'OK':
            return attachments
        
        email_body = msg_data[0][1]
        email_message = email.message_from_bytes(email_body)
        
        # Decode subject
        subject = decode_header(email_message['Subject'])[0][0]
        if isinstance(subject, bytes):
            subject = subject.decode()
        
        logger.info(f"📬 Processing email: {subject}")
        
        # Walk through email parts
        for part in email_message.walk():
            if part.get_content_disposition() == 'attachment':
                filename = part.get_filename()
                
                if filename:
                    # Decode filename if needed
                    decoded_filename = decode_header(filename)[0][0]
                    if isinstance(decoded_filename, bytes):
                        decoded_filename = decoded_filename.decode()
                    
                    # Check if it's a CSV matching our pattern
                    if re.match(r'^service_\d+_\d{2}-\d{2}-\d{4}\.csv$', decoded_filename):
                        file_data = part.get_payload(decode=True)
                        attachments.append({
                            'filename': decoded_filename,
                            'data': file_data,
                            'email_id': email_id,
                            'subject': subject
                        })
                        logger.info(f"   📎 Found attachment: {decoded_filename}")
        
        return attachments
    
    except Exception as e:
        logger.error(f"❌ Error processing email {email_id}: {e}")
        return attachments


# ===============================
# FILENAME PARSING
# ===============================
def extract_trip_id_from_filename(filename: str) -> Optional[str]:
    """
    Extract trip_id from filename
    Pattern: service_709_20-01-2026.csv -> 709_20260120
    """
    match = re.match(r'^service_(\d+)_(\d{2})-(\d{2})-(\d{4})\.csv$', filename)
    
    if not match:
        return None
    
    service_id = match.group(1)
    day = match.group(2)
    month = match.group(3)
    year = match.group(4)
    
    # Format: YYYYMMDD
    date_str = f"{year}{month}{day}"
    
    # Trip ID format: service_id_YYYYMMDD
    return f"{service_id}_{date_str}"


# ===============================
# CSV PROCESSING WITH PANDAS
# ===============================
def parse_csv_with_pandas(csv_data: bytes) -> Optional[pd.DataFrame]:
    """Parse CSV using pandas (handles multiline fields automatically)"""
    try:
        # Read CSV with pandas - it handles multiline quoted fields automatically
        df = pd.read_csv(
            pd.io.common.BytesIO(csv_data),
            encoding='utf-8',
            quotechar='"',
            skipinitialspace=True,
            on_bad_lines='skip'  # Skip malformed lines
        )
        
        # Clean column names (remove extra spaces)
        df.columns = df.columns.str.strip()
        
        # Required columns
        required_columns = ['Sr No', 'City Name', 'Point Name', 'GPS Time']
        missing_columns = [col for col in required_columns if col not in df.columns]
        
        if missing_columns:
            logger.warning(f"⚠️  Missing columns: {missing_columns}")
            return None
        
        # Filter out rows with missing essential data
        df = df.dropna(subset=['Point Name', 'GPS Time'])
        
        logger.info(f"   📊 Parsed {len(df)} valid rows from CSV")
        return df
    
    except Exception as e:
        logger.error(f"❌ Error parsing CSV with pandas: {e}")
        return None


def parse_gps_time(gps_time_str: str) -> Optional[str]:
    """
    Parse GPS time string to ISO format
    Input: "20-01-2026 20:51 PM"
    Output: "2026-01-20T20:51:00"
    """
    if not gps_time_str or pd.isna(gps_time_str):
        return None
    
    try:
        # Clean the string
        gps_time_str = str(gps_time_str).strip()
        
        # Pattern: DD-MM-YYYY HH:MM AM/PM
        match = re.match(r'(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2})\s+(AM|PM)', gps_time_str, re.IGNORECASE)
        
        if not match:
            logger.warning(f"⚠️  Could not parse GPS time: {gps_time_str}")
            return None
        
        day = int(match.group(1))
        month = int(match.group(2))
        year = int(match.group(3))
        hour = int(match.group(4))
        minute = int(match.group(5))
        ampm = match.group(6).upper()
        
        # Convert 12-hour to 24-hour format
        if ampm == 'PM' and hour != 12:
            hour += 12
        elif ampm == 'AM' and hour == 12:
            hour = 0
        
        # Create datetime and format as ISO
        dt = datetime(year, month, day, hour, minute)
        return dt.strftime('%Y-%m-%dT%H:%M:%S')
    
    except Exception as e:
        logger.warning(f"⚠️  Error parsing GPS time '{gps_time_str}': {e}")
        return None


# ===============================
# SUPABASE OPERATIONS
# ===============================
def fetch_trip_stop_events(trip_id: str) -> List[Dict]:
    """Fetch all trip_stop_events for a trip_id"""
    if not supabase:
        logger.error("❌ Supabase client not initialized")
        return []
    
    try:
        response = supabase.table('trip_stop_events')\
            .select('id,point_name,sequence_order,actual_time')\
            .eq('trip_id', trip_id)\
            .execute()
        
        if response.data:
            logger.info(f"   🔍 Found {len(response.data)} stop events for trip_id: {trip_id}")
            return response.data
        else:
            logger.warning(f"   ⚠️  No stop events found for trip_id: {trip_id}")
            return []
    
    except Exception as e:
        logger.error(f"❌ Error fetching trip_stop_events: {e}")
        return []


def update_actual_time_batch(updates: List[Dict]) -> Tuple[int, int]:
    """
    Batch update actual_time for multiple stop events
    Returns: (success_count, error_count)
    """
    if not supabase:
        logger.error("❌ Supabase client not initialized")
        return (0, len(updates))
    
    if not updates:
        return (0, 0)
    
    success_count = 0
    error_count = 0
    batch_size = CONFIG['BATCH_SIZE']
    
    # Process in batches
    for i in range(0, len(updates), batch_size):
        batch = updates[i:i + batch_size]
        
        for update in batch:
            try:
                response = supabase.table('trip_stop_events')\
                    .update({'actual_time': update['actual_time']})\
                    .eq('id', update['id'])\
                    .execute()
                
                if response.data:
                    success_count += 1
                else:
                    error_count += 1
                    logger.warning(f"   ⚠️  Update failed for {update.get('point_name', 'unknown')}")
                
                # Rate limiting
                if CONFIG['API_DELAY_SECONDS'] > 0:
                    time.sleep(CONFIG['API_DELAY_SECONDS'])
            
            except Exception as e:
                error_count += 1
                logger.error(f"   ❌ Exception updating {update.get('point_name', 'unknown')}: {e}")
        
        # Delay between batches
        if i + batch_size < len(updates) and CONFIG['API_DELAY_SECONDS'] > 0:
            time.sleep(CONFIG['API_DELAY_SECONDS'] * 2)
    
    return (success_count, error_count)


# ===============================
# MAIN PROCESSING
# ===============================
def process_csv_attachment(filename: str, csv_data: bytes) -> Dict:
    """Process a single CSV attachment"""
    trip_id = extract_trip_id_from_filename(filename)
    
    if not trip_id:
        return {
            'success': False,
            'error': f'Could not extract trip_id from filename: {filename}',
            'rows_processed': 0
        }
    
    logger.info(f"   🆔 Trip ID: {trip_id}")
    
    # Parse CSV with pandas
    df = parse_csv_with_pandas(csv_data)
    
    if df is None or len(df) == 0:
        return {
            'success': False,
            'error': 'No valid data rows found in CSV',
            'rows_processed': 0
        }
    
    # Fetch all stop events for this trip_id
    stop_events = fetch_trip_stop_events(trip_id)
    
    if not stop_events:
        return {
            'success': False,
            'error': f'No trip_stop_events found for trip_id: {trip_id}',
            'rows_processed': 0
        }
    
    # Create lookup dictionaries for fast matching
    stop_events_by_point = {se['point_name']: se for se in stop_events}
    stop_events_by_seq = {se['sequence_order']: se for se in stop_events if se.get('sequence_order')}
    
    # Prepare updates
    updates = []
    
    for idx, row in df.iterrows():
        gps_time_str = row.get('GPS Time', '')
        actual_time = parse_gps_time(gps_time_str)
        
        if not actual_time:
            continue
        
        point_name = str(row.get('Point Name', '')).strip()
        sr_no = row.get('Sr No', None)
        
        # Try to find matching stop event
        stop_event = None
        
        # First try by point_name
        if point_name in stop_events_by_point:
            stop_event = stop_events_by_point[point_name]
        # Fallback to sequence_order
        elif sr_no is not None and not pd.isna(sr_no):
            seq_order = int(sr_no) if isinstance(sr_no, (int, float)) else None
            if seq_order and seq_order in stop_events_by_seq:
                stop_event = stop_events_by_seq[seq_order]
        
        if stop_event:
            updates.append({
                'id': stop_event['id'],
                'actual_time': actual_time,
                'point_name': point_name
            })
        else:
            logger.warning(f"   ⚠️  Row {idx + 1}: No match for point: {point_name}")
    
    logger.info(f"   📝 Prepared {len(updates)} updates")
    
    # Batch update
    success_count, error_count = update_actual_time_batch(updates)
    
    return {
        'success': True,
        'rows_processed': success_count,
        'errors': error_count,
        'trip_id': trip_id
    }


def process_delay_reports():
    """Main function to process all delay reports"""
    logger.info("🚀 Starting Daily Bus Delay Report Processing...")
    
    # Connect to Gmail
    mail = connect_gmail()
    if not mail:
        logger.error("❌ Cannot proceed without Gmail connection")
        return
    
    try:
        # Search for emails
        email_ids = search_emails(mail, CONFIG['EMAIL_SUBJECT'])
        
        if not email_ids:
            logger.info("ℹ️  No emails found")
            return
        
        # Collect all CSV attachments
        all_attachments = []
        
        for email_id in email_ids:
            attachments = get_email_attachments(mail, email_id)
            all_attachments.extend(attachments)
        
        logger.info(f"📎 Found {len(all_attachments)} CSV attachment(s) to process")
        
        if not all_attachments:
            logger.info("ℹ️  No CSV attachments found")
            return
        
        # Process all attachments
        total_processed = 0
        total_errors = 0
        processed_files = 0
        
        for idx, attachment in enumerate(all_attachments, 1):
            logger.info(f"\n📎 [{idx}/{len(all_attachments)}] Processing: {attachment['filename']}")
            
            try:
                result = process_csv_attachment(attachment['filename'], attachment['data'])
                
                if result['success']:
                    total_processed += result['rows_processed']
                    processed_files += 1
                    logger.info(f"   ✅ Successfully processed {result['rows_processed']} rows")
                else:
                    total_errors += 1
                    logger.error(f"   ❌ Error: {result.get('error', 'Unknown error')}")
            
            except Exception as e:
                total_errors += 1
                logger.error(f"   ❌ Exception: {e}")
        
        # Mark emails as read if configured
        if CONFIG['MARK_EMAILS_AS_READ']:
            for email_id in email_ids:
                try:
                    mail.store(email_id, '+FLAGS', '\\Seen')
                except Exception as e:
                    logger.warning(f"⚠️  Could not mark email {email_id} as read: {e}")
        
        logger.info(f"\n✅ Processing complete!")
        logger.info(f"   Files processed: {processed_files}/{len(all_attachments)}")
        logger.info(f"   Rows processed: {total_processed}")
        logger.info(f"   Errors: {total_errors}")
    
    except Exception as e:
        logger.error(f"❌ Fatal error: {e}")
        raise
    
    finally:
        try:
            mail.close()
            mail.logout()
        except:
            pass


# ===============================
# TESTING FUNCTIONS
# ===============================
def test_with_local_file(file_path: str):
    """Test the script with a local CSV file"""
    logger.info(f"🧪 Testing with local file: {file_path}")
    
    try:
        with open(file_path, 'rb') as f:
            csv_data = f.read()
        
        filename = os.path.basename(file_path)
        result = process_csv_attachment(filename, csv_data)
        
        logger.info(f"✅ Test result: {result}")
        return result
    
    except Exception as e:
        logger.error(f"❌ Test failed: {e}")
        return None


def test_trip_id_extraction():
    """Test trip_id extraction from filenames"""
    test_cases = [
        'service_709_20-01-2026.csv',
        'service_659_20-01-2026.csv',
        'service_123_31-12-2025.csv'
    ]
    
    logger.info("🧪 Testing trip_id extraction:")
    for filename in test_cases:
        trip_id = extract_trip_id_from_filename(filename)
        logger.info(f"   {filename} -> {trip_id}")


def test_gps_time_parsing():
    """Test GPS time parsing"""
    test_cases = [
        '20-01-2026 20:51 PM',
        '21-01-2026 00:03 AM',
        '20-01-2026 17:52 PM',
        '21-01-2026 05:40 AM'
    ]
    
    logger.info("🧪 Testing GPS time parsing:")
    for time_str in test_cases:
        parsed = parse_gps_time(time_str)
        logger.info(f"   {time_str} -> {parsed}")


# ===============================
# ENTRY POINT
# ===============================
if __name__ == "__main__":
    import sys
    
    # Check for test mode
    if len(sys.argv) > 1:
        if sys.argv[1] == '--test-trip-id':
            test_trip_id_extraction()
            exit(0)
        elif sys.argv[1] == '--test-gps-time':
            test_gps_time_parsing()
            exit(0)
        elif sys.argv[1] == '--test-file' and len(sys.argv) > 2:
            if not CONFIG['SUPABASE_KEY']:
                logger.error("❌ Supabase key not configured. Set SUPABASE_KEY in .env")
                exit(1)
            test_with_local_file(sys.argv[2])
            exit(0)
    
    # Normal execution
    # Validate configuration
    if not CONFIG['GMAIL_USERNAME'] or not CONFIG['GMAIL_APP_PASSWORD']:
        logger.error("❌ Gmail credentials not configured. Set GMAIL_USERNAME and GMAIL_APP_PASSWORD in .env")
        exit(1)
    
    if not CONFIG['SUPABASE_KEY']:
        logger.error("❌ Supabase key not configured. Set SUPABASE_KEY in .env")
        exit(1)
    
    process_delay_reports()
