# Email Engine Setup Guide

This guide will help you set up and start using the Email Engine in your EMS backend.

## Prerequisites

1. **PostgreSQL Database** - Running and connected
2. **Node.js** - v18 or higher
3. **OpenAI API Key** - Get one from https://platform.openai.com/api-keys

## Setup Steps

### 1. Environment Configuration

Add your OpenAI API key to the `.env` file in the backend directory:

```bash
# Add this line to app/backend/.env
OPENAI_API_KEY=sk-your-openai-api-key-here
```

### 2. Database Migration

The email engine tables have already been created if you ran the setup. If not:

```bash
cd app/backend
npx prisma migrate dev --name add_email_engine
npx prisma generate
```

### 3. Verify Installation

Start the backend server:

```bash
npm run start:dev
```

Visit the Swagger documentation:
```
http://localhost:3001/api
```

You should see a new section called `email-engine` with all the endpoints.

## Quick Start Guide

### Step 1: Prepare Your Data

Before using the email engine, you need:
- At least one Event created
- At least one Vendor (for venue scouting) or Attendee (for invitations)
- Optionally, a Task linked to the event

### Step 2: Create a Workflow

**For Venue Scouting:**
```bash
curl -X POST http://localhost:3001/email-engine/workflows \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Downtown Venue Search",
    "type": "venue-scouting",
    "eventId": "your-event-id",
    "taskId": "your-task-id"
  }'
```

**For Attendee Invitations:**
```bash
curl -X POST http://localhost:3001/email-engine/workflows \
  -H "Content-Type: application/json" \
  -d '{
    "name": "VIP Attendee Invitations",
    "type": "invite-attendees",
    "eventId": "your-event-id"
  }'
```

Save the returned `workflow.id` for the next steps.

### Step 3: Generate Your First Email

```bash
curl -X POST http://localhost:3001/email-engine/emails/generate \
  -H "Content-Type: application/json" \
  -d '{
    "workflowId": "your-workflow-id",
    "recipientType": "vendor",
    "recipientId": "your-vendor-id",
    "stage": "initial-inquiry",
    "context": {
      "urgency": "high",
      "flexibleDates": true,
      "specialRequirements": ["AV equipment", "catering space"]
    }
  }'
```

The AI will generate an email with:
- Professional subject line
- Contextual body content
- Appropriate tone
- Optional suggestions for improvement

### Step 4: Review and Edit (Optional)

The generated email is saved as a `draft`. You can:

**View the email:**
```bash
curl http://localhost:3001/email-engine/emails/{email-id}
```

**Edit the content if needed:**
```bash
curl -X PATCH http://localhost:3001/email-engine/emails/{email-id}/content \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "Updated subject line",
    "body": "Updated email body..."
  }'
```

**Regenerate if not satisfied:**
```bash
curl -X POST http://localhost:3001/email-engine/emails/{email-id}/regenerate \
  -H "Content-Type: application/json" \
  -d '{
    "context": {
      "tone": "more formal",
      "emphasize": "budget constraints"
    }
  }'
```

### Step 5: Send the Email

When you're happy with the email, mark it as sent:

```bash
curl -X POST http://localhost:3001/email-engine/emails/send \
  -H "Content-Type: application/json" \
  -d '{
    "emailId": "your-email-id"
  }'
```

This updates the status to `sent` and records the timestamp.

### Step 6: Record Replies

When you receive a response from the vendor/attendee:

```bash
curl -X POST http://localhost:3001/email-engine/emails/reply \
  -H "Content-Type: application/json" \
  -d '{
    "emailId": "your-email-id",
    "reply": "Thank you for your inquiry. We have availability on your requested dates. Our venue can accommodate up to 500 guests..."
  }'
```

### Step 7: Generate Follow-up Emails

Based on the reply, generate a follow-up:

```bash
curl -X POST http://localhost:3001/email-engine/emails/generate \
  -H "Content-Type: application/json" \
  -d '{
    "workflowId": "your-workflow-id",
    "recipientType": "vendor",
    "recipientId": "your-vendor-id",
    "stage": "negotiation",
    "parentEmailId": "previous-email-id",
    "context": {
      "counterOffer": "$5000",
      "requestedAddons": ["extended hours", "additional parking"]
    }
  }'
```

The AI will consider:
- Previous email content
- Their reply
- New context you provide
- Stage of negotiation

### Step 8: Complete the Workflow

When you've selected a venue or completed the invitations:

```bash
curl -X PATCH http://localhost:3001/email-engine/workflows/{workflow-id}/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "completed"
  }'
```

## Using Swagger UI (Recommended for Testing)

1. Start the backend: `npm run start:dev`
2. Open browser: `http://localhost:3001/api`
3. Find the `email-engine` section
4. Click on any endpoint to try it
5. Click "Try it out"
6. Fill in the parameters
7. Click "Execute"

This is much easier than using curl commands!

## Common Workflows

### Workflow 1: Complete Venue Scouting Process

```typescript
// 1. Create workflow
POST /email-engine/workflows
{
  "name": "Tech Conference Venue Search",
  "type": "venue-scouting",
  "eventId": "event-123",
  "taskId": "task-456"
}

// 2. Generate initial inquiries to 5 venues
For each vendor:
  POST /email-engine/emails/generate
  {
    "workflowId": "workflow-123",
    "recipientType": "vendor",
    "recipientId": "vendor-X",
    "stage": "initial-inquiry"
  }

// 3. Send all emails
For each email:
  POST /email-engine/emails/send
  { "emailId": "email-X" }

// 4. Wait for replies, record them
For each reply received:
  POST /email-engine/emails/reply
  {
    "emailId": "email-X",
    "reply": "Their response..."
  }

// 5. Generate negotiation emails for promising venues
POST /email-engine/emails/generate
{
  "workflowId": "workflow-123",
  "recipientType": "vendor",
  "recipientId": "vendor-X",
  "stage": "negotiation",
  "parentEmailId": "initial-email-X",
  "context": {
    "counterOffer": "$5000",
    "negotiationPoints": ["flexible dates", "package deal"]
  }
}

// 6. Select final venue and send confirmation
POST /email-engine/emails/generate
{
  "workflowId": "workflow-123",
  "recipientType": "vendor",
  "recipientId": "selected-vendor",
  "stage": "final-confirmation",
  "parentEmailId": "negotiation-email-X"
}

// 7. Complete workflow
PATCH /email-engine/workflows/workflow-123/status
{ "status": "completed" }
```

### Workflow 2: Attendee Invitation Campaign

```typescript
// 1. Create workflow
POST /email-engine/workflows
{
  "name": "Annual Gala 2025 Invitations",
  "type": "invite-attendees",
  "eventId": "event-789"
}

// 2. Generate personalized invites
For each VIP attendee:
  POST /email-engine/emails/generate
  {
    "workflowId": "workflow-789",
    "recipientType": "attendee",
    "recipientId": "attendee-X",
    "stage": "initial-inquiry",
    "context": {
      "vipStatus": true,
      "personalMessage": "We'd love for you to be our keynote speaker"
    }
  }

// 3. Send invitations
For each email:
  POST /email-engine/emails/send

// 4. After 1 week, send follow-ups to non-responders
For each non-responded email:
  POST /email-engine/emails/generate
  {
    "stage": "follow-up",
    "parentEmailId": "original-invite-X"
  }

// 5. Record confirmations
For each RSVP:
  POST /email-engine/emails/reply
  {
    "emailId": "email-X",
    "reply": "I'd be delighted to attend..."
  }

// 6. Send final confirmations with details
For each confirmed attendee:
  POST /email-engine/emails/generate
  {
    "stage": "final-confirmation",
    "parentEmailId": "rsvp-email-X"
  }
```

## Testing the Email Engine

Run the provided test script:

```bash
cd app/backend
./test-email-engine.sh
```

This will:
1. Create a test workflow
2. Show you example commands for the full workflow
3. Display all available endpoints

## Troubleshooting

### Issue: "Cannot find module 'openai'"
**Solution:** 
```bash
npm install openai
```

### Issue: "Property 'emailWorkflow' does not exist on type 'PrismaService'"
**Solution:**
```bash
npx prisma generate
```

### Issue: "OpenAI API key not found"
**Solution:** 
Add to `.env`:
```
OPENAI_API_KEY=sk-your-key-here
```

### Issue: "Workflow/Recipient not found"
**Solution:** 
- Ensure you have created events, tasks, vendors, or attendees first
- Use valid UUIDs from your existing data
- Check the database to verify records exist

### Issue: Email generation fails
**Solution:**
- Check OpenAI API key is valid
- Verify you have API credits
- Check the logs for detailed error messages
- Ensure all required context is provided

## Next Steps

1. **Create Sample Data**: Use the existing scripts or Swagger UI to create events, vendors, and attendees
2. **Test Basic Flow**: Create a workflow → Generate email → Review → Send
3. **Test Reply Flow**: Record a reply → Generate follow-up
4. **Explore Context**: Try different context parameters to see how they affect email generation
5. **Build Frontend Integration**: Create UI components to use these endpoints

## API Documentation

Full API documentation is available at:
```
http://localhost:3001/api
```

Look for the `email-engine` tag to see all available endpoints with:
- Request schemas
- Response examples
- Try-it-out functionality

## Tips for Best Results

1. **Rich Context**: Provide as much context as possible in the `context` field
2. **Thread Emails**: Always use `parentEmailId` for follow-ups
3. **Record Replies**: Always record vendor/attendee responses for better AI context
4. **Review Before Sending**: AI-generated content should always be reviewed
5. **Iterative Refinement**: Use regenerate if the first attempt isn't perfect

## Support

If you encounter issues:
1. Check the backend console logs
2. Verify database migrations are applied
3. Ensure OpenAI API key is valid
4. Review the README.md in `src/email-engine/` for detailed documentation

Happy emailing! 📧✨
