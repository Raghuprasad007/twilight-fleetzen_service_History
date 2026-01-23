# Optimization Notes - Handling 50+ Files

## 🚀 Key Optimizations Made

### 1. **Batch Fetching** (Major Performance Improvement)
**Before**: Individual API call for each row to find matching stop event
- 50 files × 30 rows = **1,500 API calls** just for lookups

**After**: Single API call per file to fetch all stop events
- 50 files = **50 API calls** for lookups
- **30x reduction** in API calls

### 2. **In-Memory Matching**
- All stop events for a trip_id are fetched once and stored in memory
- CSV rows are matched against in-memory data (no additional API calls)
- Much faster than individual database queries

### 3. **Batch Updates with Rate Limiting**
- Updates are processed in configurable batches (default: 50)
- Small delays between API calls to respect rate limits
- Prevents overwhelming Supabase API

### 4. **Increased Email Limits**
- Increased from 50 to 100 email threads (configurable)
- Can handle more emails in a single run

### 5. **Better Progress Tracking**
- Shows file-by-file progress: `[1/50] Processing: service_709_20-01-2026.csv`
- Logs summary statistics at the end

## 📊 Performance Comparison

### Example: Processing 50 Files with 30 Rows Each

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| API Calls (Lookups) | 1,500 | 50 | **30x fewer** |
| API Calls (Updates) | 1,500 | 1,500 | Same |
| Total API Calls | 3,000 | 1,550 | **48% reduction** |
| Estimated Time | ~25-30 min | ~10-15 min | **50% faster** |

## ⚙️ Configuration Options

```javascript
const CONFIG = {
  MAX_EMAIL_THREADS: 100,    // Max emails to process
  BATCH_SIZE: 50,             // Rows per update batch
  API_DELAY_MS: 100,         // Delay between API calls (ms)
};
```

### Tuning for Your Needs

**For Faster Processing** (if rate limits allow):
```javascript
API_DELAY_MS: 50,  // Reduce delay
BATCH_SIZE: 100,   // Larger batches
```

**For More Reliable Processing** (if hitting rate limits):
```javascript
API_DELAY_MS: 200,  // Increase delay
BATCH_SIZE: 25,     // Smaller batches
```

## 🔄 Processing Flow

### Old Flow (Inefficient)
```
For each CSV file:
  For each row:
    1. API call: Find stop event (trip_id + point_name)
    2. API call: Update stop event
```

### New Flow (Optimized)
```
For each CSV file:
  1. API call: Fetch ALL stop events for trip_id (once)
  2. Match CSV rows to in-memory stop events
  3. Batch update: Process updates in batches with delays
```

## ⏱️ Execution Time Estimates

Based on typical CSV files (30-50 rows each):

| Files | Rows | Estimated Time | Notes |
|-------|------|----------------|-------|
| 10 | 300-500 | 2-5 min | Well within free limit |
| 25 | 750-1,250 | 5-8 min | Free account OK |
| 50 | 1,500-2,500 | 10-15 min | May need Workspace |
| 100 | 3,000-5,000 | 20-30 min | Requires Workspace |

## 🚨 Timeout Considerations

### Google Apps Script Limits

- **Free Account**: 6-minute execution timeout
- **Google Workspace**: 30-minute execution timeout

### Solutions for Large Batches

1. **Upgrade to Google Workspace** (recommended for 50+ files)
2. **Split Processing**: Process in multiple runs (e.g., 25 files per run)
3. **Schedule Multiple Runs**: Run script multiple times per day

## 📝 Error Handling

The script continues processing even if:
- Individual rows fail to match
- Some API calls fail
- GPS time parsing fails for some rows

All errors are logged but don't stop the entire process.

## ✅ What's Still Individual Updates?

Supabase REST API doesn't support true batch PATCH operations, so updates are still done individually. However:
- We batch them in groups (BATCH_SIZE)
- Add delays between batches
- Process efficiently to minimize total time

## 🔮 Future Improvements (If Needed)

If you need even better performance:
1. Use Supabase RPC functions for true batch updates
2. Implement parallel processing (with careful rate limiting)
3. Use Supabase's PostgREST batch endpoint (if available)
