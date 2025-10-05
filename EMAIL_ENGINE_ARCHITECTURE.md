# Email Engine Architecture

## System Overview

The Email Engine is a sophisticated AI-powered email generation and workflow management system integrated into the EMS backend. It leverages OpenAI's GPT models to generate contextually appropriate emails for event management communications.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (React/Next.js)                 │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Workflow   │  │    Email     │  │   Thread     │      │
│  │     UI       │  │   Composer   │  │    View      │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                  │                  │              │
└─────────┼──────────────────┼──────────────────┼──────────────┘
          │                  │                  │
          │      REST API    │                  │
          │                  │                  │
┌─────────▼──────────────────▼──────────────────▼──────────────┐
│                    Email Engine Controller                    │
│                   (NestJS REST Endpoints)                     │
└───────────────────────┬───────────────────────────────────────┘
                        │
          ┌─────────────┼─────────────┐
          │             │             │
┌─────────▼─────┐  ┌───▼────────┐  ┌▼──────────────┐
│ Email Engine  │  │  Workflow  │  │   Email       │
│   Service     │  │  Service   │  │  Generation   │
│               │  │            │  │   Service     │
│ • Generate    │  │ • CRUD     │  │               │
│ • Send        │  │ • Status   │  │ • AI Prompts  │
│ • Reply       │  │ • Query    │  │ • Structured  │
│ • Thread      │  │            │  │   Output      │
└───────┬───────┘  └────┬───────┘  └───────┬───────┘
        │               │                  │
        │      ┌────────┴────────┐        │
        │      │                 │        │
        │      │  Prisma Service │        │
        └──────►                 ◄────────┘
               └────────┬────────┘
                        │
               ┌────────▼────────┐
               │   PostgreSQL    │
               │    Database     │
               │                 │
               │ • email_workflows│
               │ • emails        │
               │ • email_templates│
               │ • events        │
               │ • tasks         │
               │ • vendors       │
               │ • attendees     │
               └─────────────────┘
                        
                        │
               ┌────────▼────────┐
               │   OpenAI API    │
               │                 │
               │ • GPT-4o-mini   │
               │ • Structured    │
               │   Output        │
               └─────────────────┘
```

## Core Components

### 1. EmailEngineController
**Responsibility:** REST API endpoint definitions

- Handles HTTP requests
- Validates input with DTOs
- Returns appropriate responses
- Implements Swagger documentation

**Key Endpoints:**
- Workflow CRUD operations
- Email generation and management
- Status updates
- Reply recording

### 2. EmailEngineService
**Responsibility:** Business logic orchestration

- Coordinates workflow and email operations
- Fetches context from related entities (events, tasks, vendors, attendees)
- Builds generation context
- Manages email lifecycle (draft → sent → replied)
- Implements email threading

**Key Methods:**
```typescript
generateEmail(dto: GenerateEmailDto): Promise<Email>
markEmailAsSent(id: string): Promise<Email>
recordReply(dto: RecordReplyDto): Promise<Email>
regenerateEmail(id: string, context?): Promise<Email>
```

### 3. EmailGenerationService
**Responsibility:** AI-powered email generation

- Manages OpenAI API integration
- Constructs stage-specific prompts
- Implements structured output parsing
- Handles different workflow types
- Provides context-aware generation

**Key Methods:**
```typescript
generateVenueInquiryEmail(context): Promise<GeneratedEmail>
generateAttendeeInviteEmail(context): Promise<GeneratedEmail>
generateFollowUpEmail(context): Promise<GeneratedEmail>
generateNegotiationEmail(context): Promise<GeneratedEmail>
```

**Generation Flow:**
```
Context → System Prompt Selection → User Prompt Building → 
OpenAI API Call → Structured Output Parsing → Email Object
```

### 4. EmailWorkflowService
**Responsibility:** Workflow management

- CRUD operations for workflows
- Status management (active, paused, completed)
- Query workflows by event/task
- Track workflow progress

**Key Methods:**
```typescript
createWorkflow(dto: CreateWorkflowDto): Promise<Workflow>
findOne(id: string): Promise<Workflow>
updateStatus(id: string, status: string): Promise<Workflow>
```

## Data Flow

### Email Generation Flow

```
1. User Request
   ├─ workflowId
   ├─ recipientId
   ├─ recipientType
   ├─ stage
   └─ context (optional)

2. Context Gathering
   ├─ Fetch workflow details
   ├─ Fetch recipient details
   ├─ Fetch event details
   ├─ Fetch task details
   ├─ Fetch previous emails in thread
   └─ Merge with provided context

3. AI Generation
   ├─ Select system prompt for stage
   ├─ Build user prompt with context
   ├─ Call OpenAI with structured output
   └─ Parse response

4. Database Storage
   ├─ Create email record (status: draft)
   ├─ Store subject and body
   ├─ Store metadata (tone, suggestions)
   ├─ Link to workflow
   └─ Link to parent email (if threading)

5. Response
   └─ Return generated email
```

### Reply Recording Flow

```
1. User Records Reply
   ├─ emailId
   └─ reply text

2. Update Email
   ├─ Set status: replied
   ├─ Store reply content
   └─ Set repliedAt timestamp

3. Context for Next Email
   └─ Reply becomes part of thread context
```

## Database Schema

### email_workflows
```sql
CREATE TABLE email_workflows (
  id UUID PRIMARY KEY,
  name VARCHAR NOT NULL,
  type VARCHAR NOT NULL, -- venue-scouting, invite-attendees
  status VARCHAR DEFAULT 'active', -- active, paused, completed
  event_id UUID,
  task_id UUID,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### emails
```sql
CREATE TABLE emails (
  id UUID PRIMARY KEY,
  workflow_id UUID NOT NULL REFERENCES email_workflows(id) ON DELETE CASCADE,
  recipient_type VARCHAR NOT NULL, -- vendor, attendee
  recipient_id UUID,
  recipient_email VARCHAR NOT NULL,
  recipient_name VARCHAR,
  subject VARCHAR NOT NULL,
  body TEXT NOT NULL,
  stage VARCHAR NOT NULL, -- initial-inquiry, follow-up, negotiation, final-confirmation
  status VARCHAR DEFAULT 'draft', -- draft, sent, replied, failed
  sent_at TIMESTAMP,
  replied_at TIMESTAMP,
  reply TEXT,
  metadata JSONB, -- stores tone, suggestions, generation context
  parent_email_id UUID REFERENCES emails(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### email_templates (future enhancement)
```sql
CREATE TABLE email_templates (
  id UUID PRIMARY KEY,
  name VARCHAR NOT NULL,
  type VARCHAR NOT NULL,
  stage VARCHAR NOT NULL,
  prompt TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

## AI Integration

### OpenAI Configuration

**Model:** `gpt-4o-mini`
- Cost-effective
- Fast response times
- Good quality for email generation

**Structured Output Schema:**
```typescript
{
  type: 'object',
  properties: {
    subject: { type: 'string' },
    body: { type: 'string' },
    tone: { type: 'string' },
    suggestions: { 
      type: 'array',
      items: { type: 'string' }
    }
  },
  required: ['subject', 'body', 'tone']
}
```

### Prompt Engineering

#### System Prompts
Stage-specific instructions that define:
- Tone (professional, friendly, formal)
- Purpose (inquiry, follow-up, negotiation)
- Style guidelines
- Constraints

#### User Prompts
Context-rich descriptions including:
- Event details
- Task requirements
- Recipient information
- Budget constraints
- Previous communication
- Special instructions

**Example Prompt Construction:**
```typescript
// System Prompt
`You are a professional event coordinator writing an initial 
inquiry email to a venue. Be professional, clear about the event 
requirements, and express genuine interest in their services.`

// User Prompt
`Generate an email for a venue inquiry with the following details:

Event Name: Tech Conference 2025
Event Date: March 15, 2025
Expected Attendees: 500
City: San Francisco
Budget Range: $5000-7000

Recipient Name: John Smith
Venue/Company: Downtown Convention Center

Additional Context: {"urgency": "high", "flexibleDates": true}`
```

## Workflow State Machine

```
Workflow Status Transitions:

active ──────┐
     │       │
     ├──────▶│ paused
     │       │
     │       ▼
     └──────▶│ completed

Email Status Transitions:

draft ───────┐
     │       │
     └──────▶│ sent ──────▶│ replied
             │              │
             └──────────────▶│ failed
```

## Integration Points

### With Existing Modules

**Events Module:**
- Reads event details for context
- Can trigger workflows on event creation

**Tasks Module:**
- Reads task details for venue requirements
- Links workflows to venue scouting tasks

**Vendors Module:**
- Fetches vendor contact information
- Tracks vendor communications

**Attendees Module:**
- Fetches attendee contact information
- Manages invitation campaigns

### Future Integrations

**Email Service Providers:**
- SendGrid
- AWS SES
- Mailgun
- SMTP

**Calendar Services:**
- Google Calendar
- Microsoft Outlook
- iCal

**CRM Systems:**
- Salesforce
- HubSpot
- Custom CRM

## Security Considerations

### API Key Management
- OpenAI API key stored in environment variables
- Never exposed to frontend
- Rotation policy recommended

### Data Privacy
- Email content may contain sensitive information
- Consider encryption for stored emails
- Implement access controls
- GDPR compliance considerations

### Rate Limiting
- OpenAI API has rate limits
- Implement queue for bulk operations
- Handle rate limit errors gracefully

## Performance Considerations

### Database Queries
- Indexed foreign keys (workflowId, recipientId)
- Efficient joins for context gathering
- Pagination for large email lists

### AI Generation
- Average response time: 2-5 seconds
- Implement timeout handling
- Consider caching for similar requests

### Scalability
- Stateless services (horizontal scaling)
- Database connection pooling
- Queue system for async processing

## Error Handling

### OpenAI Errors
```typescript
try {
  const email = await generateEmail(context);
} catch (error) {
  if (error.code === 'rate_limit_exceeded') {
    // Retry with exponential backoff
  } else if (error.code === 'invalid_api_key') {
    // Alert administrators
  } else {
    // Log and return user-friendly error
  }
}
```

### Database Errors
- Foreign key violations
- Unique constraint violations
- Connection errors

### Validation Errors
- Invalid UUIDs
- Missing required fields
- Invalid enum values

## Testing Strategy

### Unit Tests
- Service methods
- Prompt construction
- Context gathering
- Status transitions

### Integration Tests
- API endpoints
- Database operations
- OpenAI integration (mocked)

### E2E Tests
- Complete workflow scenarios
- Multiple email generation
- Reply recording flow

## Monitoring & Observability

### Metrics to Track
- Email generation success rate
- Average generation time
- OpenAI API costs
- Workflow completion rate
- User satisfaction with generated content

### Logging
- All AI generation requests
- Errors and exceptions
- Status transitions
- Performance metrics

## Future Enhancements

### Phase 1: Core Features
- [x] Basic workflow management
- [x] AI email generation
- [x] Email threading
- [x] Reply recording

### Phase 2: Advanced Features
- [ ] Email template management
- [ ] A/B testing
- [ ] Sentiment analysis
- [ ] Auto follow-up scheduling

### Phase 3: Integrations
- [ ] Email sending integration
- [ ] Calendar integration
- [ ] Analytics dashboard
- [ ] CRM integration

### Phase 4: Intelligence
- [ ] Smart reply suggestions
- [ ] Predictive success scoring
- [ ] Auto-negotiation assistance
- [ ] Multi-language support

## Best Practices

### For Developers
1. Always validate input with DTOs
2. Handle null/undefined values
3. Log important operations
4. Write comprehensive tests
5. Document complex logic

### For Users
1. Provide rich context
2. Review before sending
3. Record all replies
4. Use email threading
5. Keep workflows organized

## Conclusion

The Email Engine is a powerful, AI-driven system that automates and enhances event management communications. Its modular architecture, robust error handling, and intelligent generation capabilities make it a valuable tool for managing complex communication workflows.
