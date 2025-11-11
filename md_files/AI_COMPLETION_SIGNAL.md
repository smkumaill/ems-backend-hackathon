# AI Information Gathering Completion Signal

## Overview

When using the AI chatbot for multi-step information gathering flows (like event creation), the system now provides clear completion signals to the frontend indicating when all required information has been collected.

## Response Structure

The `AgentResponseDto` now includes two new fields:

```typescript
{
  // ... other fields
  isComplete?: boolean;        // True when information gathering is complete
  missingFields?: string[];    // List of fields that are still missing
}
```

## How It Works

### During Information Gathering

While the AI is collecting information, each response includes:

```json
{
  "content": "Great! Here's what I have so far:\n\n✓ title: Annual Tech Conference\n✓ type: conference\n\nWhat city will this event be held in?",
  "isComplete": false,
  "missingFields": ["startDate", "startTime", "endDate", "endTime", "expectedAttendees", "senderEmail", "city"],
  "metadata": {
    "eventData": {
      "title": "Annual Tech Conference",
      "type": "conference"
    },
    "isComplete": false
  }
}
```

### When Information is Complete

Once all required fields are collected:

```json
{
  "content": "Perfect! I've gathered all the information needed. Here's what I have:\n\n...\n\nYour event has been created successfully! 🎉\n\nEvent ID: abc123",
  "isComplete": true,
  "missingFields": [],
  "toolCalls": [
    {
      "name": "create_event",
      "arguments": { /* event data */ },
      "success": true,
      "result": { "eventId": "abc123" }
    }
  ],
  "metadata": {
    "event": { /* created event object */ },
    "eventData": { /* all collected data */ },
    "isComplete": true,
    "eventCreated": true
  }
}
```

## Frontend Integration

### Checking Completion Status

```typescript
const response = await fetch('/api/ai/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    content: userMessage,
    conversationId: conversationId,
    context: { intent: 'create_event' }
  })
});

const data = await response.json();

if (data.isComplete) {
  // Information gathering complete!
  // Show success UI, redirect, or enable next steps
  console.log('Event created:', data.metadata.event);
  navigate(`/events/${data.metadata.event.id}`);
} else {
  // Still gathering information
  // Show progress indicator
  console.log('Missing fields:', data.missingFields);
  // Display the AI's next question
  displayMessage(data.content);
}
```

### Progress Tracking

```typescript
const getMissingFieldsCount = (missingFields: string[]) => {
  return missingFields.length;
};

const getTotalFieldsCount = () => {
  // For event creation, there are 9 required fields
  return 9;
};

const calculateProgress = (missingFields: string[]) => {
  const total = getTotalFieldsCount();
  const missing = getMissingFieldsCount(missingFields);
  const collected = total - missing;
  return (collected / total) * 100;
};

// Example usage
const progress = calculateProgress(data.missingFields);
// Show progress bar: 67% complete
```

### UI States

```typescript
interface ChatUIState {
  isGatheringInfo: boolean;  // True when in multi-step flow
  isComplete: boolean;       // True when all info collected
  progress: number;          // Percentage (0-100)
  missingFields: string[];   // Fields still needed
}

const updateUIState = (response: AgentResponseDto): ChatUIState => {
  return {
    isGatheringInfo: response.metadata?.intent === 'create_event' && !response.isComplete,
    isComplete: response.isComplete || false,
    progress: calculateProgress(response.missingFields || []),
    missingFields: response.missingFields || []
  };
};
```

## Required Fields for Event Creation

The event creation agent requires these 9 fields:

1. `title` - Event name/title
2. `type` - Event type (conference, wedding, corporate, etc.)
3. `startDate` - Start date (DD/MM/YYYY)
4. `startTime` - Start time (HH:MM AM/PM)
5. `endDate` - End date (DD/MM/YYYY)
6. `endTime` - End time (HH:MM AM/PM)
7. `expectedAttendees` - Number of attendees
8. `senderEmail` - Organizer's email
9. `city` - Event location (city)

Optional fields:
- `venue` - Venue name or location

## Example Flow

### Message 1: User starts event creation
**Request:**
```json
{
  "content": "I want to create a tech conference",
  "context": { "intent": "create_event" }
}
```

**Response:**
```json
{
  "content": "Great! I'll help you create a tech conference. What would you like to name this event?",
  "isComplete": false,
  "missingFields": ["title", "type", "startDate", ...]
}
```

### Message 2: User provides title
**Request:**
```json
{
  "content": "Annual Tech Summit 2025",
  "conversationId": "conv-123"
}
```

**Response:**
```json
{
  "content": "Perfect! Annual Tech Summit 2025. When will this event start? Please provide the date.",
  "isComplete": false,
  "missingFields": ["type", "startDate", "startTime", ...]
}
```

### Message N: All info collected
**Response:**
```json
{
  "content": "Perfect! I've gathered all the information needed...\n\nYour event has been created successfully! 🎉",
  "isComplete": true,
  "missingFields": [],
  "toolCalls": [{
    "name": "create_event",
    "success": true,
    "result": { "eventId": "evt-123" }
  }]
}
```

## Best Practices

### 1. Show Visual Progress
```tsx
{!isComplete && (
  <div className="progress-bar">
    <div 
      className="progress-fill" 
      style={{ width: `${progress}%` }}
    />
    <span>{9 - missingFields.length} / 9 fields collected</span>
  </div>
)}
```

### 2. Handle Completion State
```tsx
{isComplete ? (
  <div className="success-state">
    <CheckIcon />
    <h3>Event Created Successfully!</h3>
    <button onClick={() => viewEvent(metadata.event.id)}>
      View Event
    </button>
  </div>
) : (
  <div className="chat-input">
    <input placeholder="Type your response..." />
  </div>
)}
```

### 3. Provide Context to Users
```tsx
{missingFields.length > 0 && (
  <div className="missing-fields-hint">
    <p>Still need: {missingFields.join(', ')}</p>
  </div>
)}
```

## Error Handling

```typescript
try {
  const response = await sendMessage(message);
  
  if (response.isComplete && response.toolCalls?.[0]?.success === false) {
    // Event creation attempted but failed
    showError(response.toolCalls[0].error);
  }
} catch (error) {
  showError('Failed to send message');
}
```

## Summary

- **`isComplete: true`** = All required information collected, action completed
- **`isComplete: false`** = Still gathering information, more questions needed
- **`missingFields`** = Array of field names that still need to be collected
- **`metadata.eventCreated: true`** = Event was successfully saved to database
- **`toolCalls`** = Contains the action taken (like `create_event`) and its result

Use these fields to provide clear visual feedback to users about their progress through multi-step conversational flows.
