
import os
import requests
import json

# Hardcoded for quick debugging - mirroring existing script config
SUPABASE_URL = "https://fpmfqdhyfclwtpqhhhtp.supabase.co"
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZwbWZxZGh5ZmNsd3RwcWhoaHRwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0OTk0NzAxNiwiZXhwIjoyMDY1NTIzMDE2fQ.dgKQojUwK_Nvbi2LCJdGXkROIQKSQ6kP3un5lNjvhFc"

HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json"
}

def debug_trip_driver(trip_id):
    print(f"🔍 Inspecting Trip: {trip_id}")
    
    # 1. Check Assignments
    url_assignments = f"{SUPABASE_URL}/rest/v1/trip_staff_assignments"
    params_assignments = {
        "trip_id": f"eq.{trip_id}",
        "select": "*"
    }
    
    resp = requests.get(url_assignments, headers=HEADERS, params=params_assignments)
    assignments = resp.json()
    
    print(f"\n📋 Assignments Found: {len(assignments)}")
    for a in assignments:
        staff_type = a.get('staff_type')
        staff_id = a.get('staff_id')
        print(f" - Type: '{staff_type}', StaffID: {staff_id}")
        
        # 2. Check Driver Details
        if staff_id:
            url_driver = f"{SUPABASE_URL}/rest/v1/drivers"
            params_driver = {
                "driver_id": f"eq.{staff_id}",
                "select": "driver_id,full_name,status"
            }
            
            resp_driver = requests.get(url_driver, headers=HEADERS, params=params_driver)
            driver_data = resp_driver.json()
                
            if driver_data:
                print(f"   ✅ Driver Found: {driver_data[0]}")
            else:
                print(f"   ❌ Driver NOT Found in DB")

if __name__ == "__main__":
    # Trip ID from screenshot context (Date 14 Dec, 981) -> 981_20251214
    debug_trip_driver("981_20251214")
