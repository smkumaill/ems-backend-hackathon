import { ConversationContext, MessageRole, AgentAction } from '../dto';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  toolCalls?: any;
  metadata?: any;
  createdAt: Date;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  context?: ConversationContext;
  contextId?: string;
  metadata?: any;
  messages?: Message[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentContext {
  userId: string;
  conversationId: string;
  organizationId?: string;
  workflowId?: string;
  emailId?: string;
  contactId?: string;
  eventId?: string;
  [key: string]: any;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required: string[];
  };
}

export interface AgentCapability {
  action: AgentAction;
  enabled: boolean;
  tools: ToolDefinition[];
}

export interface AIProvider {
  name: 'openai' | 'anthropic' | 'google';
  generateResponse(
    messages: Array<{ role: string; content: string }>,
    tools?: ToolDefinition[],
  ): Promise<{
    content: string;
    toolCalls?: any[];
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
  }>;
}
