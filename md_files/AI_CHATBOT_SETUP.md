# AI Chatbot Module - Quick Start

## ✅ What's Been Created

### 1. Module Structure
```
src/ai/
├── agents/
│   └── ai-agent.service.ts      # AI agent logic and tool execution
├── config/
│   └── ai.config.ts             # AI provider configuration
├── dto/
│   ├── create-conversation.dto.ts
│   ├── send-message.dto.ts
│   ├── agent-response.dto.ts
│   ├── conversation-history.dto.ts
│   └── index.ts
├── types/
│   └── ai.types.ts              # TypeScript interfaces
├── ai.controller.ts             # REST API endpoints
├── ai.service.ts                # Business logic
├── ai.module.ts                 # NestJS module
├── .env.example                 # Environment variables template
└── README.md                    # Detailed documentation
```

### 2. Database Schema
Added to `prisma/schema.prisma`:
- **AiConversation**: Stores conversation metadata
- **AiMessage**: Stores individual messages
- **Enums**: ConversationContext, MessageRole

### 3. API Endpoints
- `POST /ai/conversations` - Create new conversation
- `POST /ai/chat` - Send message and get AI response
- `GET /ai/conversations` - List user's conversations
- `GET /ai/conversations/:id` - Get conversation history
- `POST /ai/conversations/:id/archive` - Archive conversation

### 4. Features
✅ Multi-turn conversations with history
✅ Context-aware (Email, Workflow, Contact, Event, General)
✅ Agent actions (CREATE_EMAIL, UPDATE_WORKFLOW, etc.)
✅ Tool calling framework
✅ Pagination support
✅ Token usage tracking
✅ Swagger/OpenAPI documentation

## 🚀 Next Steps

### 1. Run Database Migration
```bash
npx prisma migrate dev --name add_ai_conversations
npx prisma generate
```

### 2. Add Environment Variables
Add to your `.env`:
```env
AI_PROVIDER=openai
AI_API_KEY=your_api_key_here
AI_MODEL=gpt-4-turbo-preview
AI_TEMPERATURE=0.7
AI_MAX_TOKENS=2000
```

### 3. Install AI Provider SDK (Choose One)
```bash
# For OpenAI
npm install openai

# For Anthropic Claude
npm install @anthropic-ai/sdk

# For Google Gemini
npm install @google/generative-ai
```

### 4. Implement AI Provider Integration
Update `src/ai/agents/ai-agent.service.ts` to integrate with your chosen AI provider.

## 📝 Usage Example

```typescript
// Send a message
const response = await fetch('/ai/chat', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_JWT_TOKEN',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    content: "Help me create a follow-up email for venue inquiries",
    enabledActions: ["CREATE_EMAIL", "SEARCH_CONTACTS"],
    context: { workflowId: "workflow-123" }
  })
});

const data = await response.json();
console.log(data.content); // AI response
console.log(data.toolCalls); // Actions taken
console.log(data.suggestedActions); // Next steps
```

## 🎯 Agent Actions Available

1. **CREATE_EMAIL** - Draft and send emails
2. **UPDATE_WORKFLOW** - Modify workflow stages
3. **SEARCH_CONTACTS** - Find contacts
4. **SCHEDULE_EVENT** - Create events
5. **GENERATE_TEMPLATE** - Create templates
6. **ANALYZE_DATA** - Analyze data

## 🔧 Integration Points

The AI module is ready to integrate with:
- Email Engine (for email operations)
- Workflows (for workflow updates)
- Contacts (for contact management)
- Events (for scheduling)
- Gmail (for email context)

## 📊 Database Models

### AiConversation
- Links to User
- Supports context types (EMAIL, WORKFLOW, etc.)
- Stores metadata
- Relations to messages

### AiMessage
- Stores message content
- Records tool calls
- Tracks token usage
- Supports USER, ASSISTANT, SYSTEM roles

## 🎨 Frontend Integration Tips

1. **WebSocket/SSE**: Add streaming support for real-time responses
2. **Message UI**: Display tool calls and suggested actions
3. **Context**: Pass relevant IDs (emailId, workflowId) in context
4. **Error Handling**: Handle rate limits and API errors gracefully

## 🔒 Security

- JWT authentication required for all endpoints
- User can only access their own conversations
- Rate limiting recommended (add in production)

## 📚 Additional Resources

See `src/ai/README.md` for complete documentation including:
- Detailed API reference
- Tool implementation guide
- Provider integration examples
- Advanced configuration options
