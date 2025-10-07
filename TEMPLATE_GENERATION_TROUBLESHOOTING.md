# Template Generation with Event Context - Troubleshooting Guide

## Issue
Templates generated from the frontend don't include event-specific information.

## Root Cause
The template generation endpoint requires the `eventId` parameter to fetch event information from the database. If this parameter is not included in the frontend request, the template will be generic.

## Solution

### Backend Changes (✅ COMPLETED)
The backend has been updated to:
1. Accept `eventId` and `taskId` in the `GenerateTemplateDto`
2. Fetch event and task information from the database when these IDs are provided
3. Include detailed event context in the AI prompt for template generation

### Frontend Requirements (⚠️ ACTION NEEDED)

When calling the template generation endpoint from the frontend, make sure to include the `eventId`:

```typescript
// ❌ INCORRECT - Generic template without event context
const response = await fetch('/email-engine/templates/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    templateType: 'venue-inquiry'
  })
});

// ✅ CORRECT - Template with event context
const response = await fetch('/email-engine/templates/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    templateType: 'venue-inquiry',
    eventId: 'your-event-uuid-here',  // 🔥 Include this!
    additionalContext: {
      requirements: 'Any special requirements'
    }
  })
});
```

## API Endpoint

### POST `/email-engine/templates/generate`

**Request Body:**
```json
{
  "templateType": "venue-inquiry" | "attendee-invitation" | "follow-up" | "negotiation" | "final-confirmation",
  "eventId": "uuid (optional but recommended)",
  "taskId": "uuid (optional)",
  "additionalContext": {
    "requirements": "string",
    // ... any other context
  }
}
```

**With Event Context:**
- ✅ Fetches event details (name, date, venue, attendee count, etc.)
- ✅ Creates contextually appropriate template
- ✅ Tailors tone and language to event formality
- ✅ Includes relevant questions for the event type

**Without Event Context:**
- ⚠️ Creates generic template
- ⚠️ May not match event requirements
- ⚠️ Less specific and actionable

## Example Usage

### Scenario 1: Venue Inquiry for Formal Gala
```typescript
const template = await generateTemplate({
  templateType: 'venue-inquiry',
  eventId: galaEventId,  // Event: "Annual Gala Dinner"
  additionalContext: {
    requirements: 'Stage, audio system, formal dining setup'
  }
});

// Result: Template tailored for formal event with gala-specific language
```

### Scenario 2: Attendee Invitation for Tech Conference
```typescript
const template = await generateTemplate({
  templateType: 'attendee-invitation',
  eventId: techConfEventId,  // Event: "Tech Summit 2025"
  additionalContext: {
    highlights: 'Keynote speakers, workshops, networking'
  }
});

// Result: Template emphasizing tech focus and professional networking
```

## Verification

To verify the template includes event context:

1. **Check the request includes `eventId`:**
   ```typescript
   console.log('Request body:', JSON.stringify(requestBody, null, 2));
   // Should see: { "templateType": "...", "eventId": "..." }
   ```

2. **Check backend logs:**
   - Server will fetch event from database if `eventId` is provided
   - Look for database queries in logs

3. **Examine generated template:**
   - Should include contextually relevant language
   - Questions and requirements should match event type
   - Tone should match event formality

## Testing

Run the test script to verify backend functionality:

```bash
npx ts-node test-template-with-event.ts
```

This creates a test event and generates a template with that event's context.

## Common Issues

### Issue 1: Template is too generic
**Cause:** `eventId` not included in request
**Fix:** Ensure frontend passes `eventId` parameter

### Issue 2: Template doesn't match event type
**Cause:** Wrong event ID or missing event details
**Fix:** Verify event exists in database and has complete information

### Issue 3: No placeholders in template
**Cause:** Template generation always includes placeholders (this is correct behavior)
**Note:** Templates are meant to have placeholders like `{{EVENT_NAME}}` that get replaced when sending actual emails

## Summary

✅ **Backend is ready** - Fetches and uses event context
⚠️ **Frontend needs update** - Must pass `eventId` parameter
📝 **Expected behavior** - Templates should be contextually relevant while still using placeholders for flexibility
