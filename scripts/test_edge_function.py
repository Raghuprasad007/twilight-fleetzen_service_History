"""
Quick Test Script for Edge Function
Tests the process-delay-csv Edge Function with a CSV file
"""

import requests
import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# ============================================================================
# CONFIGURATION
# ============================================================================

SUPABASE_URL = os.getenv('SUPABASE_URL', 'https://YOUR_PROJECT.supabase.co')
SUPABASE_ANON_KEY = os.getenv('SUPABASE_ANON_KEY', '')

# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def test_edge_function(csv_file_path: str, trip_id: str = None):
    """
    Test the Edge Function with a CSV file
    
    Args:
        csv_file_path: Path to CSV file
        trip_id: Optional trip_id (will be extracted from filename if not provided)
    """
    
    # Check if file exists
    if not os.path.exists(csv_file_path):
        print(f"❌ File not found: {csv_file_path}")
        return False
    
    # Read CSV file
    print(f"📄 Reading CSV file: {csv_file_path}")
    with open(csv_file_path, 'rb') as f:
        csv_data = f.read()
    
    filename = os.path.basename(csv_file_path)
    print(f"📎 Filename: {filename}")
    
    # Extract trip_id from filename if not provided
    if not trip_id:
        # Pattern: service_709_20-01-2026.csv -> 709_20260120
        import re
        match = re.match(r'^service_(\d+)_(\d{2})-(\d{2})-(\d{4})\.csv$', filename)
        if match:
            service_id = match.group(1)
            day = match.group(2)
            month = match.group(3)
            year = match.group(4)
            trip_id = f"{service_id}_{year}{month}{day}"
            print(f"🆔 Extracted Trip ID: {trip_id}")
        else:
            print("⚠️  Could not extract trip_id from filename. Please provide it manually.")
            return False
    
    # Prepare request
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
    
    # Send request
    print(f"\n🚀 Sending CSV to Edge Function...")
    print(f"   URL: {url}")
    print(f"   Trip ID: {trip_id}")
    
    try:
        response = requests.post(url, files=files, data=data, headers=headers, timeout=30)
        
        print(f"\n📊 Response Status: {response.status_code}")
        
        if response.status_code == 200:
            result = response.json()
            
            if result.get('success'):
                print("✅ SUCCESS!")
                print(f"   Trip ID: {result.get('trip_id')}")
                print(f"   Rows Processed: {result.get('rows_processed', 0)}")
                print(f"   Errors: {result.get('errors', 0)}")
                
                if result.get('details'):
                    details = result['details']
                    print(f"   Total Rows: {details.get('total_rows', 0)}")
                    print(f"   Matched Rows: {details.get('matched_rows', 0)}")
                    
                    unmatched = details.get('unmatched_points', [])
                    if unmatched:
                        print(f"   ⚠️  Unmatched Points: {len(unmatched)}")
                        print(f"      {', '.join(unmatched[:5])}")
                
                return True
            else:
                print("❌ FAILED!")
                print(f"   Error: {result.get('message', 'Unknown error')}")
                return False
        else:
            print(f"❌ HTTP Error: {response.status_code}")
            try:
                error_data = response.json()
                print(f"   Error: {error_data.get('error', 'Unknown error')}")
                print(f"   Message: {error_data.get('message', '')}")
            except:
                print(f"   Response: {response.text[:200]}")
            return False
    
    except requests.exceptions.RequestException as e:
        print(f"❌ Request Error: {e}")
        return False
    except Exception as e:
        print(f"❌ Unexpected Error: {e}")
        return False


def main():
    """Main function"""
    
    print("=" * 60)
    print("Edge Function Test Script")
    print("=" * 60)
    print()
    
    # Check configuration
    if SUPABASE_URL == 'https://YOUR_PROJECT.supabase.co' or not SUPABASE_ANON_KEY:
        print("❌ Configuration Error!")
        print()
        print("Please set these in your .env file:")
        print("  SUPABASE_URL=https://YOUR_PROJECT.supabase.co")
        print("  SUPABASE_ANON_KEY=your_anon_key_here")
        print()
        print("Or set them as environment variables.")
        return
    
    # Get CSV file path
    if len(sys.argv) > 1:
        csv_file_path = sys.argv[1]
    else:
        # Default to Downloads folder
        default_path = Path.home() / "Downloads" / "service_709_20-01-2026.csv"
        csv_file_path = input(f"Enter CSV file path (or press Enter for default): ").strip()
        if not csv_file_path:
            csv_file_path = str(default_path)
    
    # Get trip_id if provided
    trip_id = None
    if len(sys.argv) > 2:
        trip_id = sys.argv[2]
    
    # Test the function
    success = test_edge_function(csv_file_path, trip_id)
    
    print()
    print("=" * 60)
    if success:
        print("✅ Test completed successfully!")
    else:
        print("❌ Test failed. Check the errors above.")
    print("=" * 60)


if __name__ == "__main__":
    main()
