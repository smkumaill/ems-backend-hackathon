# Email Template Storage in Tasks

## Overview
Email templates are now stored directly in the `Task` table as a text field. When a task is created or updated on the frontend with an email template, it will be saved to the database.

## Database Schema

### Task Model
Added `emailTemplate` field to store the email template text:

```prisma
model Task {
  id                        String    @id @default(uuid())
  name                      String
  type                      String?
  decisionDate              DateTime?
  decisionTime              String?
  budget                    String?
  foodCateringPreferences   String?
  additionalDetails         String?
  emailTemplate             String?   @db.Text  // Email template text for this task
  eventId                   String
  // ... other fields
}
```

## API Changes

### Create Task
**Endpoint:** `POST /tasks`

**Request Body:**
```json
{
  "name": "Venue Scouting",
  "type": "venue-scouting",
  "eventId": "uuid",
  "emailTemplate": "Subject: ...\n\nBody: ..."
  // ... other fields
}
```

### Update Task
**Endpoint:** `PATCH /tasks/:id`

**Request Body:**
```json
{
  "emailTemplate": "Subject: ...\n\nBody: ..."
  // ... other fields
}
```

**Important:** The `emailTemplate` field will **only be updated if it's not already set**. This prevents accidentally overwriting an existing template.

## Frontend Integration

When creating or updating a task, the frontend can now include the `emailTemplate` field:

```typescript
// Create task with template
const taskData = {
  name: 'Venue Scouting',
  type: 'venue-scouting',
  eventId: eventId,
  emailTemplate: generatedTemplate, // Generated from email-engine
  // ... other fields
};

await api.post('/tasks', taskData);

// Update task with template (only if not already set)
await api.patch(`/tasks/${taskId}`, {
  emailTemplate: generatedTemplate
});
```

## Workflow

1. **User creates a task** on the frontend
2. **Frontend generates email template** by calling `/email-engine/templates/generate`
3. **Frontend creates/updates task** with the template included in the request body
4. **Backend saves the template** to the `emailTemplate` field in the Task table
5. **Template is preserved** - subsequent updates won't overwrite it unless it's empty

## Migration

Migration `20251005163558_add_email_template_to_task` was created and applied:
- Adds `emailTemplate` column to `tasks` table
- Column type: TEXT (supports large templates)
- Column is nullable (existing tasks won't have templates)

## Benefits

- ✅ Simple storage - template stored directly with the task
- ✅ No separate table needed for basic use case
- ✅ Easy to retrieve - template comes with task data
- ✅ Protected - won't overwrite existing templates
- ✅ Flexible - can store any text format (JSON, plain text, etc.)

## Future Enhancements

If more complex template management is needed later:
- Use the `TaskEmailTemplate` table for multiple template types per task
- Add template versioning
- Add template history/audit trail
- Add template validation

## Example Usage

```bash
# Create task with template
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Venue Scouting",
    "type": "venue-scouting",
    "eventId": "event-uuid",
    "emailTemplate": "Subject: Venue Inquiry for Tech Conference 2025\n\nHi {{RECIPIENT_NAME}},\n\n..."
  }'

# Get task (includes emailTemplate)
curl http://localhost:3000/tasks/:id

# Update task with template (only if empty)
curl -X PATCH http://localhost:3000/tasks/:id \
  -H "Content-Type: application/json" \
  -d '{
    "emailTemplate": "Subject: Updated Template\n\n..."
  }'
```
