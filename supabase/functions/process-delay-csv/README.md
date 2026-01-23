# Process Delay CSV - Supabase Edge Function

This Edge Function processes CSV files containing bus delay reports and updates the `trip_stop_events` table with GPS times.

## 🎯 What It Does

1. Accepts CSV file uploads (multiple formats supported)
2. Extracts trip_id from filename or request parameters
3. Parses CSV to extract GPS times
4. Updates `trip_stop_events` table with `actual_time` values

## 🚀 Deployment

### Step 1: Deploy the Function

```bash
# From project root
supabase functions deploy process-delay-csv
```

### Step 2: Set Environment Variables (if needed)

The function uses these automatically provided variables:
- `SUPABASE_URL` - Automatically set
- `SUPABASE_SERVICE_ROLE_KEY` - Automatically set

No additional environment variables needed!

## 📡 Usage

### Option 1: Multipart Form Data (Recommended)

```bash
curl -X POST \
  https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -F "file=@service_709_20-01-2026.csv" \
  -F "trip_id=709_20260120"
```

**JavaScript/TypeScript:**
```typescript
const formData = new FormData()
formData.append('file', csvFile)
formData.append('trip_id', '709_20260120') // Optional if in filename

const response = await fetch(
  'https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv',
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

### Option 2: Raw CSV Text

```bash
curl -X POST \
  https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv?trip_id=709_20260120 \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: text/csv" \
  -H "X-Filename: service_709_20-01-2026.csv" \
  --data-binary "@service_709_20-01-2026.csv"
```

### Option 3: JSON Request

```bash
curl -X POST \
  https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "service_709_20-01-2026.csv",
    "csv_content": "Sr No,City Name,Point Name...",
    "trip_id": "709_20260120"
  }'
```

**JavaScript/TypeScript:**
```typescript
const response = await fetch(
  'https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv',
  {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      filename: 'service_709_20-01-2026.csv',
      csv_content: csvContent,
      trip_id: '709_20260120' // Optional if in filename
    })
  }
)
```

## 📋 Request Parameters

### Query Parameters
- `trip_id` (optional): Trip ID if not in filename

### Headers
- `Authorization`: Bearer token (required)
- `Content-Type`: `multipart/form-data`, `text/csv`, or `application/json`
- `X-Filename`: Filename (for raw CSV requests)
- `X-Trip-ID`: Trip ID (alternative to query param)

### Form Data (multipart/form-data)
- `file`: CSV file (required)
- `trip_id`: Trip ID (optional)

### JSON Body
- `filename`: Filename (optional)
- `csv_content`: CSV content as string (required)
- `trip_id`: Trip ID (optional)

## 📤 Response Format

### Success Response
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

### Error Response
```json
{
  "success": false,
  "message": "No trip_stop_events found for trip_id: 709_20260120"
}
```

## 🔄 Integration with Gmail Script

You can modify the Python script to upload CSVs to this Edge Function:

```python
import requests

def upload_csv_to_edge_function(csv_data: bytes, filename: str, trip_id: str):
    url = f"https://YOUR_PROJECT.supabase.co/functions/v1/process-delay-csv"
    
    files = {
        'file': (filename, csv_data, 'text/csv')
    }
    
    data = {
        'trip_id': trip_id
    }
    
    headers = {
        'Authorization': f'Bearer {SUPABASE_ANON_KEY}'
    }
    
    response = requests.post(url, files=files, data=data, headers=headers)
    return response.json()
```

## ⚡ Advantages of Edge Function Approach

✅ **No Server Needed**: Runs on Supabase infrastructure  
✅ **Direct Database Access**: Faster than REST API  
✅ **Scalable**: Handles concurrent requests automatically  
✅ **Secure**: Uses service role key (bypasses RLS if needed)  
✅ **Flexible**: Can be called from anywhere (webhooks, scripts, frontend)  
✅ **Cost Effective**: Pay only for execution time  

## 🔒 Security

- Uses service role key for database access (full permissions)
- Requires authentication token in request
- Can add additional validation/authorization as needed

## 🐛 Troubleshooting

### "No trip_stop_events found"
- Verify trip_id exists in `trips` table
- Check that `trip_stop_events` records exist for that trip_id

### "Could not extract trip_id"
- Verify filename format: `service_XXX_DD-MM-YYYY.csv`
- Or provide `trip_id` explicitly in request

### "No valid data rows found"
- Check CSV format matches expected structure
- Verify CSV has required columns: Sr No, Point Name, GPS Time

## 📊 Performance

- Processes ~30-50 rows in 1-2 seconds
- Can handle multiple concurrent requests
- Automatic scaling based on load
