# Email Placeholder Replacement Fix

## Problem
When sending initial emails from task creation, template placeholders like `{{RECIPIENT_NAME}}`, `{{EVENT_NAME}}`, etc. were being sent as-is in the emails instead of being replaced with actual values. Recipients were seeing emails with visible placeholders.

### Example of the Problem:
```
Subject: Venue Inquiry for {{EVENT_NAME}}

Dear {{RECIPIENT_NAME}},

We are organizing {{EVENT_NAME}} on {{EVENT_DATE}} in {{CITY}}...
```

## Solution
Added automatic placeholder replacement in the task creation email sending flow. Now all placeholders are replaced with actual contact, event, and sender data before emails are sent.

## Changes Made

### File: `src/tasks/tasks.service.ts`

#### 1. New Method: `replacePlaceholders()`

```typescript
private replacePlaceholders(
  text: string,
  context: {
    recipientName?: string;
    recipientCompany?: string;
    recipientEmail?: string;
    eventName?: string;
    eventDate?: Date;
    startTime?: string;
    endTime?: string;
    city?: string;
    venue?: string;
    attendeeCount?: number;
    senderName?: string;
    senderCompany?: string;
    senderEmail?: string;
    senderPhone?: string;
    [key: string]: any;
  }
): string
```

**Purpose**: Replaces all template placeholders with actual values from the context.

**Supported Placeholders**:
- `{{RECIPIENT_NAME}}` - Contact name
- `{{RECIPIENT_COMPANY}}` - Contact/company name
- `{{RECIPIENT_EMAIL}}` - Contact email address
- `{{EVENT_NAME}}` - Event name
- `{{EVENT_DATE}}` - Event date (formatted as "Month Day, Year")
- `{{START_TIME}}` - Event start time
- `{{END_TIME}}` - Event end time
- `{{CITY}}` - Event city
- `{{VENUE}}` / `{{VENUE_NAME}}` - Event venue
- `{{EXPECTED_ATTENDEES}}` / `{{ATTENDEE_COUNT}}` - Attendee count
- `{{SENDER_NAME}}` - Sender's name
- `{{SENDER_COMPANY}}` - Sender's organization
- `{{SENDER_EMAIL}}` - Sender's email
- `{{SENDER_PHONE}}` - Sender's phone (reserved for future use)

**Features**:
- Case-insensitive matching
- Uses regex for global replacement
- Provides fallback values if data is missing
- Escapes special regex characters in placeholders

#### 2. Updated Email Sending Logic

**Location**: Lines ~298-334 in the `create()` method

**Before**:
```typescript
const result = await this.gmailService.sendEmail(effectiveUserId, {
  to: contact.email || '',
  subject: emailSubject,  // ❌ Contains {{PLACEHOLDERS}}
  body: emailBodyText,    // ❌ Contains {{PLACEHOLDERS}}
  html: emailBodyHtml,    // ❌ Contains {{PLACEHOLDERS}}
  // ...
});
```

**After**:
```typescript
// Fetch sender information
const senderUser = await this.prisma.user.findUnique({
  where: { id: effectiveUserId },
  include: { organization: true },
});

// Build personalization context for each contact
const placeholderContext = {
  recipientName: contact.name,
  recipientCompany: contact.name,
  recipientEmail: contact.email || undefined,
  eventName: task.event?.name,
  eventDate: task.event?.eventDate,
  startTime: task.event?.startTime || undefined,
  endTime: task.event?.endTime || undefined,
  city: task.event?.city || undefined,
  venue: task.event?.venue || undefined,
  attendeeCount: task.event?.attendeeCount || undefined,
  senderName: senderUser?.name || undefined,
  senderCompany: senderUser?.organization?.name || undefined,
  senderEmail: senderUser?.gmailEmail || senderUser?.email || undefined,
  senderPhone: undefined,
};

// Replace placeholders
const personalizedSubject = this.replacePlaceholders(emailSubject, placeholderContext);
const personalizedBodyText = this.replacePlaceholders(emailBodyText, placeholderContext);
const personalizedBodyHtml = this.convertTextToHtml(personalizedBodyText);

const result = await this.gmailService.sendEmail(effectiveUserId, {
  to: contact.email || '',
  subject: personalizedSubject,  // ✅ Personalized
  body: personalizedBodyText,    // ✅ Personalized
  html: personalizedBodyHtml,    // ✅ Personalized
  // ...
});
```

## How It Works

### Workflow

1. **Task Created**: User creates a task with email template containing placeholders
2. **Data Fetched**: System gathers data from:
   - Contact record (name, email)
   - Event record (name, date, location, etc.)
   - User record (sender name, company)
3. **Context Built**: Creates personalization context for each recipient
4. **Replacement**: Replaces all placeholders in subject and body
5. **Conversion**: Converts text to HTML with proper formatting
6. **Email Sent**: Sends personalized email to each recipient

### Example

**Input Template**:
```
Subject: Venue Inquiry for {{EVENT_NAME}}

Dear {{RECIPIENT_NAME}},

I hope this message finds you well. We are organizing {{EVENT_NAME}} 
on {{EVENT_DATE}} in {{CITY}} with approximately {{EXPECTED_ATTENDEES}} 
attendees.

Could you please provide:
1. Availability for {{EVENT_DATE}}
2. Capacity for {{EXPECTED_ATTENDEES}} people
3. Pricing information

Best regards,
{{SENDER_NAME}}
{{SENDER_COMPANY}}
```

**Data Context**:
```javascript
{
  recipientName: "Grand Hotel",
  eventName: "Tech Conference 2025",
  eventDate: new Date("2025-03-15"),
  city: "Dubai",
  attendeeCount: 200,
  senderName: "Alice Johnson",
  senderCompany: "EventCo"
}
```

**Output Email** (sent to Grand Hotel):
```
Subject: Venue Inquiry for Tech Conference 2025

Dear Grand Hotel,

I hope this message finds you well. We are organizing Tech Conference 2025 
on March 15, 2025 in Dubai with approximately 200 attendees.

Could you please provide:
1. Availability for March 15, 2025
2. Capacity for 200 people
3. Pricing information

Best regards,
Alice Johnson
EventCo
```

## Benefits

✅ **Personalized Emails**: Each recipient gets a customized email with their specific information

✅ **Professional Appearance**: No visible placeholders in sent emails

✅ **Automatic Data Injection**: System automatically pulls data from database

✅ **Multiple Recipients**: Each contact gets their own personalized version

✅ **Consistent Formatting**: Maintains HTML formatting with proper line breaks

✅ **Fallback Values**: Uses sensible defaults if data is missing

✅ **Case Insensitive**: Placeholders work regardless of case

## Testing

### Manual Test Steps

1. **Create Event**: Create an event with all details (name, date, city, venue, attendee count)

2. **Create Contacts**: Add some venue contacts with names and emails

3. **Create Task with Template**:
   ```
   Subject: Venue Inquiry for {{EVENT_NAME}}
   
   Dear {{RECIPIENT_NAME}},
   
   We're planning {{EVENT_NAME}} on {{EVENT_DATE}} in {{CITY}}...
   ```

4. **Assign Contacts**: Select multiple contacts to receive the email

5. **Check Emails**: Verify that each recipient received a personalized email with:
   - Their name instead of `{{RECIPIENT_NAME}}`
   - Event details instead of placeholders
   - Proper date formatting
   - Sender information

### Expected Results

✅ Each recipient receives unique email with their name
✅ All event details properly filled in
✅ Date formatted as "March 15, 2025" (not raw date)
✅ Sender information included
✅ No `{{PLACEHOLDER}}` syntax visible
✅ HTML formatting preserved (paragraphs, line breaks)

## Technical Details

### Placeholder Matching

- Uses regular expressions for global replacement
- Escapes special regex characters to prevent errors
- Case-insensitive matching (flag `gi`)
- Replaces all occurrences in subject, body, and HTML

### Date Formatting

```typescript
context.eventDate 
  ? new Date(context.eventDate).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    })
  : '[Date]'
```

Output: "March 15, 2025"

### Fallback Values

If data is missing, uses sensible fallbacks:
- `{{RECIPIENT_NAME}}` → `[Recipient]`
- `{{EVENT_NAME}}` → `[Event]`
- `{{CITY}}` → `[City]`
- etc.

### Type Safety

All null values converted to undefined to satisfy TypeScript strict types:
```typescript
recipientEmail: contact.email || undefined,
startTime: task.event?.startTime || undefined,
```

## Future Enhancements

### Potential Additions

1. **Custom Placeholders**: Allow users to define custom placeholders
2. **Conditional Content**: Show/hide sections based on data availability
3. **Date Format Options**: Let users choose date format (US, EU, ISO)
4. **Rich Text Support**: Handle bold, italic, links in placeholders
5. **Preview Feature**: Show personalized preview before sending
6. **Template Variables**: Store commonly used text snippets

### Database Schema

Consider adding `phone` field to `Organization` model:
```prisma
model Organization {
  // ...existing fields...
  phone    String?
}
```

Then update:
```typescript
senderPhone: senderUser?.organization?.phone || undefined,
```

## Related Files

- `src/tasks/tasks.service.ts` - Main implementation
- `src/gmail/gmail.service.ts` - Email sending
- `src/email-engine/email-engine.service.ts` - Alternative email personalization (AI-based)

## API Impact

### No Breaking Changes

✅ Same endpoint: `POST /tasks`
✅ Same request format
✅ Same response format
✅ Transparent to frontend
✅ Backward compatible

### Enhanced Behavior

- Emails now automatically personalized
- Better user experience for recipients
- More professional appearance

## Rollout

### Deployment Steps

1. ✅ Code changes merged
2. Restart backend server: `npm run start:dev`
3. Test with sample task creation
4. Monitor logs for personalization messages
5. Verify emails in Gmail

### Monitoring

Look for these log messages:
```
📝 Personalized email for [Contact Name]
✅ Email sent to [Contact Name]: [Message ID]
```

### Rollback Plan

If issues occur, revert to previous version where emails are sent without personalization. Placeholders will be visible but emails will still be delivered.

## Conclusion

This fix ensures that all emails sent from task creation are properly personalized with recipient and event information. The implementation is transparent, backward-compatible, and provides a much better experience for both senders and recipients.
