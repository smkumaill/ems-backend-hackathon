# 🤖 AI Chat Service - Complete Implementation Guide

## ✅ What Has Been Implemented

### 1. **OpenAI Integration**
- ✅ OpenAI SDK installed
- ✅ OpenAI Provider service created (`src/ai/providers/openai.provider.ts`)
- ✅ Using existing `OPENAI_API_KEY` from environment
- ✅ Configurable model, temperature, and max tokens

### 2. **Context Gathering Service**
- ✅ Automatically gathers user-specific context
- ✅ Includes:
  - User profile (name, email, organization)
  - Recent emails (last 5-10)
  - Workflows
  - Contacts (last 5-10)
  - Recent events
  - Statistics (total counts)
- ✅ Builds context prompt for AI

### 3. **AI Agent Service**
- ✅ Integrated with OpenAI GPT-4
- ✅ Context-aware responses
- ✅ Conversation history management
- ✅ Suggested actions based on message content
- ✅ Token usage tracking

## 🚀 API Endpoint for Frontend

### **POST /ai/chat**

This is the main endpoint you'll use from the frontend.

#### Request
```typescript
POST http://localhost:3000/ai/chat
Headers:
  Authorization: Bearer YOUR_JWT_TOKEN
  Content-Type: application/json

Body:
{
  "content": "Show me my recent emails",
  "conversationId": "optional-conversation-id",  // Optional: for continuing conversation
  "enabledActions": ["CREATE_EMAIL", "SEARCH_CONTACTS"],  // Optional
  "context": { "additionalInfo": "value" }  // Optional
}
```

#### Response
```typescript
{
  "id": "msg-123",
  "content": "Here are your recent emails:\n\n1. To: venue@example.com...",
  "role": "ASSISTANT",
  "conversationId": "conv-123",
  "toolCalls": [],  // Array of any actions the AI performed
  "suggestedActions": ["CREATE_EMAIL"],  // Suggested next actions
  "metadata": {
    "userContext": {
      "totalEmails": 45,
      "totalContacts": 23,
      "totalWorkflows": 5,
      "totalEvents": 12
    }
  },
  "timestamp": "2025-11-11T18:46:45.000Z",
  "usage": {
    "promptTokens": 523,
    "completionTokens": 156,
    "totalTokens": 679
  }
}
```

## 📋 Complete API Reference

### 1. **Start New Conversation**
```typescript
POST /ai/chat
{
  "content": "Hello, I need help with my event management"
}
// Returns: AI response with auto-created conversationId
```

### 2. **Continue Existing Conversation**
```typescript
POST /ai/chat
{
  "content": "Tell me more about that",
  "conversationId": "conv-abc-123"
}
// AI maintains context from previous messages
```

### 3. **Get All Conversations**
```typescript
GET /ai/conversations
// Returns list of all user's conversations with metadata
```

### 4. **Get Conversation History**
```typescript
GET /ai/conversations/:id?limit=50
// Returns full message history for a conversation
```

### 5. **Create New Conversation Explicitly**
```typescript
POST /ai/conversations
{
  "title": "Event Planning Help",
  "context": "EMAIL",  // EMAIL, WORKFLOW, CONTACT, EVENT, GENERAL
  "contextId": "email-123",  // Optional: link to specific entity
  "metadata": {}
}
```

### 6. **Archive Conversation**
```typescript
POST /ai/conversations/:id/archive
// Archives the conversation
```

## 🎯 Frontend Integration Example

### React/TypeScript Hook
```typescript
import { useState } from 'react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: Date;
}

export function useAIChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string>();

  const sendMessage = async (content: string) => {
    setLoading(true);
    
    // Add user message immediately
    const userMessage: Message = { role: 'user', content };
    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await fetch('http://localhost:3000/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          content,
          conversationId,
        }),
      });

      const data = await response.json();
      
      // Save conversation ID for future messages
      if (!conversationId) {
        setConversationId(data.conversationId);
      }

      // Add AI response
      const aiMessage: Message = {
        role: 'assistant',
        content: data.content,
        timestamp: new Date(data.timestamp),
      };
      setMessages(prev => [...prev, aiMessage]);

      return data;
    } catch (error) {
      console.error('AI chat error:', error);
      const errorMessage: Message = {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setConversationId(undefined);
  };

  return { messages, sendMessage, loading, clearChat };
}
```

### Usage in Component
```typescript
function ChatInterface() {
  const { messages, sendMessage, loading } = useAIChat();
  const [input, setInput] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    
    await sendMessage(input);
    setInput('');
  };

  return (
    <div className="chat-container">
      <div className="messages">
        {messages.map((msg, idx) => (
          <div key={idx} className={`message message-${msg.role}`}>
            <div className="message-content">{msg.content}</div>
          </div>
        ))}
        {loading && <div className="loading">AI is thinking...</div>}
      </div>

      <form onSubmit={handleSubmit} className="input-form">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask me anything about your events..."
          disabled={loading}
        />
        <button type="submit" disabled={loading || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
```

## 🧪 Testing the Endpoint

### Using cURL
```bash
# Get auth token first (login)
TOKEN="your-jwt-token-here"

# Send a message
curl -X POST http://localhost:3000/ai/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Show me my recent emails and help me draft a follow-up"
  }'
```

### Using Postman/Thunder Client
1. **Create Request**:
   - Method: POST
   - URL: `http://localhost:3000/ai/chat`
   - Headers:
     - `Authorization: Bearer YOUR_TOKEN`
     - `Content-Type: application/json`

2. **Body** (JSON):
```json
{
  "content": "Help me manage my event workflow"
}
```

3. **Send** and you'll get an AI response!

## 💡 Example Queries to Try

1. **Email Management**:
   - "Show me my recent emails"
   - "Help me draft a follow-up email for venue inquiries"
   - "What's the status of my sent emails?"

2. **Contact Management**:
   - "List my recent contacts"
   - "Find contacts related to venues in California"
   - "Show me contacts I haven't emailed yet"

3. **Workflow Help**:
   - "Explain my current workflows"
   - "Help me create a workflow for venue scouting"
   - "What's the status of my workflows?"

4. **Event Planning**:
   - "Show me upcoming events"
   - "Help me plan a new event"
   - "What events do I have this month?"

5. **General Assistance**:
   - "Give me a summary of my account"
   - "What should I focus on today?"
   - "Show me my statistics"

## 🎨 What the AI Knows About You

The AI has access to:
- ✅ Your name, email, and organization
- ✅ Last 5-10 emails (subject, recipient, status)
- ✅ Your workflows
- ✅ Last 5-10 contacts
- ✅ Recent events
- ✅ Statistics (total emails, contacts, workflows, events)
- ✅ Previous conversation history (last 10 messages)

This context makes the AI responses personalized and actionable!

## 🔧 Configuration

Current settings (from environment variables):
```env
OPENAI_API_KEY=sk-proj-...  # Already configured
AI_MODEL=gpt-4-turbo-preview  # Default model
AI_TEMPERATURE=0.7  # Default creativity level
AI_MAX_TOKENS=2000  # Default max response length
```

To change settings, add to `.env`:
```env
AI_MODEL=gpt-4  # or gpt-3.5-turbo for faster/cheaper
AI_TEMPERATURE=0.5  # Lower = more focused, Higher = more creative
AI_MAX_TOKENS=1500  # Max tokens in response
```

## 📊 Response Structure

Every response includes:
- `content`: The AI's text response
- `conversationId`: For continuing the conversation
- `suggestedActions`: Array of relevant actions
- `metadata`: User context stats
- `usage`: Token usage for cost tracking
- `timestamp`: When the message was created

## 🚨 Error Handling

```typescript
try {
  const response = await fetch('/ai/chat', { ... });
  
  if (!response.ok) {
    const error = await response.json();
    console.error('API Error:', error.message);
  }
  
  const data = await response.json();
  // Handle success
} catch (error) {
  // Handle network errors
  console.error('Network error:', error);
}
```

## 🎯 Next Steps

1. **Test the endpoint** using Postman or cURL
2. **Integrate into frontend** using the React hook example
3. **Add streaming** for real-time responses (optional)
4. **Implement tool calling** for actions like creating emails
5. **Add rate limiting** in production
6. **Monitor usage** and costs through OpenAI dashboard

## 📝 Notes

- The AI uses GPT-4 Turbo by default (high quality, context-aware)
- Conversations are saved to database automatically
- Each user has their own isolated conversations
- Context is gathered fresh on each request (always up-to-date)
- Token usage is tracked for all requests

---

**Ready to use! Just call `POST /ai/chat` from your frontend!** 🎉
