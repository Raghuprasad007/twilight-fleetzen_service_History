# CSV to Database Edge Function

Simple Edge Function that reads CSV files and inserts data into the `trip_stop_events` table.

## 🎯 What It Does

1. Accepts CSV file upload
2. Parses CSV rows
3. Converts GPS times to ISO format
4. Inserts all data into `trip_stop_events` table

## 🚀 Deploy

```bash
supabase functions deploy csv-to-database
```

## 📡 Usage

### Upload CSV File

```bash
curl -X POST \
  https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -F "file=@service_709_20-01-2026.csv" \
  -F "trip_id=709_20260120"
```

### JavaScript/TypeScript

```typescript
const formData = new FormData()
formData.append('file', csvFile)
formData.append('trip_id', '709_20260120')

const response = await fetch(
  'https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database',
  {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
    },
    body: formData
  }
)

const result = await response.json()
console.log(result)
```

### JSON Request

```bash
curl -X POST \
  https://YOUR_PROJECT.supabase.co/functions/v1/csv-to-database \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "csv_content": "Sr No,City Name,Point Name...",
    "trip_id": "709_20260120"
  }'
```

## 📋 Required Parameters

- `file`: CSV file (multipart/form-data)
- `trip_id`: Trip ID (required)

## 📤 Response

```json
{
  "success": true,
  "trip_id": "709_20260120",
  "rows_inserted": 31,
  "total_rows": 31
}
```

## 📊 CSV Format

Expected columns:
- `Sr No` → `sequence_order`
- `City Name` → `city`
- `Point Name` → `point_name`
- `Address` → `address`
- `Point Type` → `point_type` (Boarding/Dropping/Rest)
- `Sch Time` → `scheduled_time` (optional)
- `GPS Time` → `actual_time` (converted to ISO format)
- `Delay` → (not stored, for reference only)

## ⚠️ Notes

- **Inserts new records** - does not update existing ones
- **Requires trip_id** - must be provided
- **GPS Time format**: `DD-MM-YYYY HH:MM AM/PM` → converted to ISO
- **Point Type**: Must be "Boarding", "Dropping", or "Rest"
