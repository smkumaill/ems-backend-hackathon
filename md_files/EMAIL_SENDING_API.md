# Email Sending API Documentation

## Overview

The Email Sending API provides endpoints to send personalized emails to vendors. It uses AI to customize email templates with vendor-specific information, making each email unique and relevant to the recipient.

## Features

- ✅ **AI-Powered Personalization**: Uses OpenAI GPT-4 to intelligently personalize emails
- ✅ **Single Vendor Emails**: Send personalized email to one vendor at a time
- ✅ **Bulk Email Support**: Send personalized emails to multiple vendors in one request
- ✅ **Template System**: Supports custom templates with placeholders
- ✅ **Database Tracking**: All emails are saved with full metadata for tracking
- ✅ **Comprehensive Logging**: Detailed logs for debugging and monitoring

## Endpoints

### 1. Send Personalized Email (Single Vendor)

**Endpoint:** `POST /email-engine/emails/send-personalized`

Personalizes and sends an email to a single vendor.

#### Request Body

```json
{
  "taskId": "uuid-of-task",
  "vendorId": "uuid-of-vendor",
  "template": {
    "subject": "Venue Inquiry for {{EVENT_NAME}}",
    "body": "Dear {{RECIPIENT_NAME}},\n\nWe are organizing {{EVENT_NAME}} on {{EVENT_DATE}} in {{CITY}}...",
    "signature": "Best regards,\nYour Name"
  },
  "additionalContext": {
    "urgency": "high",
    "specialRequirements": "AV equipment needed"
  }
}
```

#### Response

```json
{
  "success": true,
  "email": {
    "id": "email-uuid",
    "workflowId": "task-xxx-workflow",
    "eventId": "event-uuid",
    "taskId": "task-uuid",
    "recipientType": "vendor",
    "recipientId": "vendor-uuid",
    "recipientEmail": "vendor@example.com",
    "recipientName": "Acme Venues",
    "vendorId": "vendor-uuid",
    "subject": "Venue Inquiry for Tech Conference 2024",
    "body": "Dear Acme Venues,\n\nWe are organizing Tech Conference 2024 on March 15, 2024 in San Francisco...",
    "stage": "initial-inquiry",
    "status": "draft",
    "metadata": {
      "personalizedAt": "2024-01-15T10:30:00.000Z",
      "originalTemplate": { ... },
      "personalizationContext": { ... }
    },
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z",
    "vendor": { ... },
    "task": { ... },
    "event": { ... }
  },
  "message": "Email personalized and saved successfully",
  "note": "Email sending integration pending - email saved as draft"
}
```

### 2. Send Bulk Emails (Multiple Vendors)

**Endpoint:** `POST /email-engine/emails/send-bulk`

Personalizes and sends emails to multiple vendors in one request.

#### Request Body

```json
{
  "taskId": "uuid-of-task",
  "vendorIds": [
    "vendor-uuid-1",
    "vendor-uuid-2",
    "vendor-uuid-3"
  ],
  "template": {
    "subject": "Venue Inquiry for {{EVENT_NAME}}",
    "body": "Dear {{RECIPIENT_NAME}},\n\nWe are organizing {{EVENT_NAME}} on {{EVENT_DATE}} in {{CITY}}...",
    "signature": "Best regards,\nYour Name"
  },
  "additionalContext": {
    "urgency": "high",
    "deadline": "2024-02-01"
  }
}
```

#### Response

```json
{
  "success": true,
  "total": 3,
  "succeeded": 2,
  "failed": 1,
  "results": [
    {
      "vendorId": "vendor-uuid-1",
      "success": true,
      "emailId": "email-uuid-1",
      "recipientEmail": "vendor1@example.com"
    },
    {
      "vendorId": "vendor-uuid-2",
      "success": true,
      "emailId": "email-uuid-2",
      "recipientEmail": "vendor2@example.com"
    }
  ],
  "errors": [
    {
      "vendorId": "vendor-uuid-3",
      "success": false,
      "error": "Vendor with ID vendor-uuid-3 not found"
    }
  ],
  "message": "Bulk email operation completed: 2 successful, 1 failed"
}
```

## Template Placeholders

The email template supports the following placeholders that will be automatically replaced:

### Event Information
- `{{EVENT_NAME}}` - Name of the event
- `{{EVENT_DATE}}` - Date of the event (formatted)
- `{{START_TIME}}` - Event start time
- `{{END_TIME}}` - Event end time
- `{{CITY}}` - Event city
- `{{VENUE_NAME}}` - Event venue name
- `{{EXPECTED_ATTENDEES}}` - Number of expected attendees

### Vendor Information
- `{{RECIPIENT_NAME}}` - Vendor/company name
- `{{RECIPIENT_COMPANY}}` - Vendor company name

### Task Information
- `{{BUDGET}}` - Task budget

### Sender Information (if provided in additionalContext)
- `{{SENDER_NAME}}` - Your name
- `{{SENDER_COMPANY}}` - Your company
- `{{SENDER_EMAIL}}` - Your email
- `{{SENDER_PHONE}}` - Your phone

## Usage Examples

### Example 1: Send to Single Vendor

```bash
curl -X POST http://localhost:3000/email-engine/emails/send-personalized \
  -H "Content-Type: application/json" \
  -d '{
    "taskId": "task-123",
    "vendorId": "vendor-456",
    "template": {
      "subject": "Venue Inquiry for {{EVENT_NAME}}",
      "body": "Dear {{RECIPIENT_NAME}},\n\nWe are planning {{EVENT_NAME}} on {{EVENT_DATE}} for approximately {{EXPECTED_ATTENDEES}} attendees.\n\nWould you be available?",
      "signature": "Best regards,\nEvent Team"
    }
  }'
```

### Example 2: Send to Multiple Vendors

```bash
curl -X POST http://localhost:3000/email-engine/emails/send-bulk \
  -H "Content-Type: application/json" \
  -d '{
    "taskId": "task-123",
    "vendorIds": ["vendor-1", "vendor-2", "vendor-3"],
    "template": {
      "subject": "Catering Inquiry for {{EVENT_NAME}}",
      "body": "Dear {{RECIPIENT_NAME}},\n\nWe need catering for {{EXPECTED_ATTENDEES}} people on {{EVENT_DATE}}.\n\nOur budget is {{BUDGET}}.",
      "signature": "Thank you,\nEvent Organizer"
    },
    "additionalContext": {
      "dietaryRestrictions": "Vegetarian options required"
    }
  }'
```

### Example 3: Using Task's Email Template

If you've stored an email template in the task (via `Task.emailTemplate` field), you can fetch it first and then use it:

```typescript
// Frontend code example
async function sendEmailsToVendors(taskId: string, vendorIds: string[]) {
  // 1. Fetch the task to get the template
  const task = await fetch(`/tasks/${taskId}`).then(r => r.json());
  
  // 2. Parse the stored template
  const template = JSON.parse(task.emailTemplate);
  
  // 3. Send bulk emails
  const result = await fetch('/email-engine/emails/send-bulk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      taskId,
      vendorIds,
      template,
      additionalContext: {
        senderName: "John Doe",
        senderEmail: "john@company.com"
      }
    })
  });
  
  return result.json();
}
```

## How It Works

### Personalization Process

1. **Fetch Data**: System fetches task, event, and vendor information from database
2. **Build Context**: Creates a rich context object with all relevant information
3. **AI Personalization**: Sends template + context to OpenAI GPT-4 for intelligent personalization
4. **Fallback**: If AI fails, uses simple placeholder replacement
5. **Save to Database**: Stores the personalized email with full metadata
6. **Return Result**: Returns the saved email object

### AI Personalization

The AI doesn't just replace placeholders - it:
- ✅ Makes the email sound natural and conversational
- ✅ Adjusts tone based on context (formal for corporate, friendly for small vendors)
- ✅ Includes relevant details intelligently
- ✅ Maintains professional structure
- ✅ Removes unnecessary placeholders gracefully

### Database Schema

Each email is stored with:

```typescript
{
  id: string;              // UUID
  workflowId: string;      // Links to email workflow
  eventId: string;         // Links to event
  taskId: string;          // Links to task
  recipientType: "vendor"; // Type of recipient
  recipientId: string;     // Vendor ID
  recipientEmail: string;  // Vendor email
  recipientName: string;   // Vendor name
  vendorId: string;        // Direct vendor reference
  subject: string;         // Personalized subject
  body: string;            // Personalized body
  stage: string;           // "initial-inquiry" | "follow-up" | etc.
  status: string;          // "draft" | "sent" | "replied" | "failed"
  sentAt: DateTime;        // When email was sent (null for draft)
  repliedAt: DateTime;     // When reply was received
  reply: string;           // Reply content
  metadata: JSON;          // Original template, context, etc.
  createdAt: DateTime;     // Creation timestamp
  updatedAt: DateTime;     // Last update timestamp
}
```

## Error Handling

### Common Errors

**404 Not Found - Task**
```json
{
  "statusCode": 404,
  "message": "Task with ID xxx not found",
  "error": "Not Found"
}
```

**404 Not Found - Vendor**
```json
{
  "statusCode": 404,
  "message": "Vendor with ID xxx not found",
  "error": "Not Found"
}
```

**Validation Error**
```json
{
  "statusCode": 400,
  "message": ["taskId must be a UUID", "template.subject should not be empty"],
  "error": "Bad Request"
}
```

### Bulk Email Error Handling

In bulk operations, individual failures don't stop the entire process:
- ✅ Successful emails are created
- ❌ Failed emails are logged in the `errors` array
- ℹ️ Summary shows total, succeeded, and failed counts

## Integration with Frontend

### Recommended Flow for Task Creation

```typescript
// 1. User creates task with email template
const task = await createTask({
  name: "Find venue",
  type: "venue-scouting",
  emailTemplate: JSON.stringify({
    subject: "Venue Inquiry for {{EVENT_NAME}}",
    body: "Dear {{RECIPIENT_NAME}},\n\n...",
    signature: "Best regards,\nEvent Team"
  }),
  // ... other fields
});

// 2. User selects vendors
const selectedVendors = ["vendor-1", "vendor-2", "vendor-3"];

// 3. Trigger bulk email sending
const emailResult = await fetch('/email-engine/emails/send-bulk', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    taskId: task.id,
    vendorIds: selectedVendors,
    template: JSON.parse(task.emailTemplate)
  })
});

// 4. Show results to user
console.log(`Successfully sent ${emailResult.succeeded} emails`);
console.log(`Failed to send ${emailResult.failed} emails`);
```

## Logging

All operations are logged with detailed information:

```
=== SEND PERSONALIZED EMAIL ENDPOINT CALLED ===
Request body: {...}
===============================================

=== SENDING PERSONALIZED EMAIL ===
Task ID: task-123
Vendor ID: vendor-456
===================================

Personalization context: {...}
Personalized email generated:
Subject: Personalized Subject Line
Body length: 523 characters

Email saved to database with ID: email-789
📧 Email ready to send (email service integration pending)
```

## Next Steps: Email Sending Integration

Currently, emails are saved as "draft" status. To actually send them:

1. **Choose Email Provider**: 
   - Nodemailer (SMTP)
   - SendGrid
   - Amazon SES
   - Mailgun

2. **Install Dependencies**:
   ```bash
   npm install nodemailer @types/nodemailer
   ```

3. **Configure Environment**:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASSWORD=your-app-password
   ```

4. **Implement Email Service**:
   - Create `src/email/email.service.ts`
   - Add SMTP configuration
   - Implement `sendEmail()` method
   - Update `sendPersonalizedEmail()` to call email service

5. **Update Status**:
   - Mark as "sent" after successful sending
   - Mark as "failed" on errors
   - Record `sentAt` timestamp

## API Testing

Use the included test scripts:

```bash
# Test single email
curl -X POST http://localhost:3000/email-engine/emails/send-personalized \
  -H "Content-Type: application/json" \
  -d @test-data/single-email.json

# Test bulk emails
curl -X POST http://localhost:3000/email-engine/emails/send-bulk \
  -H "Content-Type: application/json" \
  -d @test-data/bulk-emails.json
```

## Support

For issues or questions:
1. Check server logs for detailed error messages
2. Verify task and vendor IDs exist in database
3. Ensure OpenAI API key is configured
4. Review template format and placeholders

---

**Version**: 1.0.0  
**Last Updated**: January 2024
