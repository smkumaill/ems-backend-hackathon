# Enhanced Email Generation with Database Integration

## Overview

The email generation endpoint has been enhanced to automatically fetch event and task information from the database, making it easier to generate contextually rich emails without manually providing all the event details.

## Key Features

✅ **Database Integration**: Automatically fetches event and task information from the database
✅ **Flexible Event/Task Specification**: Can specify eventId or taskId directly in the request
✅ **Fallback to Workflow Context**: Uses workflow's eventId/taskId if not specified in request
✅ **Rich Context Building**: Includes comprehensive event, task, and vendor/attendee information
✅ **Direct Relationships**: Emails are now directly associated with events and tasks in the database

## Enhanced Endpoint

### POST `/email-engine/emails/generate`

**New Optional Parameters:**
- `eventId` (string, optional): Direct event ID to fetch event information from database
- `taskId` (string, optional): Direct task ID to fetch task information from database

**Complete Request Body:**
```json
{
  "workflowId": "uuid",
  "recipientType": "vendor" | "attendee",
  "recipientId": "uuid",
  "stage": "initial-inquiry" | "follow-up" | "negotiation" | "final-confirmation",
  "eventId": "uuid (optional)",
  "taskId": "uuid (optional)",
  "context": {
    "budget": "string (optional)",
    "specialRequirements": "string (optional)",
    // ... any additional context
  },
  "parentEmailId": "uuid (optional)"
}
```

## How It Works

1. **Event/Task Resolution**: 
   - If `eventId` is provided in request → fetches that specific event
   - If `taskId` is provided in request → fetches that specific task (and its event)
   - Falls back to workflow's `eventId`/`taskId` if not specified
   - Includes related data (tasks, vendors, etc.) for comprehensive context

2. **Automatic Context Building**:
   - Event details (name, date, time, location, attendee count, etc.)
   - Task information (type, budget, requirements, etc.)
   - Recipient information (name, company, contact details)
   - Previous email history for threading
   - Additional context from request

3. **Database Relationships**:
   - Generated emails are stored with direct `eventId` and `taskId` references
   - Enables easy querying of emails by event or task
   - Maintains relationship integrity with cascade deletes

## Example Usage

### Generate Email with Specific Event

```typescript
const response = await fetch('/email-engine/emails/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    workflowId: 'workflow-uuid',
    recipientType: 'vendor',
    recipientId: 'vendor-uuid',
    stage: 'initial-inquiry',
    eventId: 'event-uuid', // 🔥 This fetches event data automatically
    context: {
      budget: '$5,000 - $10,000',
      specialRequirements: 'Outdoor venue required'
    }
  })
});
```

### Generate Email Using Workflow's Event

```typescript
// If workflow already has eventId set, you don't need to specify it
const response = await fetch('/email-engine/emails/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    workflowId: 'workflow-uuid', // Workflow has eventId
    recipientType: 'vendor',
    recipientId: 'vendor-uuid',
    stage: 'initial-inquiry'
    // eventId will be taken from workflow automatically
  })
});
```

## Response Structure

The response includes the generated email with database relationships:

```json
{
  "id": "email-uuid",
  "subject": "Generated email subject",
  "body": "Generated email body content",
  "eventId": "event-uuid",           // ✨ Direct event association
  "taskId": "task-uuid",             // ✨ Direct task association
  "event": {                         // ✨ Full event object included
    "id": "event-uuid",
    "name": "Event Name",
    "eventDate": "2025-11-20T00:00:00.000Z",
    "city": "New York",
    // ... full event details
  },
  "task": {                          // ✨ Full task object if applicable
    "id": "task-uuid",
    "name": "Task Name",
    "type": "venue-booking",
    // ... full task details
  },
  "metadata": {
    "tone": "professional",
    "suggestions": ["suggestion1", "suggestion2"],
    "resolvedEventId": "event-uuid",  // ✨ Shows which event was used
    "resolvedTaskId": "task-uuid"     // ✨ Shows which task was used
  }
}
```

## Benefits

1. **Reduced Manual Work**: No need to manually provide event details in context
2. **Data Consistency**: Always uses the latest event information from database
3. **Better Relationships**: Direct database relationships enable better querying
4. **Rich Context**: AI gets comprehensive context for better email generation
5. **Flexibility**: Can override workflow context with specific event/task IDs

## Testing

Run the test script to see the enhanced functionality in action:

```bash
npx ts-node test-enhanced-email-db.ts
```

This test demonstrates:
- Creating an event in the database
- Creating a vendor
- Creating a workflow
- Generating an email that automatically fetches event data for context
