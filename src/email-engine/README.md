# Email Engine

A sophisticated AI-powered email generation and workflow management system for event management communications.

## Overview

The Email Engine uses Large Language Models (LLMs) to generate contextually appropriate emails for various stages of event management workflows. It supports multiple communication workflows and tracks the entire email lifecycle from generation to replies.

## Features

### 🤖 AI-Powered Email Generation
- **Structured Output**: Uses OpenAI's structured output API to generate consistent email formats
- **Context-Aware**: Incorporates event, task, venue, and recipient details
- **Multi-Stage Support**: Different email tones and content for each stage of communication
- **Smart Threading**: Maintains conversation context across multiple emails

### 📧 Workflow Types

#### 1. Venue Scouting
Helps manage communication with venues throughout the booking process:
- **Initial Inquiry**: Professional inquiries with event details and requirements
- **Follow-Up**: Polite reminders when responses are pending
- **Negotiation**: Strategic communication for pricing and service discussions
- **Final Confirmation**: Clear confirmation emails with all agreed-upon details

#### 2. Attendee Invitations
Manages invitations and communication with attendees:
- **Initial Inquiry**: Warm, professional invitations with event highlights
- **Follow-Up**: Friendly reminders to RSVP
- **Negotiation**: Addresses concerns and provides additional information
- **Final Confirmation**: Confirmation emails with all event details

### 📊 Email Tracking & Management
- Draft, sent, replied, and failed status tracking
- Email threading for conversation history
- Reply recording and management
- Metadata storage for generation context
- Recipient-based email organization

## Architecture

### Database Models

#### EmailWorkflow
Represents a communication workflow for a specific purpose:
```typescript
{
  id: string;
  name: string;
  type: 'venue-scouting' | 'invite-attendees';
  status: 'active' | 'paused' | 'completed';
  eventId?: string;
  taskId?: string;
  emails: Email[];
}
```

#### Email
Individual email messages within a workflow:
```typescript
{
  id: string;
  workflowId: string;
  recipientType: 'vendor' | 'attendee';
  recipientId: string;
  recipientEmail: string;
  recipientName: string;
  subject: string;
  body: string;
  stage: 'initial-inquiry' | 'follow-up' | 'negotiation' | 'final-confirmation';
  status: 'draft' | 'sent' | 'replied' | 'failed';
  sentAt?: DateTime;
  repliedAt?: DateTime;
  reply?: string;
  metadata?: JSON;
  parentEmailId?: string;
  replies: Email[];
}
```

#### EmailTemplate
Template definitions for different email types (future enhancement):
```typescript
{
  id: string;
  name: string;
  type: string;
  stage: string;
  prompt: string;
  description?: string;
  isActive: boolean;
}
```

## API Endpoints

### Workflow Management

#### Create Workflow
```http
POST /email-engine/workflows
Content-Type: application/json

{
  "name": "Downtown Venue Search",
  "type": "venue-scouting",
  "eventId": "uuid",
  "taskId": "uuid"
}
```

#### Get All Workflows
```http
GET /email-engine/workflows
```

#### Get Workflow by ID
```http
GET /email-engine/workflows/:id
```

#### Update Workflow Status
```http
PATCH /email-engine/workflows/:id/status
Content-Type: application/json

{
  "status": "completed"
}
```

#### Get Workflows by Event
```http
GET /email-engine/workflows/event/:eventId
```

#### Get Workflows by Task
```http
GET /email-engine/workflows/task/:taskId
```

### Email Generation & Management

#### Generate Email
```http
POST /email-engine/emails/generate
Content-Type: application/json

{
  "workflowId": "uuid",
  "recipientType": "vendor",
  "recipientId": "uuid",
  "stage": "initial-inquiry",
  "context": {
    "urgency": "high",
    "flexibleDates": true
  },
  "parentEmailId": "uuid" // optional, for threading
}
```

#### Get All Emails
```http
GET /email-engine/emails?workflowId=uuid
```

#### Get Email by ID
```http
GET /email-engine/emails/:id
```

#### Update Email Content
```http
PATCH /email-engine/emails/:id/content
Content-Type: application/json

{
  "subject": "Updated subject",
  "body": "Updated body content"
}
```

#### Mark Email as Sent
```http
POST /email-engine/emails/send
Content-Type: application/json

{
  "emailId": "uuid"
}
```

#### Record Reply
```http
POST /email-engine/emails/reply
Content-Type: application/json

{
  "emailId": "uuid",
  "reply": "Thank you for your inquiry. We have availability..."
}
```

#### Regenerate Email
```http
POST /email-engine/emails/:id/regenerate
Content-Type: application/json

{
  "context": {
    "additionalInfo": "Emphasize budget constraints"
  }
}
```

#### Get Emails by Recipient
```http
GET /email-engine/emails/recipient/:recipientType/:recipientId
```

## Usage Examples

### Example 1: Venue Scouting Workflow

```typescript
// 1. Create a workflow for venue scouting
const workflow = await createWorkflow({
  name: "Tech Conference Venue Search",
  type: "venue-scouting",
  eventId: "event-uuid",
  taskId: "task-uuid"
});

// 2. Generate initial inquiry emails to multiple venues
for (const vendor of vendors) {
  const email = await generateEmail({
    workflowId: workflow.id,
    recipientType: "vendor",
    recipientId: vendor.id,
    stage: "initial-inquiry",
    context: {
      flexibleDates: true,
      priority: "budget-conscious"
    }
  });
  
  // Review and send
  await sendEmail({ emailId: email.id });
}

// 3. Record replies as they come in
await recordReply({
  emailId: "email-uuid",
  reply: "We have availability on your dates. Our pricing is..."
});

// 4. Generate follow-up or negotiation emails
const followUp = await generateEmail({
  workflowId: workflow.id,
  recipientType: "vendor",
  recipientId: vendor.id,
  stage: "negotiation",
  parentEmailId: "previous-email-uuid",
  context: {
    counterOffer: "$5000",
    requestedAddons: ["AV equipment", "catering space"]
  }
});
```

### Example 2: Attendee Invitation Workflow

```typescript
// 1. Create workflow for invitations
const workflow = await createWorkflow({
  name: "Annual Gala Invitations",
  type: "invite-attendees",
  eventId: "event-uuid"
});

// 2. Generate personalized invitations
for (const attendee of vipAttendees) {
  const email = await generateEmail({
    workflowId: workflow.id,
    recipientType: "attendee",
    recipientId: attendee.id,
    stage: "initial-inquiry",
    context: {
      vipStatus: true,
      personalNote: "We'd love to have you speak at the event"
    }
  });
  
  await sendEmail({ emailId: email.id });
}

// 3. Send follow-ups to non-responders
const pendingEmails = await getEmails({ 
  workflowId: workflow.id, 
  status: "sent" 
});

for (const email of pendingEmails) {
  if (daysSince(email.sentAt) > 7) {
    await generateEmail({
      workflowId: workflow.id,
      recipientType: "attendee",
      recipientId: email.recipientId,
      stage: "follow-up",
      parentEmailId: email.id
    });
  }
}
```

## Configuration

### Environment Variables

Add to your `.env` file:

```env
OPENAI_API_KEY=sk-your-openai-api-key-here
```

### OpenAI Model

The engine currently uses `gpt-4o-mini` for cost-effective and fast email generation. You can modify the model in `email-generation.service.ts`:

```typescript
model: 'gpt-4o-mini', // or 'gpt-4', 'gpt-4-turbo', etc.
```

## Email Generation Process

### 1. Context Gathering
The system collects:
- Event details (name, date, location, attendee count)
- Task details (type, budget, preferences)
- Recipient information (name, company, category)
- Previous email history in the thread
- Custom context provided by the user

### 2. Prompt Construction
Based on workflow type and stage, a specialized system prompt is selected:
- **Venue Scouting Initial**: Professional inquiries with specific requirements
- **Venue Scouting Negotiation**: Strategic communication within budget
- **Attendee Invite Initial**: Warm, engaging invitations
- **Follow-ups**: Polite reminders respecting recipients' time

### 3. Structured Generation
OpenAI's structured output ensures consistent format:
```json
{
  "subject": "Event Inquiry - Downtown Tech Conference",
  "body": "Dear [Venue Manager]...",
  "tone": "professional",
  "suggestions": [
    "Consider mentioning flexible dates",
    "Highlight previous successful events"
  ]
}
```

### 4. Storage & Tracking
- Email saved as draft with all metadata
- Linked to workflow and thread
- Ready for review and editing before sending

## Best Practices

### 1. Review Before Sending
Always review AI-generated emails before sending to ensure:
- Accuracy of details
- Appropriate tone
- No sensitive information leakage

### 2. Provide Rich Context
The more context you provide, the better the email:
```typescript
context: {
  urgency: "high",
  flexibleDates: true,
  budget: "$5000-7000",
  specialRequirements: ["wheelchair accessible", "AV equipment"],
  previousVenue: "Similar event at Convention Center"
}
```

### 3. Use Email Threading
Always provide `parentEmailId` for follow-ups to maintain context:
```typescript
{
  parentEmailId: "uuid-of-previous-email",
  stage: "follow-up"
}
```

### 4. Track Workflow Progress
Update workflow status as you progress:
- `active`: Actively sending and managing emails
- `paused`: Temporarily paused (waiting for decisions)
- `completed`: Venue selected or all invitations sent

### 5. Record All Replies
Always record vendor/attendee replies to build conversation history:
```typescript
await recordReply({
  emailId: "uuid",
  reply: "Full text of their email response"
});
```

## Future Enhancements

### Planned Features
- [ ] Email template management UI
- [ ] A/B testing for email effectiveness
- [ ] Sentiment analysis of replies
- [ ] Automatic follow-up scheduling
- [ ] Email preview with variable interpolation
- [ ] Multi-language support
- [ ] Email analytics dashboard
- [ ] Integration with actual email sending services (SendGrid, AWS SES)
- [ ] Smart reply suggestions based on received emails
- [ ] Bulk email generation and management

### Integration Opportunities
- Email sending services (SendGrid, Mailgun, AWS SES)
- Calendar integration for event reminders
- CRM systems for contact management
- Analytics platforms for tracking engagement

## Testing

### Manual Testing with Swagger
1. Start the backend: `npm run start:dev`
2. Open Swagger UI: `http://localhost:3001/api`
3. Navigate to "email-engine" tag
4. Test endpoints in order:
   - Create workflow
   - Generate email
   - Review generated content
   - Update if needed
   - Mark as sent
   - Record replies

### Example Test Sequence
```bash
# 1. Create workflow
curl -X POST http://localhost:3001/email-engine/workflows \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Venue Search",
    "type": "venue-scouting",
    "eventId": "existing-event-id"
  }'

# 2. Generate email
curl -X POST http://localhost:3001/email-engine/emails/generate \
  -H "Content-Type: application/json" \
  -d '{
    "workflowId": "workflow-id-from-step-1",
    "recipientType": "vendor",
    "recipientId": "existing-vendor-id",
    "stage": "initial-inquiry"
  }'

# 3. Get generated email
curl http://localhost:3001/email-engine/emails/{email-id}
```

## Troubleshooting

### OpenAI API Errors
- Verify `OPENAI_API_KEY` is set in `.env`
- Check OpenAI account has sufficient credits
- Review rate limits if experiencing throttling

### Email Generation Issues
- Ensure all required context is provided
- Check that event/task/vendor/attendee records exist
- Review logs for detailed error messages

### Database Errors
- Run migrations: `npx prisma migrate dev`
- Regenerate client: `npx prisma generate`
- Check PostgreSQL connection

## Support

For issues or questions:
1. Check logs in console
2. Review Swagger documentation at `/api`
3. Verify all prerequisites are installed
4. Check database migrations are applied

## License

Part of the Event Management System (EMS) project.
