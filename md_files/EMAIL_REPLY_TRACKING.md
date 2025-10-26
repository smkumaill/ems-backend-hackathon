# Email Reply Tracking - Complete Implementation

## 🎯 Overview
Automatically save email replies from external parties to the database when they respond to emails sent through the system.

## ✅ What Was Implemented

### 1. **Sent Email Database Storage**
- When sending an email via Gmail service, it's automatically saved to the `emails` table
- Auto-creates an `EmailWorkflow` if one isn't provided
- Stores Gmail message ID and thread ID for tracking

### 2. **Thread-Based Reply Detection**
- Webhook only processes messages from threads that exist in the database
- Filters out unrelated emails automatically
- Only tracks replies to emails you initiated

### 3. **Reply Email Storage**
- When a reply is received:
  - Original email status is updated to `'replied'`
  - Reply is saved as a new email record in the database
  - Links reply to original email via `parentEmailId`
  - Preserves all thread information
  - Extracts sender name from email address

## 📊 Database Structure

### Sent Email Record
```typescript
{
  workflowId: string,
  eventId?: string,
  taskId?: string,
  recipientEmail: string,
  subject: string,
  body: string,
  status: 'sent',
  gmailMessageId: string,
  gmailThreadId: string,
  sentAt: Date,
  // ... other fields
}
```

### Reply Email Record
```typescript
{
  workflowId: string, // Same as original
  eventId?: string,    // Same as original
  taskId?: string,     // Same as original
  recipientEmail: string, // Person who replied
  recipientName: string,  // Extracted from email
  subject: string,
  body: string,
  status: 'replied',
  gmailMessageId: string, // Reply's message ID
  gmailThreadId: string,  // Same thread ID
  sentAt: Date,           // When reply was sent
  repliedAt: Date,        // When reply was received
  parentEmailId: string,  // Links to original email
  metadata: {
    isReply: true,
    inReplyTo: string,
    references: string
  }
}
```

## 🔄 Complete Flow

### Sending an Email
1. User calls Gmail service `sendEmail()` with recipient info
2. Email is sent via Gmail API
3. Response contains `messageId` and `threadId`
4. Auto-creates workflow if needed
5. Saves email to database with status `'sent'`
6. Returns email ID and thread ID

### Receiving a Reply
1. Gmail sends webhook notification to your endpoint
2. Webhook service extracts history ID from notification
3. Fetches messages added since last history ID
4. For each new message:
   - Checks if thread ID exists in `emails` table
   - If NOT found: skips processing
   - If found: processes as a reply
5. Fetches full message details from Gmail
6. Updates original email status to `'replied'`
7. Saves reply as new email record linked to original
8. Executes custom handlers (vendor checks, task updates, etc.)

## 📝 Key Files Modified

### `src/gmail/gmail.service.ts`
- Added database fields to `SendEmailOptions` interface
- Auto-creates `EmailWorkflow` if not provided
- Saves sent emails via `saveEmailToDatabase()` method
- Returns `emailId` in response

### `src/gmail/gmail-webhook.service.ts`
- Initializes history ID on first webhook (no processing)
- Only processes messages from tracked threads
- Saves replies to database in `handleEmailReply()`
- Extracts sender name with `extractNameFromEmail()`
- Updates original email status
- Links reply to original via `parentEmailId`

## 🧪 Testing

### Test Sending an Email
```bash
./test-gmail-interactive.sh
# Choose option 2: Send email
# Email is saved to database automatically
```

### Test Receiving a Reply
1. Send an email using the test script
2. Note the thread ID from the response
3. Reply to that email from another account
4. Check the logs - you should see:
   - Webhook notification received
   - Thread ID found in database
   - Reply processing started
   - Original email updated to 'replied'
   - Reply saved to database

### Check Database
```sql
-- View sent emails
SELECT id, recipientEmail, subject, status, gmailThreadId, sentAt 
FROM emails 
WHERE status = 'sent';

-- View received replies
SELECT id, recipientEmail, subject, status, parentEmailId, repliedAt 
FROM emails 
WHERE status = 'replied' AND parentEmailId IS NOT NULL;

-- View email thread (original + replies)
SELECT 
  e1.subject as original_subject,
  e1.recipientEmail as sent_to,
  e1.sentAt as sent_at,
  e2.recipientEmail as replied_by,
  e2.repliedAt as replied_at,
  e2.body as reply_body
FROM emails e1
LEFT JOIN emails e2 ON e2.parentEmailId = e1.id
WHERE e1.gmailThreadId = 'your-thread-id';
```

## 🎨 Features

✅ Automatic email storage on send
✅ Automatic workflow creation
✅ Thread-based filtering (only tracked conversations)
✅ Reply detection and storage
✅ Parent-child email linking
✅ Status updates (sent → replied)
✅ Timestamp tracking (sentAt, repliedAt)
✅ Sender name extraction
✅ Full email body preservation
✅ Metadata storage for threading info

## 🚀 Benefits

1. **Complete Email History**: Every email and reply is stored
2. **Relationship Tracking**: Replies linked to original emails
3. **Status Management**: Know which emails got responses
4. **Efficient Processing**: Only processes relevant threads
5. **Vendor/Attendee Integration**: Automatic association with existing records
6. **Task Integration**: Email conversations linked to tasks/events
7. **Audit Trail**: Complete communication history in database

## 📌 Next Steps

- Add email templates for common scenarios
- Implement automatic response suggestions
- Add sentiment analysis on replies
- Create email analytics dashboard
- Set up notifications for important replies
- Implement email priority scoring

## 🔍 Troubleshooting

### Emails not being saved
- Check that workflowId is being created (logs should show auto-creation)
- Verify database connection
- Check Prisma schema matches your database

### Replies not being detected
- Ensure webhooks are set up correctly
- Check that history ID is being stored
- Verify Gmail OAuth scopes include `gmail.readonly`
- Check logs for thread ID filtering

### Thread not found errors
- Ensure you're replying to an email that was sent through the system
- Check that thread ID is being stored correctly
- Verify database query is case-sensitive if needed
