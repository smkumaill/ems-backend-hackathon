# AI Configuration Guide

## Overview
This module provides AI chatbot capabilities with agentic flows for the EMS application.

## Features
- **Conversational AI**: Multi-turn conversations with context awareness
- **Agent Actions**: Automated tasks like email creation, workflow updates, contact search
- **Context Awareness**: Understands email, workflow, contact, and event contexts
- **Tool Calling**: AI can invoke specific tools to perform actions
- **History Management**: Maintains conversation history with pagination

## Setup

### 1. Environment Variables
Add these to your `.env` file:

```env
# AI Provider Configuration
AI_PROVIDER=openai  # Options: openai, anthropic, google
AI_API_KEY=your_api_key_here
AI_MODEL=gpt-4-turbo-preview  # or claude-3-opus-20240229, gemini-pro
AI_TEMPERATURE=0.7
AI_MAX_TOKENS=2000
```

### 2. Run Database Migration
```bash
npx prisma migrate dev --name add_ai_conversations
```

### 3. Generate Prisma Client
```bash
npx prisma generate
```

## Database Schema

### AiConversation
- Stores conversation metadata
- Links to users
- Supports context (EMAIL, WORKFLOW, CONTACT, EVENT, GENERAL)
- Can reference contextId for related entities

### AiMessage
- Stores individual messages in conversations
- Supports USER, ASSISTANT, and SYSTEM roles
- Records tool calls and metadata

## API Endpoints

### Create Conversation
```
POST /ai/conversations
Body: {
  "title": "New conversation",
  "context": "EMAIL",
  "contextId": "email-id-123",
  "metadata": {}
}
```

### Send Message
```
POST /ai/chat
Body: {
  "content": "Help me create an email",
  "conversationId": "optional-conversation-id",
  "enabledActions": ["CREATE_EMAIL", "SEARCH_CONTACTS"],
  "context": { "eventId": "123" },
  "stream": false
}
```

### Get Conversations
```
GET /ai/conversations
```

### Get Conversation History
```
GET /ai/conversations/:id?limit=50&cursor=timestamp
```

### Archive Conversation
```
POST /ai/conversations/:id/archive
```

## Available Agent Actions

1. **CREATE_EMAIL**: Draft and send emails
2. **UPDATE_WORKFLOW**: Modify workflow stages and settings
3. **SEARCH_CONTACTS**: Find and filter contacts
4. **SCHEDULE_EVENT**: Create and manage events
5. **GENERATE_TEMPLATE**: Create email/content templates
6. **ANALYZE_DATA**: Perform data analysis and reporting

## DTOs

### SendMessageDto
- `content`: User message
- `conversationId`: Optional, for continuing conversations
- `enabledActions`: Array of allowed agent actions
- `context`: Additional context data
- `stream`: Enable streaming responses

### AgentResponseDto
- `id`: Message ID
- `content`: AI response text
- `role`: Message role (ASSISTANT)
- `conversationId`: Conversation ID
- `toolCalls`: Array of executed tools
- `suggestedActions`: Suggested next actions
- `metadata`: Additional response data
- `usage`: Token usage statistics

## Integration with AI Providers

The `AiAgentService` is designed to integrate with:
- **OpenAI**: GPT-4, GPT-3.5-turbo
- **Anthropic**: Claude 3 (Opus, Sonnet, Haiku)
- **Google**: Gemini Pro

### TODO: Implement Provider Integration
The current implementation includes placeholder methods. To add real AI:

1. Install provider SDK:
```bash
npm install openai
# or
npm install @anthropic-ai/sdk
# or
npm install @google/generative-ai
```

2. Update `ai-agent.service.ts` to call the actual AI API
3. Implement tool calling/function calling
4. Add streaming support for real-time responses

## Next Steps

1. **Implement AI Provider**: Choose and integrate OpenAI, Claude, or Gemini
2. **Add Tool Implementations**: Complete the tool execution methods
3. **Streaming Support**: Add SSE for streaming responses
4. **Rate Limiting**: Add request throttling
5. **Caching**: Implement response caching for common queries
6. **Analytics**: Track usage and performance metrics

## Example Usage

```typescript
// Create a conversation
const conversation = await aiService.createConversation(userId, {
  title: "Email Campaign Help",
  context: ConversationContext.EMAIL,
});

// Send a message
const response = await aiService.sendMessage(userId, {
  content: "Help me create a follow-up email for venue inquiries",
  conversationId: conversation.id,
  enabledActions: [AgentAction.CREATE_EMAIL, AgentAction.SEARCH_CONTACTS],
  context: { workflowId: "workflow-123" },
});

console.log(response.content); // AI response
console.log(response.toolCalls); // Actions taken
console.log(response.suggestedActions); // Next steps
```
