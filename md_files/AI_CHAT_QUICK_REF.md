# 🚀 AI Chat - Quick Reference

## Main Endpoint
```
POST /ai/chat
```

## Minimal Request
```json
{
  "content": "Your message here"
}
```

## Full Request
```json
{
  "content": "Show me my recent emails",
  "conversationId": "conv-123",
  "enabledActions": ["CREATE_EMAIL", "SEARCH_CONTACTS"],
  "context": {}
}
```

## Example cURL
```bash
curl -X POST http://localhost:3000/ai/chat \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"content": "Help me with my events"}'
```

## Frontend Hook
```typescript
import { useState } from 'react';

export function useAIChat() {
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState();

  const sendMessage = async (content) => {
    const response = await fetch('/ai/chat', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ content, conversationId }),
    });

    const data = await response.json();
    setConversationId(data.conversationId);
    setMessages(prev => [...prev, 
      { role: 'user', content },
      { role: 'assistant', content: data.content }
    ]);
    
    return data;
  };

  return { messages, sendMessage };
}
```

## Other Endpoints
```
GET  /ai/conversations          # List all conversations
GET  /ai/conversations/:id      # Get conversation history
POST /ai/conversations          # Create new conversation
POST /ai/conversations/:id/archive  # Archive conversation
```

## What the AI Knows
- Your profile (name, email, org)
- Recent emails (last 5-10)
- Your contacts (last 5-10)
- Your workflows
- Recent events
- Account statistics
- Previous conversation (last 10 messages)

## Configuration
```env
OPENAI_API_KEY=sk-...     # Already set
AI_MODEL=gpt-4-turbo-preview
AI_TEMPERATURE=0.7
AI_MAX_TOKENS=2000
```

## Example Questions
- "Show me my recent emails"
- "Help me draft a follow-up email"
- "List my contacts"
- "What workflows do I have?"
- "Show me my statistics"
- "Help me plan an event"

---
**Full documentation**: `md_files/AI_CHAT_ENDPOINT_GUIDE.md`
