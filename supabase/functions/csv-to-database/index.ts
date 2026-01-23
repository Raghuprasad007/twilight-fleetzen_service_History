// ============================================================================
// SUPABASE EDGE FUNCTION: CSV to Database
// ============================================================================
// 
// WHAT THIS DOES:
// 1. Accepts CSV file upload
// 2. Parses CSV rows
// 3. Inserts data into trip_stop_events table
//
// HOW TO USE:
// POST /functions/v1/csv-to-database
// Content-Type: multipart/form-data
// Form field: file (CSV file)
// Form field: trip_id (required)
//
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('SUPABASE_PROJECT_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// ============================================================================
// CSV PARSING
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

/**
 * Parse CSV content into rows
 */
function parseCSV(csvContent: string): CSVRow[] {
  const rows: CSVRow[] = []
  const lines = csvContent.split('\n')
  
  if (lines.length < 2) {
    return rows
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
    if (!line) continue
    
    const values = parseCSVLine(line)
    if (values.length < 7) continue
    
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
    
    if (row['Point Name'] && row['GPS Time']) {
      rows.push(row)
    }
  }
  
  return rows
}

/**
 * Parse a single CSV line, handling quoted fields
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
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current)
      current = ''
    } else {
      current += char
    }
  }
  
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
 * Parse GPS time to ISO format
 * Input: "20-01-2026 20:51 PM"
 * Output: "2026-01-20T20:51:00"
 */
function parseGPSTime(gpsTimeStr: string): string | null {
  if (!gpsTimeStr || !gpsTimeStr.trim()) {
    return null
  }
  
  try {
    const cleaned = gpsTimeStr.trim().replace(/\s+/g, ' ')
    const match = cleaned.match(/(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2})\s+(AM|PM)/i)
    
    if (!match) {
      return null
    }
    
    let day = parseInt(match[1], 10)
    let month = parseInt(match[2], 10)
    const year = parseInt(match[3], 10)
    let hour = parseInt(match[4], 10)
    const minute = parseInt(match[5], 10)
    const ampm = match[6].toUpperCase()
    
    if (ampm === 'PM' && hour !== 12) {
      hour += 12
    } else if (ampm === 'AM' && hour === 12) {
      hour = 0
    }
    
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`
  } catch {
    return null
  }
}

/**
 * Parse scheduled time (if needed)
 */
function parseScheduledTime(schTimeStr: string): string | null {
  // Add your scheduled time parsing logic here if needed
  return null
}

/**
 * Convert point type string to enum
 */
function convertPointType(pointType: string): string | null {
  const typeMap: { [key: string]: string } = {
    'Boarding': 'Boarding',
    'Dropping': 'Dropping',
    'Rest': 'Rest'
  }
  return typeMap[pointType] || null
}

// ============================================================================
// DATABASE INSERT
// ============================================================================

/**
 * Convert CSV rows to database records and insert
 */
async function insertCSVData(supabase: any, csvRows: CSVRow[], tripId: string) {
  const records = []
  
  for (const row of csvRows) {
    const actualTime = parseGPSTime(row['GPS Time'])
    const scheduledTime = parseScheduledTime(row['Sch Time'])
    const pointType = convertPointType(row['Point Type'])
    const sequenceOrder = parseInt(row['Sr No'], 10) || 0
    
    const record: any = {
      trip_id: tripId,
      sequence_order: sequenceOrder,
      point_name: row['Point Name'],
      city: row['City Name'] || null,
      address: row['Address'] || null,
      point_type: pointType,
      actual_time: actualTime,
      scheduled_time: scheduledTime
    }
    
    records.push(record)
  }
  
  // Insert all records
  const { data, error } = await supabase
    .from('trip_stop_events')
    .insert(records)
    .select()
  
  if (error) {
    throw error
  }
  
  return data
}

// ============================================================================
// MAIN FUNCTION
// ============================================================================

Deno.serve(async (req) => {
  try {
    console.log('🚀 CSV to Database Function Started')
    
    // Verify environment
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({ error: 'Supabase credentials not configured' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    // Create Supabase client
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    
    // Parse request
    const contentType = req.headers.get('content-type') || ''
    let csvContent = ''
    let tripId = ''
    
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData()
      const file = formData.get('file') as File
      tripId = (formData.get('trip_id') as string) || ''
      
      if (!file) {
        return new Response(
          JSON.stringify({ error: 'No file provided' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      }
      
      csvContent = await file.text()
    } else if (contentType.includes('application/json')) {
      const body = await req.json()
      csvContent = body.csv_content || body.csv || body.content || ''
      tripId = body.trip_id || ''
    } else {
      csvContent = await req.text()
      const url = new URL(req.url)
      tripId = url.searchParams.get('trip_id') || ''
    }
    
    // Validate inputs
    if (!csvContent) {
      return new Response(
        JSON.stringify({ error: 'No CSV content provided' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    if (!tripId) {
      return new Response(
        JSON.stringify({ error: 'trip_id is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    console.log(`📊 Parsing CSV for trip_id: ${tripId}`)
    
    // Parse CSV
    const csvRows = parseCSV(csvContent)
    
    if (csvRows.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No valid data rows found in CSV' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    console.log(`✅ Parsed ${csvRows.length} rows`)
    
    // Insert into database
    const inserted = await insertCSVData(supabase, csvRows, tripId)
    
    console.log(`✅ Inserted ${inserted.length} records`)
    
    return new Response(
      JSON.stringify({
        success: true,
        trip_id: tripId,
        rows_inserted: inserted.length,
        total_rows: csvRows.length
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    )
    
  } catch (error) {
    console.error('❌ Error:', error)
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error)
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
