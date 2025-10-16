# Task Creation with Automatic Email Sending

## Overview
When creating a task, the system can now automatically send emails to all associated contacts using the Gmail service. This eliminates the need for manual email sending after task creation.

## How It Works

### 1. Task Creation Flow
```
Frontend/API Request
    ↓
Create Task in Database
    ↓
Task Created Successfully
    ↓
Check if Email Sending is Enabled
    ↓
Fetch Contact Details
    ↓
Send Email to Each Contact via Gmail
    ↓
Return Task with Email Results
```

### 2. Requirements for Email Sending
For emails to be sent automatically, ALL of the following must be provided:
- ✅ `userId` - The authenticated Gmail user's ID
- ✅ `emailTemplate` - The email content (HTML supported)
- ✅ `contactIds` - Array of contact IDs to send to

If any of these are missing, the task will be created but emails will NOT be sent.

## API Usage

### Endpoint
```
POST /tasks
```

### Request Body
```json
{
  "name": "Venue Scouting",
  "type": "venue-scouting",
  "eventId": "event-uuid-here",
  "contactIds": [
    "contact-uuid-1",
    "contact-uuid-2",
    "contact-uuid-3"
  ],
  "emailTemplate": "<h2>Hello!</h2><p>We'd like to inquire about your services...</p>",
  "userId": "user-gmail-id",
  "budget": "50000",
  "decisionDate": "2025-02-01T00:00:00Z",
  "additionalDetails": "Looking for venues with 200+ capacity"
}
```

### Response with Email Results
```json
{
  "id": "task-uuid",
  "name": "Venue Scouting",
  "eventId": "event-uuid",
  "taskContacts": [
    {
      "contact": {
        "id": "contact-uuid-1",
        "name": "Grand Ballroom Venues",
        "email": "venue@example.com"
      }
    }
  ],
  "emailResults": {
    "total": 3,
    "succeeded": 3,
    "failed": 0,
    "details": [
      {
        "success": true,
        "contact": "Grand Ballroom Venues",
        "messageId": "gmail-message-id-1"
      },
      {
        "success": true,
        "contact": "The Marble Hall",
        "messageId": "gmail-message-id-2"
      },
      {
        "success": true,
        "contact": "Victorian Manor House",
        "messageId": "gmail-message-id-3"
      }
    ]
  }
}
```

## Email Details

### Email Structure
Each email sent includes:
- **To:** Contact's email address
- **Subject:** `{taskName} - {eventName}`
- **Body:** The provided email template (HTML)
- **Metadata:**
  - Task ID
  - Event ID
  - Contact ID
  - Recipient type: 'contact'
  - Stage: 'initial-inquiry'
  - Additional context

### Email Tracking
All sent emails are automatically saved to the database with:
- Gmail message ID and thread ID
- Timestamp of when sent
- Link to the task
- Link to the event
- Link to the contact
- Status: 'sent'

## Code Changes

### Files Modified
1. **src/tasks/tasks.module.ts**
   - Added `GmailModule` import

2. **src/tasks/tasks.service.ts**
   - Injected `GmailService`
   - Enhanced `create()` method to send emails
   - Added email sending logic with error handling
   - Added email results to response

3. **src/tasks/dto/create-task.dto.ts**
   - Added optional `userId` field

### Service Logic
```typescript
async create(createTaskDto: CreateTaskDto) {
  // 1. Create task in database
  const task = await this.prisma.task.create({...});
  
  // 2. Check if email sending is enabled
  if (userId && emailTemplate && contactIds?.length > 0) {
    // 3. Fetch contacts
    const contacts = await this.prisma.contact.findMany({...});
    
    // 4. Send email to each contact
    for (const contact of contacts) {
      await this.gmailService.sendEmail(userId, {
        to: contact.email,
        subject: `${task.name} - ${event.name}`,
        body: emailTemplate,
        taskId: task.id,
        eventId: task.eventId,
        contactId: contact.id,
        recipientType: 'contact',
        stage: 'initial-inquiry'
      });
    }
  }
  
  // 5. Return task with email results
  return task;
}
```

## Error Handling

### Graceful Degradation
If email sending fails for some contacts:
- Task creation still succeeds
- Failed emails are logged
- Response includes success/failure details

### Example with Partial Failure
```json
{
  "emailResults": {
    "total": 3,
    "succeeded": 2,
    "failed": 1,
    "details": [
      { "success": true, "contact": "Venue A", "messageId": "msg-1" },
      { "success": true, "contact": "Venue B", "messageId": "msg-2" },
      { "success": false, "contact": "Venue C", "error": "Invalid email address" }
    ]
  }
}
```

## Logging

### Console Output
```
=== CREATE TASK SERVICE CALLED ===
- name: Venue Scouting
- contactIds: [uuid1, uuid2, uuid3]
- userId: user-123
===================================
✅ Task created with ID: task-uuid
📧 Sending emails to 3 contact(s)...
📤 Sending email to Grand Ballroom Venues (venue@example.com)
✅ Email sent to Grand Ballroom Venues: msg-id-1
📤 Sending email to The Marble Hall (marble@example.com)
✅ Email sent to The Marble Hall: msg-id-2
📤 Sending email to Victorian Manor House (manor@example.com)
✅ Email sent to Victorian Manor House: msg-id-3
📊 Email sending complete: 3 succeeded, 0 failed
```

## Testing

### Using the Test Script
```bash
# Start the server
npm run start:dev

# In another terminal, run the test script
./test-task-with-emails.sh
```

### Manual Testing with cURL
```bash
# Get event ID
EVENT_ID=$(curl -s http://localhost:3000/events | jq -r '.[0].id')

# Get contact IDs
CONTACT_IDS=$(curl -s http://localhost:3000/contacts?take=3 | jq -r '[.[].id]')

# Create task with email sending
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"Test Task\",
    \"eventId\": \"$EVENT_ID\",
    \"contactIds\": $CONTACT_IDS,
    \"emailTemplate\": \"<p>Test email</p>\",
    \"userId\": \"your-gmail-user-id\"
  }"
```

## Gmail Authentication Required

⚠️ **Important:** To actually send emails, you need:
1. A user authenticated with Gmail OAuth
2. Valid Gmail API credentials
3. The user's ID from the authentication system

If userId is not provided or invalid:
- Task will be created
- Emails will NOT be sent
- Log will show: "No userId provided - skipping email sending"

## Benefits

✅ **Automated Workflow**
- No manual email sending needed
- Immediate contact notification
- All emails tracked in database

✅ **Bulk Operations**
- Send to multiple contacts at once
- Parallel email sending for speed
- Individual error handling per contact

✅ **Full Tracking**
- All emails saved with metadata
- Gmail thread IDs preserved
- Easy to find sent emails later

✅ **Flexible**
- Works with any email template
- HTML content supported
- Optional - task creation works without emails

## Future Enhancements

Potential improvements:
- [ ] Email template variables (replace placeholders)
- [ ] Scheduling (send emails at specific time)
- [ ] Email personalization per contact
- [ ] Retry failed emails
- [ ] Email preview before sending
- [ ] Draft mode (save emails without sending)

## Related Documentation
- [Gmail API Integration](./GMAIL_INTEGRATION_SETUP.md)
- [Email Engine Architecture](./md_files/EMAIL_ENGINE_ARCHITECTURE.md)
- [Contacts API](./CONTACTS_API.md)
