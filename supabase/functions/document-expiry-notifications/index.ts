// ============================================================================
// SUPABASE EDGE FUNCTION: Document Expiry Email Notifications
// ============================================================================
// 
// WHAT THIS DOES:
// 1. Checks for documents expiring in 1, 3, 7, 10, 30 days
// 2. Checks for expired documents
// 3. Sends ONE consolidated email with all notifications
// 4. Records that notifications were sent
//
// HOW IT WORKS:
// - Called by pg_cron every Monday at 9 AM
// - Queries database for all expiring/expired documents
// - Combines all notifications into a single email
// - Sends emails via SendGrid API
// - Prevents duplicate emails
//
// ============================================================================

// Import Supabase client
// This lets us talk to the database
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

// ============================================================================
// CONFIGURATION
// ============================================================================
// These values come from environment variables (set in Supabase dashboard)
// Never hardcode passwords or secrets in code!

// Get Supabase URL and keys from environment
// These are automatically provided by Supabase Edge Functions
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('SUPABASE_PROJECT_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// Email Configuration
// Using SendGrid to send emails
const GMAIL_USER = Deno.env.get('GMAIL_USER') || 'ops.twilight@gmail.com'  // Sender email address
const GMAIL_APP_PASSWORD = Deno.env.get('GMAIL_APP_PASSWORD')!  // Gmail app password (required)
const SENDGRID_API_KEY = Deno.env.get('SENDGRID_API_KEY')  // SendGrid API key (required)
const NOTIFICATION_EMAIL = Deno.env.get('NOTIFICATION_EMAIL') || 'ops.twilight@gmail.com'  // Where to send notifications

// Environment detection (for staging vs production)
const ENVIRONMENT = Deno.env.get('ENVIRONMENT') || 'production'  // 'staging' or 'production'
const STAGING_PREFIX = ENVIRONMENT === 'staging' ? '[STAGING] ' : ''

// ============================================================================
// TYPES (TypeScript type definitions)
// ============================================================================
// These define what shape our data has
// Like a blueprint for the data

interface ExpiringDocument {
  id: string
  vehicle_number: string
  document_type: string
  expiry_date: string
  document_number: string | null
  vendor_name: string | null
  renewal_cost: number | null
  days_until_expiry: number
  assigned_to_email: string | null
  assigned_to_name: string | null
  vehicle_info: {
    vehicle_number: string
    make_model: string
    status: string
  }
}

interface NotificationConfig {
  days: number
  type: '3_days' | '10_days' | 'weekly' | 'monthly'
  subject: string
  getBody: (doc: ExpiringDocument) => string
}

// ============================================================================
// EMAIL TEMPLATES
// ============================================================================
// These functions create the email content
// Think of them like email templates

function createEmailSubject(days: number | null, isExpired: boolean = false): string {
  // Creates email subject
  // For expired: "Vehicle Documents That Have Expired"
  // For expiring: "Vehicle Documents Expiring in X Days"
  // Adds [STAGING] prefix if running in staging environment
  
  if (isExpired) {
    return `${STAGING_PREFIX}Vehicle Documents That Have Expired`
  }
  
  const dayText = days === 1 ? 'Day' : 'Days'
  return `${STAGING_PREFIX}Vehicle Documents Expiring in ${days} ${dayText}`
}

function createGroupedEmailBody(documents: ExpiringDocument[], days: number | null, isExpired: boolean = false): string {
  // Creates email body with documents grouped by document type
  // Format: Document type as heading, then table with Vehicle Number and Expiry Date
  // If expired, the table will be shown in red color
  
  if (documents.length === 0) {
    return isExpired ? 'No expired documents.' : 'No documents expiring.'
  }
  
  // Group documents by document type
  const groupedByType: { [key: string]: ExpiringDocument[] } = {}
  
  for (const doc of documents) {
    if (!groupedByType[doc.document_type]) {
      groupedByType[doc.document_type] = []
    }
    groupedByType[doc.document_type].push(doc)
  }
  
  // Build email body
  let body = isExpired 
    ? 'Vehicle Documents That Have Expired\n\n'
    : `Vehicle Documents Expiring in ${days} ${days === 1 ? 'Day' : 'Days'}\n\n`
  
  // Process each document type
  const documentTypes = Object.keys(groupedByType).sort()
  
  for (const docType of documentTypes) {
    const docs = groupedByType[docType]
    
    // Document type as heading (formatted like PDF: "AITP Permit", "State Tax", etc.)
    const formattedDocType = docType
      .replace(/_/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
    
    body += `${formattedDocType}\n`
    body += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'
    body += 'Vehicle No        | Expiry Date\n'
    
    // Add each document
    for (const doc of docs) {
      // Format date as "DD Month YYYY" (e.g., "09 January 2026")
      const expiryDate = new Date(doc.expiry_date)
      const day = expiryDate.getDate().toString().padStart(2, '0')
      const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                         'July', 'August', 'September', 'October', 'November', 'December']
      const month = monthNames[expiryDate.getMonth()]
      const year = expiryDate.getFullYear()
      const formattedDate = `${day} ${month} ${year}`
      
      // Format: Vehicle Number (padded) | Expiry Date
      body += `${doc.vehicle_number.padEnd(18)} | ${formattedDate}\n`
    }
    
    body += '\n'
  }
  
  body += '\nThis is an automated notification from Twilight FleetZen.'
  
  return body
}

function createGroupedEmailHTML(documents: ExpiringDocument[], days: number | null, isExpired: boolean = false): string {
  // Creates HTML email body with documents grouped by document type
  // Format matches the PDF example: proper HTML tables with formatted dates
  // If expired, table text will be in red color
  
  if (documents.length === 0) {
    return ''
  }
  
  // Group documents by document type
  const groupedByType: { [key: string]: ExpiringDocument[] } = {}
  
  for (const doc of documents) {
    if (!groupedByType[doc.document_type]) {
      groupedByType[doc.document_type] = []
    }
    groupedByType[doc.document_type].push(doc)
  }
  
  // Determine text color: red for expired, black for others
  const textColor = isExpired ? '#dc2626' : '#333333'  // Red for expired, dark gray for others
  const headingColor = isExpired ? '#991b1b' : '#2c3e50'  // Darker red for expired headings
  
  // Build HTML body
  let htmlBody = ''
  
  // Section heading
  if (isExpired) {
    htmlBody += '<h2 style="color: #dc2626; margin-top: 30px; margin-bottom: 10px; font-size: 20px; font-weight: 600; border-bottom: 2px solid #dc2626; padding-bottom: 5px;">Vehicle Documents That Have Expired</h2>'
    htmlBody += '<p style="color: #666; margin-bottom: 20px;">The following vehicle documents have already expired and require immediate attention.</p>'
  } else {
    htmlBody += `<h2 style="color: #2c3e50; margin-top: 30px; margin-bottom: 10px; font-size: 20px; font-weight: 600; border-bottom: 2px solid #2c3e50; padding-bottom: 5px;">Vehicle Documents Expiring in ${days} ${days === 1 ? 'Day' : 'Days'}</h2>`
    htmlBody += `<p style="color: #666; margin-bottom: 20px;">The following vehicle documents are set to expire in the next ${days} ${days === 1 ? 'day' : 'days'}.</p>`
  }
  
  // Process each document type
  const documentTypes = Object.keys(groupedByType).sort()
  
  for (const docType of documentTypes) {
    const docs = groupedByType[docType]
    
    // Document type as heading (formatted like PDF: "AITP Permit", "State Tax", etc.)
    // Convert underscores to spaces and format nicely
    const formattedDocType = docType
      .replace(/_/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
    
    htmlBody += `<h3 style="color: ${headingColor}; margin-top: 20px; margin-bottom: 10px; font-size: 16px; font-weight: 600;">${formattedDocType}</h3>`
    
    // Create table matching PDF format
    htmlBody += '<table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; border: 1px solid #ddd;">'
    htmlBody += '<thead>'
    htmlBody += '<tr style="background-color: #f5f5f5;">'
    htmlBody += '<th style="padding: 12px; text-align: left; border: 1px solid #ddd; font-weight: 600; color: #333;">Vehicle No</th>'
    htmlBody += '<th style="padding: 12px; text-align: left; border: 1px solid #ddd; font-weight: 600; color: #333;">Expiry Date</th>'
    htmlBody += '</tr>'
    htmlBody += '</thead>'
    htmlBody += '<tbody>'
    
    // Add each document row
    for (const doc of docs) {
      // Format date as "DD Month YYYY" (e.g., "09 January 2026")
      const expiryDate = new Date(doc.expiry_date)
      const day = expiryDate.getDate().toString().padStart(2, '0')
      const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                         'July', 'August', 'September', 'October', 'November', 'December']
      const month = monthNames[expiryDate.getMonth()]
      const year = expiryDate.getFullYear()
      const formattedDate = `${day} ${month} ${year}`
      
      htmlBody += '<tr>'
      htmlBody += `<td style="padding: 10px; border: 1px solid #ddd; color: ${textColor}; font-family: Arial, sans-serif;">${doc.vehicle_number}</td>`
      htmlBody += `<td style="padding: 10px; border: 1px solid #ddd; color: ${textColor}; font-family: Arial, sans-serif;">${formattedDate}</td>`
      htmlBody += '</tr>'
    }
    
    htmlBody += '</tbody>'
    htmlBody += '</table>'
  }
  
  return htmlBody
}

/**
 * Creates a consolidated HTML email with all notification sections
 * Combines expired, 1-day, 3-day, 7-day, 10-day, and 30-day notifications into one email
 */
function createConsolidatedEmailHTML(
  expiredDocs: ExpiringDocument[],
  oneDayDocs: ExpiringDocument[],
  threeDayDocs: ExpiringDocument[],
  sevenDayDocs: ExpiringDocument[],
  tenDayDocs: ExpiringDocument[],
  thirtyDayDocs: ExpiringDocument[]
): string {
  let htmlBody = ''
  
  // Main heading
  htmlBody += '<h1 style="color: #2c3e50; margin-top: 0; margin-bottom: 20px; font-size: 26px; font-weight: 700;">Weekly Document Expiry Report</h1>'
  htmlBody += '<p style="color: #666; margin-bottom: 30px; font-size: 14px;">This is your weekly summary of all vehicle documents that are expiring or have expired. Please review and take necessary action.</p>'
  
  // Count total documents
  const totalDocs = expiredDocs.length + oneDayDocs.length + threeDayDocs.length + 
                    sevenDayDocs.length + tenDayDocs.length + thirtyDayDocs.length
  
  if (totalDocs === 0) {
    htmlBody += '<p style="color: #666; padding: 20px; background-color: #f8f9fa; border-radius: 5px; text-align: center;">✅ No documents expiring or expired at this time.</p>'
    return htmlBody
  }
  
  // Summary section - show all categories for clarity
  htmlBody += '<div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin-bottom: 30px; border-left: 4px solid #2c3e50;">'
  htmlBody += '<h3 style="color: #2c3e50; margin-top: 0; margin-bottom: 10px; font-size: 16px;">Summary</h3>'
  htmlBody += '<ul style="margin: 0; padding-left: 20px; color: #333;">'
  // Always show all categories, even if 0
  htmlBody += `<li style="color: ${expiredDocs.length > 0 ? '#dc2626' : '#666'}; margin-bottom: 5px;"><strong>${expiredDocs.length}</strong> document(s) expired</li>`
  htmlBody += `<li style="margin-bottom: 5px; color: ${oneDayDocs.length > 0 ? '#333' : '#999'};"><strong>${oneDayDocs.length}</strong> document(s) expiring in 1 day</li>`
  htmlBody += `<li style="margin-bottom: 5px; color: ${threeDayDocs.length > 0 ? '#333' : '#999'};"><strong>${threeDayDocs.length}</strong> document(s) expiring in 3 days</li>`
  htmlBody += `<li style="margin-bottom: 5px; color: ${sevenDayDocs.length > 0 ? '#333' : '#999'};"><strong>${sevenDayDocs.length}</strong> document(s) expiring in 7 days</li>`
  htmlBody += `<li style="margin-bottom: 5px; color: ${tenDayDocs.length > 0 ? '#333' : '#999'};"><strong>${tenDayDocs.length}</strong> document(s) expiring in 10 days</li>`
  htmlBody += `<li style="margin-bottom: 5px; color: ${thirtyDayDocs.length > 0 ? '#333' : '#999'};"><strong>${thirtyDayDocs.length}</strong> document(s) expiring in 30 days</li>`
  htmlBody += '</ul>'
  htmlBody += '</div>'
  
  // Add each section (order: expired first, then by urgency)
  // Always show all sections, even if empty, for complete visibility
  
  // Expired documents section
  if (expiredDocs.length > 0) {
    htmlBody += createGroupedEmailHTML(expiredDocs, null, true)
  } else {
    htmlBody += '<div style="margin-bottom: 30px; padding: 15px; background-color: #f8f9fa; border-left: 4px solid #dc2626; border-radius: 5px;">'
    htmlBody += '<h2 style="color: #dc2626; margin-top: 0; margin-bottom: 10px; font-size: 20px; font-weight: 600; border-bottom: 2px solid #dc2626; padding-bottom: 5px;">Vehicle Documents That Have Expired</h2>'
    htmlBody += '<p style="color: #666; margin: 0;">✅ No expired documents at this time.</p>'
    htmlBody += '</div>'
  }
  
  // 1-day documents section
  if (oneDayDocs.length > 0) {
    htmlBody += createGroupedEmailHTML(oneDayDocs, 1, false)
  } else {
    htmlBody += '<div style="margin-bottom: 30px; padding: 15px; background-color: #f8f9fa; border-left: 4px solid #2c3e50; border-radius: 5px;">'
    htmlBody += '<h2 style="color: #2c3e50; margin-top: 0; margin-bottom: 10px; font-size: 20px; font-weight: 600; border-bottom: 2px solid #2c3e50; padding-bottom: 5px;">Vehicle Documents Expiring in 1 Day</h2>'
    htmlBody += '<p style="color: #666; margin: 0;">✅ No documents expiring in 1 day.</p>'
    htmlBody += '</div>'
  }
  
  // 3-day documents section
  if (threeDayDocs.length > 0) {
    htmlBody += createGroupedEmailHTML(threeDayDocs, 3, false)
  } else {
    htmlBody += '<div style="margin-bottom: 30px; padding: 15px; background-color: #f8f9fa; border-left: 4px solid #2c3e50; border-radius: 5px;">'
    htmlBody += '<h2 style="color: #2c3e50; margin-top: 0; margin-bottom: 10px; font-size: 20px; font-weight: 600; border-bottom: 2px solid #2c3e50; padding-bottom: 5px;">Vehicle Documents Expiring in 3 Days</h2>'
    htmlBody += '<p style="color: #666; margin: 0;">✅ No documents expiring in 3 days.</p>'
    htmlBody += '</div>'
  }
  
  // 7-day documents section
  if (sevenDayDocs.length > 0) {
    htmlBody += createGroupedEmailHTML(sevenDayDocs, 7, false)
  } else {
    htmlBody += '<div style="margin-bottom: 30px; padding: 15px; background-color: #f8f9fa; border-left: 4px solid #2c3e50; border-radius: 5px;">'
    htmlBody += '<h2 style="color: #2c3e50; margin-top: 0; margin-bottom: 10px; font-size: 20px; font-weight: 600; border-bottom: 2px solid #2c3e50; padding-bottom: 5px;">Vehicle Documents Expiring in 7 Days</h2>'
    htmlBody += '<p style="color: #666; margin: 0;">✅ No documents expiring in 7 days.</p>'
    htmlBody += '</div>'
  }
  
  // 10-day documents section
  if (tenDayDocs.length > 0) {
    htmlBody += createGroupedEmailHTML(tenDayDocs, 10, false)
  } else {
    htmlBody += '<div style="margin-bottom: 30px; padding: 15px; background-color: #f8f9fa; border-left: 4px solid #2c3e50; border-radius: 5px;">'
    htmlBody += '<h2 style="color: #2c3e50; margin-top: 0; margin-bottom: 10px; font-size: 20px; font-weight: 600; border-bottom: 2px solid #2c3e50; padding-bottom: 5px;">Vehicle Documents Expiring in 10 Days</h2>'
    htmlBody += '<p style="color: #666; margin: 0;">✅ No documents expiring in 10 days.</p>'
    htmlBody += '</div>'
  }
  
  // 30-day documents section
  if (thirtyDayDocs.length > 0) {
    htmlBody += createGroupedEmailHTML(thirtyDayDocs, 30, false)
  } else {
    htmlBody += '<div style="margin-bottom: 30px; padding: 15px; background-color: #f8f9fa; border-left: 4px solid #2c3e50; border-radius: 5px;">'
    htmlBody += '<h2 style="color: #2c3e50; margin-top: 0; margin-bottom: 10px; font-size: 20px; font-weight: 600; border-bottom: 2px solid #2c3e50; padding-bottom: 5px;">Vehicle Documents Expiring in 30 Days</h2>'
    htmlBody += '<p style="color: #666; margin: 0;">✅ No documents expiring in 30 days.</p>'
    htmlBody += '</div>'
  }
  
  return htmlBody
}

/**
 * Creates a consolidated plain text email body
 */
function createConsolidatedEmailBody(
  expiredDocs: ExpiringDocument[],
  oneDayDocs: ExpiringDocument[],
  threeDayDocs: ExpiringDocument[],
  sevenDayDocs: ExpiringDocument[],
  tenDayDocs: ExpiringDocument[],
  thirtyDayDocs: ExpiringDocument[]
): string {
  let body = 'WEEKLY DOCUMENT EXPIRY REPORT\n'
  body += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n'
  body += 'This is your weekly summary of all vehicle documents that are expiring or have expired.\n\n'
  
  const totalDocs = expiredDocs.length + oneDayDocs.length + threeDayDocs.length + 
                    sevenDayDocs.length + tenDayDocs.length + thirtyDayDocs.length
  
  if (totalDocs === 0) {
    body += '✅ No documents expiring or expired at this time.\n'
    return body
  }
  
  body += 'SUMMARY:\n'
  // Always show all categories in summary
  body += `- ${expiredDocs.length} document(s) expired\n`
  body += `- ${oneDayDocs.length} document(s) expiring in 1 day\n`
  body += `- ${threeDayDocs.length} document(s) expiring in 3 days\n`
  body += `- ${sevenDayDocs.length} document(s) expiring in 7 days\n`
  body += `- ${tenDayDocs.length} document(s) expiring in 10 days\n`
  body += `- ${thirtyDayDocs.length} document(s) expiring in 30 days\n`
  body += '\n'
  
  // Always show all sections, even if empty
  // Expired documents section
  if (expiredDocs.length > 0) {
    body += createGroupedEmailBody(expiredDocs, null, true)
  } else {
    body += 'Vehicle Documents That Have Expired\n'
    body += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'
    body += '✅ No expired documents at this time.\n'
  }
  body += '\n\n'
  
  // 1-day documents section
  if (oneDayDocs.length > 0) {
    body += createGroupedEmailBody(oneDayDocs, 1, false)
  } else {
    body += 'Vehicle Documents Expiring in 1 Day\n'
    body += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'
    body += '✅ No documents expiring in 1 day.\n'
  }
  body += '\n\n'
  
  // 3-day documents section
  if (threeDayDocs.length > 0) {
    body += createGroupedEmailBody(threeDayDocs, 3, false)
  } else {
    body += 'Vehicle Documents Expiring in 3 Days\n'
    body += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'
    body += '✅ No documents expiring in 3 days.\n'
  }
  body += '\n\n'
  
  // 7-day documents section
  if (sevenDayDocs.length > 0) {
    body += createGroupedEmailBody(sevenDayDocs, 7, false)
  } else {
    body += 'Vehicle Documents Expiring in 7 Days\n'
    body += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'
    body += '✅ No documents expiring in 7 days.\n'
  }
  body += '\n\n'
  
  // 10-day documents section
  if (tenDayDocs.length > 0) {
    body += createGroupedEmailBody(tenDayDocs, 10, false)
  } else {
    body += 'Vehicle Documents Expiring in 10 Days\n'
    body += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'
    body += '✅ No documents expiring in 10 days.\n'
  }
  body += '\n\n'
  
  // 30-day documents section
  if (thirtyDayDocs.length > 0) {
    body += createGroupedEmailBody(thirtyDayDocs, 30, false)
  } else {
    body += 'Vehicle Documents Expiring in 30 Days\n'
    body += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'
    body += '✅ No documents expiring in 30 days.\n'
  }
  body += '\n\n'
  
  body += '\nThis is an automated notification from Twilight FleetZen.\n'
  
  return body
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Checks if a notification type was already sent today
 * Prevents duplicate emails for the same notification type
 * For grouped notifications, documentId is null
 */
async function hasNotificationBeenSent(
  supabase: any,
  documentId: string | null,
  notificationType: string
): Promise<boolean> {
  const today = new Date().toISOString().split('T')[0]  // Get today's date (YYYY-MM-DD)
  
  let query = supabase
    .from('document_expiry_notifications')
    .select('id')
    .eq('notification_type', notificationType)
    .gte('sent_at', `${today}T00:00:00`)  // From start of today
    .lt('sent_at', `${today}T23:59:59`)   // Until end of today
    
  // For grouped notifications (documentId is null), check for NULL document_id
  // For individual notifications, check for specific document_id
  if (documentId === null) {
    query = query.is('document_id', null)
  } else {
    query = query.eq('document_id', documentId)
  }
  
  const { data, error } = await query.limit(1).single()
  
  if (error && error.code !== 'PGRST116') {  // PGRST116 = no rows found (that's OK)
    console.error('Error checking notification:', error)
    return false  // If error, assume not sent (safer to send than miss)
  }
  
  return !!data  // Returns true if record exists, false otherwise
}

/**
 * Records that a notification was sent
 * Like writing in a log book
 * For grouped notifications, documentId is null
 */
async function recordNotificationSent(
  supabase: any,
  documentId: string | null,
  notificationType: string,
  recipientEmail: string,
  daysUntilExpiry: number
): Promise<void> {
  const insertData: any = {
    notification_type: notificationType,
    recipient_email: recipientEmail,
    days_until_expiry: daysUntilExpiry
  }
  
  // Only include document_id if it's not null (for individual notifications)
  if (documentId !== null) {
    insertData.document_id = documentId
  }
  
  const { error } = await supabase
    .from('document_expiry_notifications')
    .insert(insertData)
  
  if (error) {
    console.error('Error recording notification:', error)
    throw error
  }
  
  if (documentId === null) {
    console.log(`✅ Recorded ${notificationType} notification (grouped)`)
  } else {
    console.log(`✅ Recorded ${notificationType} notification for document ${documentId}`)
  }
}

/**
 * Sends an email using SendGrid API (supports Gmail SMTP)
 * 
 * SendGrid allows sending from Gmail addresses without domain verification
 */
async function sendEmail(
  to: string,
  subject: string,
  body: string,
  htmlBody?: string
): Promise<void> {
  try {
    if (!SENDGRID_API_KEY) {
      throw new Error('SENDGRID_API_KEY not configured. Please set it in Supabase secrets.')
    }
    
    console.log(`📧 Sending email to: ${to}`)
    console.log(`   Subject: ${subject}`)
    console.log(`   From: ${GMAIL_USER}`)
    
    // Send email via SendGrid API
    // SendGrid supports sending from Gmail addresses directly
    // Using proper HTML formatting to avoid spam filters
    // If htmlBody is provided, wrap it in full HTML structure; otherwise create default HTML
    const finalHtmlBody = htmlBody ? `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #f8f9fa; padding: 20px; border-radius: 5px;">
    ${htmlBody}
    <p style="margin-top: 20px; font-size: 12px; color: #666;">
      This is an automated notification from Twilight FleetZen.<br>
      Please do not reply to this email.
    </p>
  </div>
</body>
</html>
    `.trim() : `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #f8f9fa; padding: 20px; border-radius: 5px;">
    <h2 style="color: #2c3e50; margin-top: 0;">${subject}</h2>
    <div style="background-color: white; padding: 20px; border-radius: 5px; margin-top: 20px;">
      <pre style="font-family: 'Courier New', monospace; white-space: pre-wrap; font-size: 14px; line-height: 1.5; margin: 0;">${body.replace(/\n/g, '\n')}</pre>
    </div>
    <p style="margin-top: 20px; font-size: 12px; color: #666;">
      This is an automated notification from Twilight FleetZen.<br>
      Please do not reply to this email.
    </p>
  </div>
</body>
</html>
    `.trim()
    
    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SENDGRID_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: {
          email: GMAIL_USER,
          name: 'Twilight FleetZen'
        },
        reply_to: {
          email: GMAIL_USER,
          name: 'Twilight FleetZen Support'
        },
        personalizations: [{
          to: [{ email: to }],
          subject: subject
        }],
        content: [
          {
            type: 'text/plain',
            value: body
          },
          {
            type: 'text/html',
            value: finalHtmlBody
          }
        ],
        // Add categories for tracking
        categories: ['document-expiry-notification'],
        // Add custom args for tracking
        custom_args: {
          notification_type: 'document_expiry',
          system: 'twilight_fleetzen'
        }
      }),
    })
    
    if (!response.ok) {
      const errorText = await response.text()
      console.error(`❌ SendGrid API error: ${response.status}`, errorText)
      
      // Check for common SendGrid errors
      let errorMessage = `Failed to send email: ${response.status}`
      try {
        const errorJson = JSON.parse(errorText)
        if (errorJson.errors) {
          errorJson.errors.forEach((err: any) => {
            console.error(`   Error: ${err.message}`)
            if (err.message.includes('authorization grant') || err.message.includes('invalid') || err.message.includes('expired') || err.message.includes('revoked')) {
              console.error(`   ⚠️  SendGrid API Key is invalid, expired, or revoked.`)
              console.error(`   📝 Steps to fix:`)
              console.error(`      1. Go to Supabase Dashboard → Edge Functions → Secrets`)
              console.error(`      2. Check if SENDGRID_API_KEY is set correctly`)
              console.error(`      3. Get a new API key from SendGrid: https://app.sendgrid.com/settings/api_keys`)
              console.error(`      4. Update the secret in Supabase`)
              errorMessage = `SendGrid API Key is invalid, expired, or revoked. Please check your SENDGRID_API_KEY secret in Supabase.`
            } else if (err.message.includes('sender') || err.message.includes('Sender Identity') || err.message.includes('verified') || err.message.includes('from address does not match')) {
              console.error(`   ⚠️  SendGrid requires sender verification.`)
              console.error(`   📝 Steps to fix:`)
              console.error(`      1. Go to SendGrid: https://app.sendgrid.com/settings/sender_auth/senders/new`)
              console.error(`      2. Click "Create a Sender"`)
              console.error(`      3. Enter: ${GMAIL_USER}`)
              console.error(`      4. Verify the email address (check your inbox for verification email)`)
              console.error(`      5. Once verified, try sending again`)
              console.error(`   OR use a verified domain/email address in your SendGrid account`)
              errorMessage = `SendGrid requires sender verification. Please verify ${GMAIL_USER} as a Sender Identity in SendGrid.`
            }
          })
        }
      } catch (e) {
        // Error text is not JSON, that's okay
        if (response.status === 401) {
          errorMessage = `SendGrid API Key is invalid, expired, or revoked. Please check your SENDGRID_API_KEY secret in Supabase.`
        } else if (response.status === 403) {
          errorMessage = `SendGrid requires sender verification. Please verify ${GMAIL_USER} as a Sender Identity in SendGrid. Visit https://app.sendgrid.com/settings/sender_auth/senders/new`
        }
      }
      
      throw new Error(errorMessage)
    }
    
    // SendGrid returns 202 Accepted on success (not 200)
    const responseText = await response.text()
    console.log(`✅ Email sent successfully via SendGrid!`)
    console.log(`   Response status: ${response.status}`)
    console.log(`   Response: ${responseText || 'No response body'}`)
    console.log(`   From: ${GMAIL_USER}`)
    console.log(`   To: ${to}`)
    console.log(`   ⚠️  If email not received, check:`)
    console.log(`      1. Spam/Junk folder`)
    console.log(`      2. SendGrid Activity page: https://app.sendgrid.com/activity`)
    console.log(`      3. Sender verification in SendGrid`)
    
  } catch (error) {
    console.error(`❌ Failed to send email to ${to}:`, error)
    throw error
  }
}

/**
 * Processes documents expiring in a specific number of days
 */
/**
 * Processes expired documents
 * Sends notification for documents that have already expired
 */
async function processExpiredDocuments(
  supabase: any
): Promise<number> {
  console.log(`\n🔍 Checking for expired documents...`)
  
  // Call database function to get expired documents
  const { data: documents, error } = await supabase.rpc('get_expired_documents')
  
  if (error) {
    console.error(`❌ Error fetching expired documents:`, error)
    return 0
  }
  
  if (!documents || documents.length === 0) {
    console.log(`✅ No expired documents found`)
    return 0
  }
  
  console.log(`📋 Found ${documents.length} expired document(s)`)
  
  // Check if we already sent expired notification today
  const alreadySent = await hasNotificationBeenSent(
    supabase,
    null,
    'expired'
  )
  
  if (alreadySent) {
    console.log(`⏭️  Skipping expired notification (already sent today)`)
    return 0
  }
  
  try {
    // Create grouped email content (all expired documents in one email)
    const subject = createEmailSubject(null, true)
    const body = createGroupedEmailBody(documents as ExpiringDocument[], null, true)
    const htmlBody = createGroupedEmailHTML(documents as ExpiringDocument[], null, true)
    
    // Send ONE email with all expired documents
    await sendEmail(NOTIFICATION_EMAIL, subject, body, htmlBody)
    
    // Record that we sent this notification type today
    await recordNotificationSent(
      supabase,
      null,
      'expired',
      NOTIFICATION_EMAIL,
      0  // days_until_expiry is 0 for expired (or negative)
    )
    
    console.log(`✅ Sent expired notification email with ${documents.length} document(s)`)
    return 1
    
  } catch (error) {
    console.error(`❌ Error sending expired notification:`, error)
    return 0
  }
}

/**
 * Processes documents expiring in a specific number of days
 * Now sends ONE email per notification type with all documents grouped
 */
async function processExpiringDocuments(
  supabase: any,
  days: number,
  notificationType: '1_day' | '3_days' | '10_days' | 'weekly' | 'monthly'
): Promise<number> {
  console.log(`\n🔍 Checking for documents expiring in ${days} days...`)
  
  // Call our database function to get expiring documents
  // Note: Parameter name must match the function definition (p_days_until_expiry)
  const { data: documents, error } = await supabase.rpc('get_expiring_documents', {
    p_days_until_expiry: days
  })
  
  if (error) {
    console.error(`❌ Error fetching documents expiring in ${days} days:`, error)
    return 0
  }
  
  if (!documents || documents.length === 0) {
    console.log(`✅ No documents expiring in ${days} days`)
    return 0
  }
  
  console.log(`📋 Found ${documents.length} document(s) expiring in ${days} days`)
  
  // Check if we already sent this notification type today
  // For grouped notifications, we use NULL document_id
  const alreadySent = await hasNotificationBeenSent(
    supabase,
    null,  // NULL for grouped notifications
    notificationType
  )
  
  if (alreadySent) {
    console.log(`⏭️  Skipping ${notificationType} notification (already sent today)`)
    return 0
  }
  
  try {
    // Create grouped email content (all documents in one email)
    const subject = createEmailSubject(days, false)
    const body = createGroupedEmailBody(documents as ExpiringDocument[], days, false)
    const htmlBody = createGroupedEmailHTML(documents as ExpiringDocument[], days, false)
    
    // Send ONE email with all documents
    await sendEmail(NOTIFICATION_EMAIL, subject, body, htmlBody)
    
    // Record that we sent this notification type today
    // Use NULL document_id for grouped notifications
    await recordNotificationSent(
      supabase,
      null,  // NULL for grouped notifications
      notificationType,
      NOTIFICATION_EMAIL,
      days
    )
    
    console.log(`✅ Sent ${notificationType} notification email with ${documents.length} document(s)`)
    return 1  // Return 1 because we sent 1 email (not per document)
    
  } catch (error) {
    console.error(`❌ Error sending ${notificationType} notification:`, error)
    return 0
  }
}

/**
 * Processes weekly notifications
 * Sends notification if document expires in 7, 14, 21, etc. days
 */
async function processWeeklyNotifications(
  supabase: any
): Promise<number> {
  console.log(`\n🔍 Checking for weekly notifications...`)
  
  // Get documents expiring in 7, 14, 21, 28 days (multiples of 7)
  const weeklyDays = [7, 14, 21, 28]
  let totalSent = 0
  
  for (const days of weeklyDays) {
    const sent = await processExpiringDocuments(supabase, days, 'weekly')
    totalSent += sent
  }
  
  return totalSent
}

// ============================================================================
// MAIN FUNCTION (Entry Point)
// ============================================================================
// This is what gets called when the Edge Function runs

Deno.serve(async (req) => {
  try {
    console.log('🚀 Document Expiry Notification Function Started')
    console.log('⏰ Time:', new Date().toISOString())
    
    // Verify environment variables are set
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error('❌ Missing Supabase credentials')
      throw new Error('Supabase credentials not configured. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.')
    }
    
    // Check if using SendGrid or Gmail SMTP directly
    const useSendGrid = !!SENDGRID_API_KEY
    
    if (!useSendGrid && !GMAIL_APP_PASSWORD) {
      console.error('❌ Missing email credentials')
      throw new Error('Either SENDGRID_API_KEY or GMAIL_APP_PASSWORD must be configured.')
    }
    
    console.log('✅ Environment variables verified')
    console.log(`📧 Emails will be sent FROM: ${GMAIL_USER}`)
    console.log(`📧 Emails will be sent TO: ${NOTIFICATION_EMAIL}`)
    
    // Create Supabase client with service role key
    // Service role key has full access (needed for this function)
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    console.log('✅ Supabase client created')
    
    // Check if we already sent the weekly consolidated notification this week
    // We check for 'weekly_consolidated' notification type
    const alreadySent = await hasNotificationBeenSent(
      supabase,
      null,
      'weekly_consolidated'
    )
    
    if (alreadySent) {
      console.log('⏭️  Skipping weekly consolidated notification (already sent this week)')
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Weekly consolidated notification already sent this week.',
          timestamp: new Date().toISOString(),
          notifications_sent: 0
        }),
        {
          headers: { 'Content-Type': 'application/json' },
          status: 200
        }
      )
    }
    
    // Collect all documents from different categories
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('📊 COLLECTING ALL DOCUMENT EXPIRY DATA')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    
    // 1. Expired documents
    console.log('🔍 Checking for expired documents...')
    const { data: expiredDocs, error: expiredError } = await supabase.rpc('get_expired_documents')
    if (expiredError) {
      console.error(`❌ Error fetching expired documents:`, expiredError)
    }
    const expiredDocuments = (expiredDocs || []) as ExpiringDocument[]
    console.log(`📋 Found ${expiredDocuments.length} expired document(s)`)
    
    // 2. Documents expiring in 1 day
    console.log('🔍 Checking for documents expiring in 1 day...')
    const { data: oneDayDocs, error: oneDayError } = await supabase.rpc('get_expiring_documents', {
      p_days_until_expiry: 1
    })
    if (oneDayError) {
      console.error(`❌ Error fetching 1-day documents:`, oneDayError)
    }
    const oneDayDocuments = (oneDayDocs || []) as ExpiringDocument[]
    console.log(`📋 Found ${oneDayDocuments.length} document(s) expiring in 1 day`)
    
    // 3. Documents expiring in 3 days
    console.log('🔍 Checking for documents expiring in 3 days...')
    const { data: threeDayDocs, error: threeDayError } = await supabase.rpc('get_expiring_documents', {
      p_days_until_expiry: 3
    })
    if (threeDayError) {
      console.error(`❌ Error fetching 3-day documents:`, threeDayError)
    }
    const threeDayDocuments = (threeDayDocs || []) as ExpiringDocument[]
    console.log(`📋 Found ${threeDayDocuments.length} document(s) expiring in 3 days`)
    
    // 4. Documents expiring in 7 days
    console.log('🔍 Checking for documents expiring in 7 days...')
    const { data: sevenDayDocs, error: sevenDayError } = await supabase.rpc('get_expiring_documents', {
      p_days_until_expiry: 7
    })
    if (sevenDayError) {
      console.error(`❌ Error fetching 7-day documents:`, sevenDayError)
    }
    const sevenDayDocuments = (sevenDayDocs || []) as ExpiringDocument[]
    console.log(`📋 Found ${sevenDayDocuments.length} document(s) expiring in 7 days`)
    
    // 5. Documents expiring in 10 days
    console.log('🔍 Checking for documents expiring in 10 days...')
    const { data: tenDayDocs, error: tenDayError } = await supabase.rpc('get_expiring_documents', {
      p_days_until_expiry: 10
    })
    if (tenDayError) {
      console.error(`❌ Error fetching 10-day documents:`, tenDayError)
    }
    const tenDayDocuments = (tenDayDocs || []) as ExpiringDocument[]
    console.log(`📋 Found ${tenDayDocuments.length} document(s) expiring in 10 days`)
    
    // 6. Documents expiring in 30 days
    console.log('🔍 Checking for documents expiring in 30 days...')
    const { data: thirtyDayDocs, error: thirtyDayError } = await supabase.rpc('get_expiring_documents', {
      p_days_until_expiry: 30
    })
    if (thirtyDayError) {
      console.error(`❌ Error fetching 30-day documents:`, thirtyDayError)
    }
    const thirtyDayDocuments = (thirtyDayDocs || []) as ExpiringDocument[]
    console.log(`📋 Found ${thirtyDayDocuments.length} document(s) expiring in 30 days`)
    
    // Calculate total documents
    const totalDocs = expiredDocuments.length + oneDayDocuments.length + threeDayDocuments.length + 
                      sevenDayDocuments.length + tenDayDocuments.length + thirtyDayDocuments.length
    
    console.log(`\n📊 TOTAL: ${totalDocs} document(s) found across all categories`)
    
    // Create consolidated email
    const subject = `${STAGING_PREFIX}Weekly Document Expiry Report`
    const body = createConsolidatedEmailBody(
      expiredDocuments,
      oneDayDocuments,
      threeDayDocuments,
      sevenDayDocuments,
      tenDayDocuments,
      thirtyDayDocuments
    )
    const htmlBody = createConsolidatedEmailHTML(
      expiredDocuments,
      oneDayDocuments,
      threeDayDocuments,
      sevenDayDocuments,
      tenDayDocuments,
      thirtyDayDocuments
    )
    
    // Send ONE consolidated email
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('📧 SENDING CONSOLIDATED WEEKLY EMAIL')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    
    await sendEmail(NOTIFICATION_EMAIL, subject, body, htmlBody)
    
    // Record that we sent the weekly consolidated notification
    await recordNotificationSent(
      supabase,
      null,
      'weekly_consolidated',
      NOTIFICATION_EMAIL,
      0  // days_until_expiry doesn't apply to consolidated notifications
    )
    
    console.log(`✅ Sent consolidated weekly email with ${totalDocs} total document(s)`)
    
    // Final summary
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('✅ FUNCTION COMPLETED SUCCESSFULLY')
    console.log(`📊 Total documents included: ${totalDocs}`)
    console.log(`📧 Email sent: 1 consolidated weekly report`)
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    
    // Return success response
    return new Response(
      JSON.stringify({
        success: true,
        message: `Weekly consolidated notification sent. ${totalDocs} document(s) included.`,
        timestamp: new Date().toISOString(),
        notifications_sent: 1,
        documents_included: totalDocs
      }),
      {
        headers: { 'Content-Type': 'application/json' },
        status: 200
      }
    )
    
  } catch (error) {
    // Handle errors
    console.error('❌ ERROR:', error)
    
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      }),
      {
        headers: { 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})
