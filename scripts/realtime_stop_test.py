"""
realtime_stop_test.py

Purpose:
- Simulate a GPS stop event
- Prepare payload for Supabase update (PATCH)
"""

from datetime import datetime
import requests


# ===============================
# CONFIG (replace with real values)
# ===============================

SUPABASE_URL = "https://fpmfqdhyfclwtpqhhhtp.supabase.co"
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZwbWZxZGh5ZmNsd3RwcWhoaHRwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0OTk0NzAxNiwiZXhwIjoyMDY1NTIzMDE2fQ.dgKQojUwK_Nvbi2LCJdGXkROIQKSQ6kP3un5lNjvhFc"


# ===============================
# HELPERS
# ===============================

def parse_gps_time(gps_time_str: str):
    try:
        return datetime.strptime(gps_time_str, "%d-%m-%Y %H:%M")
    except Exception as e:
        print("❌ Failed to parse GPS time:", e)
        return None


def update_actual_time(trip_id, gps_time):
    print("🛠 Updating actual_time in Supabase...")
    print("Trip ID:", trip_id)
    print("Actual Time:", gps_time)

    url = f"{SUPABASE_URL}/rest/v1/trip_stop_events"

    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
    }

    params = {
        "trip_id": f"eq.{trip_id}",
        "actual_time": "is.null"
    }

    payload = {
        "actual_time": gps_time.isoformat()
    }

    response = requests.patch(
        url,
        headers=headers,
        params=params,
        json=payload
    )

    print("🧩 Supabase status:", response.status_code)


# ===============================
# MAIN SIMULATION
# ===============================
def fetch_real_trip_id(service_id):
    """
    Fetch latest trip_id for a service from Supabase
    """
    url = f"{SUPABASE_URL}/rest/v1/trips"

    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}"
    }

    params = {
        "service_id": f"eq.{service_id}",
        "order": "departure_datetime.desc",
        "limit": 1,
        "select": "trip_id"
    }

    response = requests.get(url, headers=headers, params=params)

    if response.status_code != 200:
        print("❌ Failed to fetch trip_id:", response.text)
        return None

    data = response.json()
    if not data:
        print("❌ No trip found for service:", service_id)
        return None

    return data[0]["trip_id"]

def simulate_gps_event():
    gps_time_raw = "21-12-2025 21:13"
    stop_name = "Madivala"
    service_id = "636"
    trip_id = fetch_real_trip_id(service_id)

    if not trip_id:
        return

    gps_time = parse_gps_time(gps_time_raw)

    print("📍 Stop:", stop_name)
    print("🚌 Service:", service_id)
    print("⏱ GPS Time:", gps_time)

    if gps_time:
        update_actual_time(trip_id, gps_time)


# ===============================
# ENTRY POINT
# ===============================

if __name__ == "__main__":
    simulate_gps_event()
