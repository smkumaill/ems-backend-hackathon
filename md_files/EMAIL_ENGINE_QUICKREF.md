# Email Engine Quick Reference

## API Endpoints Summary

### Workflows

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/email-engine/workflows` | Create new workflow |
| GET | `/email-engine/workflows` | List all workflows |
| GET | `/email-engine/workflows/:id` | Get workflow details |
| PATCH | `/email-engine/workflows/:id/status` | Update workflow status |
| DELETE | `/email-engine/workflows/:id` | Delete workflow |
| GET | `/email-engine/workflows/event/:eventId` | Get workflows by event |
| GET | `/email-engine/workflows/task/:taskId` | Get workflows by task |

### Emails

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/email-engine/emails/generate` | Generate email with AI |
| GET | `/email-engine/emails` | List all emails |
| GET | `/email-engine/emails/:id` | Get email details |
| PATCH | `/email-engine/emails/:id/status` | Update email status |
| PATCH | `/email-engine/emails/:id/content` | Edit email content |
| POST | `/email-engine/emails/send` | Mark email as sent |
| POST | `/email-engine/emails/reply` | Record reply |
| POST | `/email-engine/emails/:id/regenerate` | Regenerate email |
| DELETE | `/email-engine/emails/:id` | Delete email |
| GET | `/email-engine/emails/recipient/:type/:id` | Get emails by recipient |

## Workflow Types

- `venue-scouting` - For venue search and booking
- `invite-attendees` - For attendee invitations

## Email Stages

- `initial-inquiry` - First contact
- `follow-up` - Reminder/follow-up
- `negotiation` - Price/terms negotiation
- `final-confirmation` - Final booking/confirmation

## Email Status

- `draft` - Generated but not sent
- `sent` - Marked as sent
- `replied` - Received reply
- `failed` - Failed to send

## Workflow Status

- `active` - Currently working
- `paused` - Temporarily paused
- `completed` - Finished

## Recipient Types

- `vendor` - For venue/vendor communications
- `attendee` - For attendee communications

## Quick Commands

### Create Workflow
```bash
curl -X POST http://localhost:3001/email-engine/workflows \
  -H "Content-Type: application/json" \
  -d '{"name":"Venue Search","type":"venue-scouting","eventId":"..."}'
```

### Generate Email
```bash
curl -X POST http://localhost:3001/email-engine/emails/generate \
  -H "Content-Type: application/json" \
  -d '{
    "workflowId":"...",
    "recipientType":"vendor",
    "recipientId":"...",
    "stage":"initial-inquiry"
  }'
```

### Send Email
```bash
curl -X POST http://localhost:3001/email-engine/emails/send \
  -H "Content-Type: application/json" \
  -d '{"emailId":"..."}'
```

### Record Reply
```bash
curl -X POST http://localhost:3001/email-engine/emails/reply \
  -H "Content-Type: application/json" \
  -d '{"emailId":"...","reply":"Their response..."}'
```

## Context Parameters

### Venue Scouting Context
```json
{
  "urgency": "high" | "medium" | "low",
  "flexibleDates": true | false,
  "budget": "$5000-7000",
  "specialRequirements": ["AV equipment", "catering"],
  "counterOffer": "$5000",
  "negotiationPoints": ["flexible dates", "package deal"]
}
```

### Attendee Invite Context
```json
{
  "vipStatus": true | false,
  "personalMessage": "Custom message",
  "specialRole": "keynote speaker",
  "plusOne": true | false
}
```

## Swagger UI

Interactive API documentation:
```
http://localhost:3001/api
```

Look for the `email-engine` tag.

## Environment Setup

Add to `.env`:
```
OPENAI_API_KEY=sk-your-key-here
```

## Common Patterns

### Pattern 1: Initial Venue Inquiry
1. Create workflow (venue-scouting)
2. Generate emails (initial-inquiry) for multiple vendors
3. Send all emails
4. Wait for replies
5. Record replies

### Pattern 2: Follow-up
1. Generate email (follow-up) with parentEmailId
2. Send email

### Pattern 3: Negotiation
1. Generate email (negotiation) with context
2. Include counterOffer in context
3. Send email

### Pattern 4: Final Confirmation
1. Generate email (final-confirmation)
2. Review carefully
3. Send email
4. Mark workflow as completed

## Tips

1. Always provide as much context as possible
2. Use parentEmailId for threading
3. Record all replies for better AI context
4. Review before sending
5. Use regenerate if not satisfied

## Troubleshooting

| Issue | Solution |
|-------|----------|
| API key error | Add OPENAI_API_KEY to .env |
| Type errors | Run `npx prisma generate` |
| Not found errors | Check IDs exist in database |
| Build errors | Run `npm install` and `npm run build` |

## File Structure

```
src/email-engine/
├── email-engine.module.ts         # Module definition
├── email-engine.controller.ts     # REST API endpoints
├── email-engine.service.ts        # Main business logic
├── email-generation.service.ts    # AI generation logic
├── email-workflow.service.ts      # Workflow management
├── dto/                           # Data transfer objects
│   ├── create-workflow.dto.ts
│   ├── generate-email.dto.ts
│   ├── send-email.dto.ts
│   └── record-reply.dto.ts
└── README.md                      # Full documentation
```

## Database Tables

- `email_workflows` - Workflow definitions
- `emails` - Individual emails
- `email_templates` - Template definitions (future)

## Next Steps

1. Review full docs: `EMAIL_ENGINE_SETUP.md`
2. Try Swagger UI: `http://localhost:3001/api`
3. Run test script: `./test-email-engine.sh`
4. Read detailed guide: `src/email-engine/README.md`
