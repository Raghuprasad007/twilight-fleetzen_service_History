// ============================================================================
// SUPABASE EDGE FUNCTION: Process Delay CSV
// ============================================================================
// 
// WHAT THIS DOES:
// 1. Accepts CSV file upload (via multipart/form-data or raw text)
// 2. Parses CSV to extract GPS times
// 3. Extracts trip_id from filename or request parameter
// 4. Updates trip_stop_events table with actual_time
//
// HOW TO USE:
// Option 1: Upload file via multipart/form-data
//   POST /functions/v1/process-delay-csv
//   Content-Type: multipart/form-data
//   Form field: file (CSV file)
//   Form field: trip_id (optional, if not in filename)
//
// Option 2: Send CSV as raw text
//   POST /functions/v1/process-delay-csv
//   Content-Type: text/csv
//   Headers: X-Filename: service_709_20-01-2026.csv
//   Body: CSV content
//
// Option 3: Send CSV as JSON
//   POST /functions/v1/process-delay-csv
//   Content-Type: application/json
//   Body: { "filename": "service_709_20-01-2026.csv", "csv_content": "..." }
//
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

// ============================================================================
// CONFIGURATION
// ============================================================================

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('SUPABASE_PROJECT_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// ============================================================================
// TYPES
// ============================================================================

interface CSVRow {
  'Sr No': string
  'City Name': string
  'Point Name': string
  'Address': string
  'Point Type': string
  'Sch Time': string
  'GPS Time': string
  'Delay': string
}

interface UpdateRecord {
  id: string
  actual_time: string
  point_name: string
}

interface ProcessingResult {
  success: boolean
  trip_id?: string
  rows_processed?: number
  errors?: number
  message?: string
  details?: {
    total_rows: number
    matched_rows: number
    unmatched_points: string[]
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Extract trip_id from filename
 * Pattern: service_709_20-01-2026.csv -> 709_20260120
 */
function extractTripIdFromFilename(filename: string): string | null {
  const match = filename.match(/^service_(\d+)_(\d{2})-(\d{2})-(\d{4})\.csv$/)
  
  if (!match) {
    return null
  }
  
  const serviceId = match[1]
  const day = match[2]
  const month = match[3]
  const year = match[4]
  
  // Format: YYYYMMDD
  const dateStr = `${year}${month}${day}`
  
  // Trip ID format: service_id_YYYYMMDD
  return `${serviceId}_${dateStr}`
}

/**
 * Parse GPS time string to ISO format
 * Input: "20-01-2026 20:51 PM"
 * Output: "2026-01-20T20:51:00"
 */
function parseGPSTime(gpsTimeStr: string): string | null {
  if (!gpsTimeStr || !gpsTimeStr.trim()) {
    return null
  }
  
  try {
    // Clean the string
    const cleaned = gpsTimeStr.trim().replace(/\s+/g, ' ')
    
    // Pattern: DD-MM-YYYY HH:MM AM/PM
    const match = cleaned.match(/(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2})\s+(AM|PM)/i)
    
    if (!match) {
      console.warn(`⚠️  Could not parse GPS time: ${gpsTimeStr}`)
      return null
    }
    
    let day = parseInt(match[1], 10)
    let month = parseInt(match[2], 10)
    const year = parseInt(match[3], 10)
    let hour = parseInt(match[4], 10)
    const minute = parseInt(match[5], 10)
    const ampm = match[6].toUpperCase()
    
    // Convert 12-hour to 24-hour format
    if (ampm === 'PM' && hour !== 12) {
      hour += 12
    } else if (ampm === 'AM' && hour === 12) {
      hour = 0
    }
    
    // Create ISO string
    const isoString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`
    
    return isoString
    
  } catch (error) {
    console.warn(`⚠️  Error parsing GPS time "${gpsTimeStr}": ${error}`)
    return null
  }
}

/**
 * Parse CSV content into rows
 * Handles multiline quoted fields
 */
function parseCSV(csvContent: string): CSVRow[] {
  const rows: CSVRow[] = []
  const lines = csvContent.split('\n')
  
  if (lines.length < 2) {
    return rows // Need at least header + 1 data row
  }
  
  // Parse header
  const headers = parseCSVLine(lines[0])
  const headerMap: { [key: string]: number } = {}
  headers.forEach((header, index) => {
    headerMap[header.trim()] = index
  })
  
  // Parse data rows
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    
    if (!line) continue // Skip empty lines
    
    const values = parseCSVLine(line)
    
    if (values.length < 7) {
      continue // Skip incomplete rows
    }
    
    const row: CSVRow = {
      'Sr No': getValue(values, headerMap, 'Sr No'),
      'City Name': getValue(values, headerMap, 'City Name'),
      'Point Name': getValue(values, headerMap, 'Point Name'),
      'Address': getValue(values, headerMap, 'Address'),
      'Point Type': getValue(values, headerMap, 'Point Type'),
      'Sch Time': getValue(values, headerMap, 'Sch Time'),
      'GPS Time': getValue(values, headerMap, 'GPS Time'),
      'Delay': getValue(values, headerMap, 'Delay')
    }
    
    // Only add if has essential data
    if (row['Point Name'] && row['GPS Time']) {
      rows.push(row)
    }
  }
  
  return rows
}

/**
 * Parse a single CSV line, handling quoted fields and multiline values
 */
function parseCSVLine(line: string): string[] {
  const values: string[] = []
  let current = ''
  let inQuotes = false
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    const nextChar = i < line.length - 1 ? line[i + 1] : ''
    
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote
        current += '"'
        i++ // Skip next quote
      } else {
        // Toggle quote state
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      // End of field
      values.push(current)
      current = ''
    } else {
      // Regular character (including newlines inside quoted fields)
      current += char
    }
  }
  
  // Add last field
  if (current.length > 0 || values.length > 0) {
    values.push(current)
  }
  
  return values
}

function getValue(values: string[], headerMap: { [key: string]: number }, headerName: string): string {
  const index = headerMap[headerName]
  if (index !== undefined && index < values.length) {
    return values[index].trim()
  }
  return ''
}

/**
 * Fetch all trip_stop_events for a trip_id
 */
async function fetchTripStopEvents(supabase: any, tripId: string) {
  try {
    const { data, error } = await supabase
      .from('trip_stop_events')
      .select('id,point_name,sequence_order,actual_time')
      .eq('trip_id', tripId)
    
    if (error) {
      console.error(`❌ Error fetching trip_stop_events: ${error.message}`)
      return []
    }
    
    return data || []
  } catch (error) {
    console.error(`❌ Exception fetching trip_stop_events: ${error}`)
    return []
  }
}

/**
 * Batch update actual_time for multiple stop events
 */
async function batchUpdateActualTimes(supabase: any, updates: UpdateRecord[]): Promise<{ success: number; errors: number }> {
  if (updates.length === 0) {
    return { success: 0, errors: 0 }
  }
  
  let successCount = 0
  let errorCount = 0
  
  // Process updates (Supabase handles batching internally)
  for (const update of updates) {
    try {
      const { error } = await supabase
        .from('trip_stop_events')
        .update({ actual_time: update.actual_time })
        .eq('id', update.id)
      
      if (error) {
        errorCount++
        console.warn(`⚠️  Update failed for ${update.point_name}: ${error.message}`)
      } else {
        successCount++
      }
    } catch (error) {
      errorCount++
      console.error(`❌ Exception updating ${update.point_name}: ${error}`)
    }
  }
  
  return { success: successCount, errors: errorCount }
}

/**
 * Process CSV and update database
 */
async function processCSV(
  supabase: any,
  csvContent: string,
  tripId: string,
  filename?: string
): Promise<ProcessingResult> {
  console.log(`🚀 Processing CSV for trip_id: ${tripId}`)
  
  // Parse CSV
  const csvRows = parseCSV(csvContent)
  
  if (csvRows.length === 0) {
    return {
      success: false,
      message: 'No valid data rows found in CSV'
    }
  }
  
  console.log(`📊 Parsed ${csvRows.length} rows from CSV`)
  
  // Fetch all stop events for this trip_id
  const stopEvents = await fetchTripStopEvents(supabase, tripId)
  
  if (stopEvents.length === 0) {
    return {
      success: false,
      trip_id: tripId,
      message: `No trip_stop_events found for trip_id: ${tripId}`
    }
  }
  
  console.log(`🔍 Found ${stopEvents.length} stop events in database`)
  
  // Create lookup dictionaries
  const stopEventsByPoint: { [key: string]: any } = {}
  const stopEventsBySeq: { [key: number]: any } = {}
  
  stopEvents.forEach(se => {
    stopEventsByPoint[se.point_name] = se
    if (se.sequence_order) {
      stopEventsBySeq[se.sequence_order] = se
    }
  })
  
  // Prepare updates
  const updates: UpdateRecord[] = []
  const unmatchedPoints: string[] = []
  
  for (const row of csvRows) {
    const gpsTimeStr = row['GPS Time']
    const actualTime = parseGPSTime(gpsTimeStr)
    
    if (!actualTime) {
      continue
    }
    
    const pointName = row['Point Name'].trim()
    const srNo = row['Sr No'] ? parseInt(row['Sr No'], 10) : null
    
    // Try to find matching stop event
    let stopEvent = stopEventsByPoint[pointName]
    
    // Fallback to sequence_order
    if (!stopEvent && srNo && stopEventsBySeq[srNo]) {
      stopEvent = stopEventsBySeq[srNo]
    }
    
    if (stopEvent) {
      updates.push({
        id: stopEvent.id,
        actual_time: actualTime,
        point_name: pointName
      })
    } else {
      unmatchedPoints.push(pointName)
    }
  }
  
  console.log(`📝 Prepared ${updates.length} updates`)
  
  if (unmatchedPoints.length > 0) {
    console.log(`⚠️  ${unmatchedPoints.length} unmatched points: ${unmatchedPoints.slice(0, 5).join(', ')}`)
  }
  
  // Batch update
  const { success, errors } = await batchUpdateActualTimes(supabase, updates)
  
  return {
    success: true,
    trip_id: tripId,
    rows_processed: success,
    errors: errors,
    details: {
      total_rows: csvRows.length,
      matched_rows: updates.length,
      unmatched_points: unmatchedPoints
    }
  }
}

// ============================================================================
// MAIN FUNCTION (Entry Point)
// ============================================================================

Deno.serve(async (req) => {
  try {
    console.log('🚀 Process Delay CSV Function Started')
    console.log('⏰ Time:', new Date().toISOString())
    
    // Verify environment variables
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error('❌ Missing Supabase credentials')
      return new Response(
        JSON.stringify({ error: 'Supabase credentials not configured' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    // Create Supabase client
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    console.log('✅ Supabase client created')
    
    // Determine content type and parse request
    const contentType = req.headers.get('content-type') || ''
    let csvContent = ''
    let filename = ''
    let tripId = ''
    
    // Check for trip_id in query parameters or headers
    const url = new URL(req.url)
    tripId = url.searchParams.get('trip_id') || req.headers.get('X-Trip-ID') || ''
    
    if (contentType.includes('multipart/form-data')) {
      // Handle file upload
      const formData = await req.formData()
      const file = formData.get('file') as File
      
      if (!file) {
        return new Response(
          JSON.stringify({ error: 'No file provided' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      }
      
      filename = file.name
      csvContent = await file.text()
      
      // Get trip_id from form data if not in query/header
      if (!tripId) {
        tripId = formData.get('trip_id') as string || ''
      }
      
    } else if (contentType.includes('application/json')) {
      // Handle JSON request
      const body = await req.json()
      filename = body.filename || body.file_name || ''
      csvContent = body.csv_content || body.csv || body.content || ''
      
      if (!tripId) {
        tripId = body.trip_id || ''
      }
      
    } else {
      // Handle raw text/CSV
      csvContent = await req.text()
      filename = req.headers.get('X-Filename') || req.headers.get('X-File-Name') || ''
    }
    
    if (!csvContent) {
      return new Response(
        JSON.stringify({ error: 'No CSV content provided' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    // Extract trip_id from filename if not provided
    if (!tripId && filename) {
      tripId = extractTripIdFromFilename(filename) || ''
    }
    
    if (!tripId) {
      return new Response(
        JSON.stringify({ 
          error: 'trip_id is required. Provide it via query parameter, header, form data, or in filename (service_XXX_DD-MM-YYYY.csv)',
          filename: filename
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    console.log(`📎 Filename: ${filename || 'N/A'}`)
    console.log(`🆔 Trip ID: ${tripId}`)
    
    // Process CSV
    const result = await processCSV(supabase, csvContent, tripId, filename)
    
    if (!result.success) {
      return new Response(
        JSON.stringify(result),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    console.log(`✅ Processing complete: ${result.rows_processed} rows processed`)
    
    return new Response(
      JSON.stringify(result),
      { 
        status: 200, 
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        } 
      }
    )
    
  } catch (error) {
    console.error('❌ Fatal error:', error)
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error)
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
