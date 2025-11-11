# 🎯 Event Creation Agent - Complete Guide

## Overview

The Event Creation Agent is an intelligent conversational agent that helps users create events through natural dialogue. It automatically extracts information, validates completeness, and asks follow-up questions until all required fields are collected.

## How It Works

### 1. **Intent Detection**
The system detects event creation intent when:
- Conversation context is set to `EVENT`
- Request includes `context.intent = 'create_event'`
- Conversation metadata contains `intent: 'create_event'`

### 2. **Information Extraction**
Using OpenAI, the agent:
- Extracts event details from natural language
- Updates existing data with new information
- Maintains state across multiple messages

### 3. **Validation**
After each message:
- Checks which required fields are present
- Identifies missing information
- Generates contextual follow-up questions

### 4. **Event Creation**
When all required fields are collected:
- Creates the event in the database
- Links it to the user
- Provides confirmation with summary

## Required Fields

| Field | Description | Example |
|-------|-------------|---------|
| `title` | Event name/title | "Annual Tech Conference" |
| `type` | Event type | "conference", "wedding", "corporate" |
| `startDate` | Start date | "15/01/2025" (DD/MM/YYYY) |
| `startTime` | Start time | "09:00 AM" |
| `endDate` | End date | "15/01/2025" |
| `endTime` | End time | "05:00 PM" |
| `expectedAttendees` | Number of attendees | 200 |
| `senderEmail` | Organizer email | "organizer@example.com" |
| `city` | City location | "San Francisco" |

## Optional Fields

| Field | Description |
|-------|-------------|
| `venue` | Specific venue name or address |

## API Usage

### Start Event Creation

**Method 1: Set context to EVENT**
```json
POST /ai/chat
{
  "content": "I want to create an event",
  "context": {
    "intent": "create_event"
  }
}
```

**Method 2: Create conversation with EVENT context**
```json
POST /ai/conversations
{
  "title": "New Event Planning",
  "context": "EVENT",
  "metadata": {
    "intent": "create_event"
  }
}
```

### Continue Conversation
```json
POST /ai/chat
{
  "content": "It's a tech conference on January 15th",
  "conversationId": "conv-abc-123"
}
```

## Example Conversation Flow

### Message 1: Initial Request
**User:** "I want to create a new event"

**AI:** "Great! I'd be happy to help you create an event. Let's start with the basics - what would you like to call this event, and what type of event is it?"

### Message 2: Provide Some Info
**User:** "It's called Tech Summit 2025, a conference"

**AI:** 
```
Great! Here's what I have so far:

✓ title: Tech Summit 2025
✓ type: conference

When does the event start? Please provide the date and time.
```

### Message 3: Add Date/Time
**User:** "January 15th 2025, 9am to 5pm"

**AI:**
```
Great! Here's what I have so far:

✓ title: Tech Summit 2025
✓ type: conference
✓ startDate: 15/01/2025
✓ startTime: 09:00 AM
✓ endDate: 15/01/2025
✓ endTime: 05:00 PM

In which city will the event take place, and how many people are you expecting to attend?
```

### Message 4: Add Location and Attendees
**User:** "San Francisco, expecting around 300 people"

**AI:**
```
Great! Here's what I have so far:

✓ title: Tech Summit 2025
✓ type: conference
✓ startDate: 15/01/2025
✓ startTime: 09:00 AM
✓ endDate: 15/01/2025
✓ endTime: 05:00 PM
✓ city: San Francisco
✓ expectedAttendees: 300

What's the best email to use for event communications?
```

### Message 5: Final Info
**User:** "events@techsummit.com"

**AI:**
```
Perfect! I've gathered all the information needed. Here's what I have:

📅 Event Summary:

• Title: Tech Summit 2025
• Type: conference
• Date: 15/01/2025 to 15/01/2025
• Time: 09:00 AM - 05:00 PM
• Location: San Francisco
• Expected Attendees: 300
• Organizer Email: events@techsummit.com

Your event has been created successfully! 🎉

Event ID: evt-xyz-789

Would you like to do anything else with this event?
```

## Advanced Usage

### Provide Multiple Fields at Once
The agent can extract multiple fields from a single message:

**User:** "Create a wedding event called Sarah & John's Wedding on June 20th 2025 in Miami, expecting 150 guests, contact is sarah@email.com, from 4pm to 11pm"

**AI:** Extracts all fields and only asks for missing ones (type, sender email if not clear)

### Natural Language Understanding
The agent understands various formats:

- **Dates**: "January 15th", "15/01/2025", "Jan 15 2025", "next Friday"
- **Times**: "9am", "09:00", "9:00 AM", "morning"
- **Numbers**: "200", "two hundred", "around 200"

## Response Structure

### During Collection
```typescript
{
  "content": "Follow-up question...",
  "metadata": {
    "eventData": {
      "title": "Tech Summit",
      "type": "conference"
      // ... collected fields
    },
    "missingFields": ["startDate", "city", "expectedAttendees"],
    "isComplete": false
  }
}
```

### After Creation
```typescript
{
  "content": "Event created successfully! Event ID: evt-123",
  "toolCalls": [{
    "name": "create_event",
    "arguments": { /* full event data */ },
    "success": true,
    "result": { "eventId": "evt-123" }
  }],
  "metadata": {
    "event": { /* full event object */ },
    "eventData": { /* submitted data */ }
  }
}
```

## Frontend Integration

### React Hook Example
```typescript
import { useState } from 'react';

interface EventData {
  title?: string;
  type?: string;
  startDate?: string;
  // ... other fields
}

export function useEventCreation() {
  const [conversationId, setConversationId] = useState<string>();
  const [eventData, setEventData] = useState<EventData>({});
  const [isComplete, setIsComplete] = useState(false);

  const sendMessage = async (content: string) => {
    const response = await fetch('/ai/chat', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        content,
        conversationId,
        context: { intent: 'create_event' },
      }),
    });

    const data = await response.json();
    
    // Save conversation ID
    if (!conversationId) {
      setConversationId(data.conversationId);
    }

    // Update event data from metadata
    if (data.metadata?.eventData) {
      setEventData(data.metadata.eventData);
    }

    // Check if event was created
    if (data.metadata?.event) {
      setIsComplete(true);
    }

    return data;
  };

  const reset = () => {
    setConversationId(undefined);
    setEventData({});
    setIsComplete(false);
  };

  return {
    sendMessage,
    eventData,
    isComplete,
    conversationId,
    reset,
  };
}
```

### Usage in Component
```typescript
function CreateEventDialog() {
  const { sendMessage, eventData, isComplete } = useEventCreation();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Add user message
    setMessages(prev => [...prev, { role: 'user', content: input }]);
    
    // Send to AI
    const response = await sendMessage(input);
    
    // Add AI response
    setMessages(prev => [...prev, { role: 'assistant', content: response.content }]);
    
    setInput('');
  };

  return (
    <div>
      <h2>Create Event with AI Assistant</h2>
      
      {/* Show collected data */}
      <div className="collected-info">
        <h3>Collected Information:</h3>
        {Object.entries(eventData).map(([key, value]) => (
          <div key={key}>
            <strong>{key}:</strong> {value}
          </div>
        ))}
      </div>

      {/* Chat messages */}
      <div className="messages">
        {messages.map((msg, idx) => (
          <div key={idx} className={`message-${msg.role}`}>
            {msg.content}
          </div>
        ))}
      </div>

      {/* Input form */}
      {!isComplete && (
        <form onSubmit={handleSubmit}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
          />
          <button type="submit">Send</button>
        </form>
      )}

      {isComplete && (
        <div className="success">
          ✅ Event created successfully!
        </div>
      )}
    </div>
  );
}
```

## Testing

### cURL Example
```bash
# Start event creation
curl -X POST http://localhost:3000/ai/chat \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "I want to create a conference event",
    "context": { "intent": "create_event" }
  }'

# Continue with more info
curl -X POST http://localhost:3000/ai/chat \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Its called Tech Summit on Jan 15 2025 in SF, expecting 300 people",
    "conversationId": "CONVERSATION_ID_FROM_PREVIOUS_RESPONSE"
  }'
```

## Key Features

✅ **Natural Language Processing** - Understands conversational input
✅ **Context Preservation** - Remembers all previously collected data
✅ **Smart Follow-ups** - Asks relevant questions for missing fields
✅ **Flexible Input** - Accepts multiple fields in one message
✅ **Validation** - Ensures all required fields before creation
✅ **Progress Tracking** - Shows what's collected and what's missing
✅ **Database Integration** - Automatically creates event in database

## Error Handling

The agent handles:
- Invalid date formats (asks for clarification)
- Missing required fields (asks follow-up questions)
- Ambiguous information (seeks confirmation)
- User corrections (updates previously collected data)

## Tips for Best Experience

1. **Be conversational** - The AI understands natural language
2. **Provide multiple details** - You can give several pieces of info at once
3. **Correct anytime** - Just mention the field you want to change
4. **Check progress** - The AI shows what's collected after each message

---

**The event creation agent makes creating events as easy as having a conversation!** 🎉
