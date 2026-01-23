/**
 * Gmail Bus Delay Report Processor
 * 
 * This script:
 * 1. Reads emails with subject "Daily Bus Delay Reports"
 * 2. Extracts CSV attachments
 * 3. Parses trip_id from filename (service_XXX_DD-MM-YYYY.csv)
 * 4. Updates trip_stop_events table with GPS Time as actual_time
 * 
 * Setup:
 * 1. Go to script.google.com
 * 2. Create new project
 * 3. Paste this code
 * 4. Add Supabase credentials in the CONFIG section
 * 5. Set up time-driven trigger (daily)
 */

// ===============================
// CONFIGURATION
// ===============================
const CONFIG = {
  // Supabase Configuration
  SUPABASE_URL: 'https://fpmfqdhyfclwtpqhhhtp.supabase.co',
  SUPABASE_KEY: 'YOUR_SUPABASE_ANON_KEY_HERE', // Replace with your Supabase anon key
  
  // Gmail Search Query
  EMAIL_SUBJECT: 'Daily Bus Delay Reports',
  MAX_EMAIL_THREADS: 100, // Increased for handling more emails
  
  // Processing Options
  MARK_EMAILS_AS_READ: true,
  ARCHIVE_PROCESSED_EMAILS: false,
  
  // Batch Processing
  BATCH_SIZE: 50, // Process rows in batches
  API_DELAY_MS: 100, // Delay between API calls (ms) to avoid rate limits
  
  // Logging
  LOG_TO_SHEET: true, // Log processing results to a Google Sheet
  LOG_SHEET_ID: '', // Optional: Google Sheet ID for logging
};

// ===============================
// MAIN FUNCTION
// ===============================
function processDelayReports() {
  Logger.log('🚀 Starting Daily Bus Delay Report Processing...');
  
  try {
    // Search for emails with the subject
    const threads = GmailApp.search(`subject:"${CONFIG.EMAIL_SUBJECT}"`, 0, CONFIG.MAX_EMAIL_THREADS);
    
    if (threads.length === 0) {
      Logger.log('ℹ️ No emails found with subject: ' + CONFIG.EMAIL_SUBJECT);
      return;
    }
    
    Logger.log(`📧 Found ${threads.length} email thread(s)`);
    
    // Collect all CSV attachments first
    const csvAttachments = [];
    
    threads.forEach((thread, threadIndex) => {
      const messages = thread.getMessages();
      
      messages.forEach((message, msgIndex) => {
        const attachments = message.getAttachments();
        
        attachments.forEach((attachment) => {
          const fileName = attachment.getName();
          
          if (fileName.match(/^service_\d+_\d{2}-\d{2}-\d{4}\.csv$/)) {
            csvAttachments.push({
              attachment: attachment,
              fileName: fileName,
              message: message,
              thread: thread
            });
          }
        });
      });
    });
    
    Logger.log(`📎 Found ${csvAttachments.length} CSV attachment(s) to process`);
    
    if (csvAttachments.length === 0) {
      Logger.log('ℹ️ No CSV attachments found matching pattern');
      return;
    }
    
    // Process all attachments
    let totalProcessed = 0;
    let totalErrors = 0;
    let processedFiles = 0;
    
    csvAttachments.forEach((item, index) => {
      Logger.log(`\n📎 [${index + 1}/${csvAttachments.length}] Processing: ${item.fileName}`);
      
      try {
        const result = processCSVAttachment(item.attachment, item.fileName);
        
        if (result.success) {
          totalProcessed += result.rowsProcessed;
          processedFiles++;
          Logger.log(`   ✅ Successfully processed ${result.rowsProcessed} rows`);
        } else {
          totalErrors++;
          Logger.log(`   ❌ Error: ${result.error}`);
        }
      } catch (error) {
        totalErrors++;
        Logger.log(`   ❌ Exception: ${error.toString()}`);
      }
      
      // Mark email as read if configured
      if (CONFIG.MARK_EMAILS_AS_READ) {
        item.message.markRead();
      }
    });
    
    // Archive threads if configured
    if (CONFIG.ARCHIVE_PROCESSED_EMAILS) {
      threads.forEach(thread => thread.moveToArchive());
    }
    
    Logger.log(`\n✅ Processing complete!`);
    Logger.log(`   Files processed: ${processedFiles}/${csvAttachments.length}`);
    Logger.log(`   Rows processed: ${totalProcessed}`);
    Logger.log(`   Errors: ${totalErrors}`);
    
    // Log to sheet if configured
    if (CONFIG.LOG_TO_SHEET && CONFIG.LOG_SHEET_ID) {
      logToSheet(totalProcessed, totalErrors, processedFiles, csvAttachments.length);
    }
    
  } catch (error) {
    Logger.log(`❌ Fatal error: ${error.toString()}`);
    throw error;
  }
}

// ===============================
// CSV PROCESSING
// ===============================
function processCSVAttachment(attachment, fileName) {
  try {
    // Extract trip_id from filename: service_709_20-01-2026.csv -> 709_20260120
    const tripId = extractTripIdFromFileName(fileName);
    
    if (!tripId) {
      return {
        success: false,
        error: `Could not extract trip_id from filename: ${fileName}`,
        rowsProcessed: 0
      };
    }
    
    Logger.log(`   🆔 Trip ID: ${tripId}`);
    
    // Get CSV content
    const csvBlob = attachment.getAs(MimeType.PLAIN_TEXT);
    const csvContent = csvBlob.getDataAsString();
    
    // Parse CSV
    const rows = parseCSV(csvContent);
    
    if (rows.length === 0) {
      return {
        success: false,
        error: 'No data rows found in CSV',
        rowsProcessed: 0
      };
    }
    
    Logger.log(`   📊 Found ${rows.length} data rows`);
    
    // Batch process: Fetch all stop events for this trip_id first
    const stopEvents = fetchAllTripStopEvents(tripId);
    
    if (!stopEvents || stopEvents.length === 0) {
      Logger.log(`   ⚠️  No trip_stop_events found for trip_id: ${tripId}`);
      return {
        success: false,
        error: `No trip_stop_events found for trip_id: ${tripId}`,
        rowsProcessed: 0
      };
    }
    
    Logger.log(`   🔍 Found ${stopEvents.length} stop events in database`);
    
    // Prepare updates in batches
    const updates = [];
    
    rows.forEach((row, index) => {
      const actualTime = parseGPSTime(row.gpsTime);
      
      if (!actualTime) {
        Logger.log(`   ⚠️  Row ${index + 1}: Could not parse GPS time: ${row.gpsTime}`);
        return;
      }
      
      // Find matching stop event
      let stopEvent = stopEvents.find(se => 
        se.point_name === row.pointName
      );
      
      // Fallback to sequence_order
      if (!stopEvent && row.srNo) {
        stopEvent = stopEvents.find(se => 
          se.sequence_order === parseInt(row.srNo, 10)
        );
      }
      
      if (stopEvent) {
        updates.push({
          id: stopEvent.id,
          actual_time: actualTime,
          point_name: row.pointName,
          sequence_order: stopEvent.sequence_order
        });
      } else {
        Logger.log(`   ⚠️  Row ${index + 1}: No match for point: ${row.pointName}`);
      }
    });
    
    Logger.log(`   📝 Prepared ${updates.length} updates`);
    
    // Batch update
    const result = batchUpdateActualTimes(updates);
    
    return {
      success: true,
      rowsProcessed: result.successCount,
      errors: result.errorCount,
      tripId: tripId
    };
    
  } catch (error) {
    return {
      success: false,
      error: error.toString(),
      rowsProcessed: 0
    };
  }
}

// ===============================
// FILENAME PARSING
// ===============================
function extractTripIdFromFileName(fileName) {
  // Pattern: service_709_20-01-2026.csv
  // Extract: service_id = 709, date = 20-01-2026
  // Convert to: 709_20260120
  
  const match = fileName.match(/^service_(\d+)_(\d{2})-(\d{2})-(\d{4})\.csv$/);
  
  if (!match) {
    return null;
  }
  
  const serviceId = match[1];
  const day = match[2];
  const month = match[3];
  const year = match[4];
  
  // Format: YYYYMMDD
  const dateStr = `${year}${month}${day}`;
  
  // Trip ID format: service_id_YYYYMMDD
  return `${serviceId}_${dateStr}`;
}

// ===============================
// CSV PARSING
// ===============================
function parseCSV(csvContent) {
  const rows = [];
  
  // Parse header first
  const headerResult = parseCSVRow(csvContent, 0);
  if (!headerResult || !headerResult.values) {
    return rows; // Could not parse header
  }
  
  const headers = headerResult.values;
  const headerMap = {};
  headers.forEach((header, index) => {
    headerMap[header.trim()] = index;
  });
  
  // Parse data rows (starting after header)
  let currentPos = headerResult.nextPos;
  
  while (currentPos < csvContent.length) {
    const rowResult = parseCSVRow(csvContent, currentPos);
    
    if (!rowResult || !rowResult.values) {
      break; // No more rows
    }
    
    const values = rowResult.values;
    
    // Skip if not enough columns
    if (values.length < 7) {
      currentPos = rowResult.nextPos;
      continue;
    }
    
    // Extract values by header name
    const row = {
      srNo: getValue(values, headerMap, 'Sr No'),
      cityName: getValue(values, headerMap, 'City Name'),
      pointName: getValue(values, headerMap, 'Point Name'),
      address: getValue(values, headerMap, 'Address'),
      pointType: getValue(values, headerMap, 'Point Type'),
      schTime: getValue(values, headerMap, 'Sch Time'),
      gpsTime: getValue(values, headerMap, 'GPS Time'),
      delay: getValue(values, headerMap, 'Delay')
    };
    
    // Only add row if it has essential data
    if (row.pointName && row.gpsTime) {
      rows.push(row);
    }
    
    currentPos = rowResult.nextPos;
  }
  
  return rows;
}

/**
 * Parse a single CSV row, handling multiline quoted fields
 * Returns: { values: [...], nextPos: number }
 */
function parseCSVRow(csvContent, startPos) {
  const values = [];
  let current = '';
  let inQuotes = false;
  let pos = startPos;
  
  // Skip leading whitespace/newlines
  while (pos < csvContent.length && (csvContent[pos] === '\n' || csvContent[pos] === '\r')) {
    pos++;
  }
  
  if (pos >= csvContent.length) {
    return null; // End of content
  }
  
  while (pos < csvContent.length) {
    const char = csvContent[pos];
    const nextChar = pos < csvContent.length - 1 ? csvContent[pos + 1] : '';
    
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote ("")
        current += '"';
        pos += 2; // Skip both quotes
        continue;
      } else {
        // Toggle quote state
        inQuotes = !inQuotes;
        pos++;
        continue;
      }
    } else if (char === ',' && !inQuotes) {
      // End of field
      values.push(current.trim());
      current = '';
      pos++;
      continue;
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      // End of row (if not in quotes)
      // Skip remaining newline characters
      while (pos < csvContent.length && (csvContent[pos] === '\n' || csvContent[pos] === '\r')) {
        pos++;
      }
      break;
    } else {
      // Regular character (including newlines inside quoted fields)
      current += char;
      pos++;
    }
  }
  
  // Add last field
  if (current.length > 0 || values.length > 0) {
    values.push(current.trim());
  }
  
  return {
    values: values,
    nextPos: pos
  };
}

function getValue(values, headerMap, headerName) {
  const index = headerMap[headerName];
  if (index !== undefined && index < values.length) {
    return values[index].trim();
  }
  return '';
}

// ===============================
// GPS TIME PARSING
// ===============================
function parseGPSTime(gpsTimeStr) {
  // Format: "20-01-2026 20:51 PM" or "21-01-2026 00:03 AM"
  // Convert to ISO format: "2026-01-20T20:51:00"
  
  if (!gpsTimeStr || !gpsTimeStr.trim()) {
    return null;
  }
  
  try {
    // Remove extra whitespace and normalize
    const cleaned = gpsTimeStr.trim().replace(/\s+/g, ' ');
    
    // Pattern: DD-MM-YYYY HH:MM AM/PM
    const match = cleaned.match(/(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2})\s+(AM|PM)/i);
    
    if (!match) {
      Logger.log(`   ⚠️  Could not parse GPS time: ${gpsTimeStr}`);
      return null;
    }
    
    let day = parseInt(match[1], 10);
    let month = parseInt(match[2], 10);
    const year = parseInt(match[3], 10);
    let hour = parseInt(match[4], 10);
    const minute = parseInt(match[5], 10);
    const ampm = match[6].toUpperCase();
    
    // Convert 12-hour to 24-hour format
    if (ampm === 'PM' && hour !== 12) {
      hour += 12;
    } else if (ampm === 'AM' && hour === 12) {
      hour = 0;
    }
    
    // Create date string in ISO format
    const isoString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
    
    return isoString;
    
  } catch (error) {
    Logger.log(`   ⚠️  Error parsing GPS time "${gpsTimeStr}": ${error.toString()}`);
    return null;
  }
}

// ===============================
// SUPABASE API CALLS
// ===============================
/**
 * Fetch all trip_stop_events for a trip_id (batch operation)
 */
function fetchAllTripStopEvents(tripId) {
  try {
    const url = `${CONFIG.SUPABASE_URL}/rest/v1/trip_stop_events`;
    
    const params = {
      trip_id: `eq.${tripId}`,
      select: 'id,point_name,sequence_order,actual_time'
    };
    
    const options = {
      method: 'GET',
      headers: {
        'apikey': CONFIG.SUPABASE_KEY,
        'Authorization': `Bearer ${CONFIG.SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      }
    };
    
    const queryString = Object.keys(params).map(key => {
      return `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`;
    }).join('&');
    
    const response = UrlFetchApp.fetch(`${url}?${queryString}`, options);
    
    if (response.getResponseCode() !== 200) {
      Logger.log(`   ⚠️  API error: ${response.getResponseCode()} - ${response.getContentText()}`);
      return null;
    }
    
    const data = JSON.parse(response.getContentText());
    return data || [];
    
  } catch (error) {
    Logger.log(`   ⚠️  Error fetching trip_stop_events: ${error.toString()}`);
    return null;
  }
}

/**
 * Batch update actual_time for multiple stop events
 * Uses Supabase's upsert capability for efficient batch updates
 */
function batchUpdateActualTimes(updates) {
  if (updates.length === 0) {
    return { successCount: 0, errorCount: 0 };
  }
  
  let successCount = 0;
  let errorCount = 0;
  
  // Process in batches to avoid overwhelming the API
  const batchSize = CONFIG.BATCH_SIZE || 50;
  
  for (let i = 0; i < updates.length; i += batchSize) {
    const batch = updates.slice(i, i + batchSize);
    
    try {
      // Use Supabase's upsert with individual PATCH requests in batch
      // Note: Supabase REST API doesn't support true batch PATCH, so we'll do individual updates
      // but with rate limiting
      
      batch.forEach((update, batchIndex) => {
        try {
          const result = updateActualTime(update.id, update.actual_time);
          
          if (result.success) {
            successCount++;
          } else {
            errorCount++;
            Logger.log(`   ⚠️  Update failed for ${update.point_name}: ${result.error}`);
          }
          
          // Rate limiting: small delay between requests
          if (batchIndex < batch.length - 1 && CONFIG.API_DELAY_MS > 0) {
            Utilities.sleep(CONFIG.API_DELAY_MS);
          }
          
        } catch (error) {
          errorCount++;
          Logger.log(`   ⚠️  Exception updating ${update.point_name}: ${error.toString()}`);
        }
      });
      
      // Delay between batches
      if (i + batchSize < updates.length && CONFIG.API_DELAY_MS > 0) {
        Utilities.sleep(CONFIG.API_DELAY_MS * 2);
      }
      
    } catch (error) {
      errorCount += batch.length;
      Logger.log(`   ⚠️  Batch error: ${error.toString()}`);
    }
  }
  
  return { successCount: successCount, errorCount: errorCount };
}

/**
 * Update a single stop event's actual_time
 */
function updateActualTime(stopEventId, actualTime) {
  try {
    const url = `${CONFIG.SUPABASE_URL}/rest/v1/trip_stop_events`;
    
    const params = {
      id: `eq.${stopEventId}`
    };
    
    const payload = {
      actual_time: actualTime
    };
    
    const options = {
      method: 'PATCH',
      headers: {
        'apikey': CONFIG.SUPABASE_KEY,
        'Authorization': `Bearer ${CONFIG.SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      payload: JSON.stringify(payload)
    };
    
    const queryString = Object.keys(params).map(key => {
      return `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`;
    }).join('&');
    
    const response = UrlFetchApp.fetch(`${url}?${queryString}`, options);
    
    if (response.getResponseCode() === 204 || response.getResponseCode() === 200) {
      return {
        success: true
      };
    } else {
      return {
        success: false,
        error: `API returned ${response.getResponseCode()}: ${response.getContentText()}`
      };
    }
    
  } catch (error) {
    return {
      success: false,
      error: error.toString()
    };
  }
}

// ===============================
// LOGGING
// ===============================
function logToSheet(processed, errors, filesProcessed, totalFiles) {
  try {
    const sheet = SpreadsheetApp.openById(CONFIG.LOG_SHEET_ID).getActiveSheet();
    
    // Append log entry
    sheet.appendRow([
      new Date(),
      filesProcessed || 0,
      totalFiles || 0,
      processed,
      errors,
      'Daily Bus Delay Reports Processing'
    ]);
  } catch (error) {
    Logger.log(`⚠️  Could not log to sheet: ${error.toString()}`);
  }
}

// ===============================
// TESTING FUNCTIONS
// ===============================
function testTripIdExtraction() {
  const testCases = [
    'service_709_20-01-2026.csv',
    'service_659_20-01-2026.csv',
    'service_123_31-12-2025.csv'
  ];
  
  testCases.forEach(fileName => {
    const tripId = extractTripIdFromFileName(fileName);
    Logger.log(`${fileName} -> ${tripId}`);
  });
}

function testGPSTimeParsing() {
  const testCases = [
    '20-01-2026 20:51 PM',
    '21-01-2026 00:03 AM',
    '20-01-2026 17:52 PM',
    '21-01-2026 05:40 AM'
  ];
  
  testCases.forEach(timeStr => {
    const parsed = parseGPSTime(timeStr);
    Logger.log(`${timeStr} -> ${parsed}`);
  });
}

function testWithSampleFile() {
  // This function can be used to test with a sample CSV file
  // You would need to upload the file to Google Drive and get its ID
  const fileId = 'YOUR_GOOGLE_DRIVE_FILE_ID';
  const file = DriveApp.getFileById(fileId);
  const blob = file.getBlob();
  
  const attachment = {
    getName: () => file.getName(),
    getAs: (mimeType) => blob
  };
  
  const result = processCSVAttachment(attachment, file.getName());
  Logger.log(JSON.stringify(result, null, 2));
}
