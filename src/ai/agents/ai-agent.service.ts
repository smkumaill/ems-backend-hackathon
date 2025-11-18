import { Injectable } from '@nestjs/common';
import { AgentAction } from '../dto';
import { ToolCall } from '../dto/agent-response.dto';
import {
  GeminiProvider,
  GeminiChatMessage,
} from '../providers/gemini.provider';
import { ContextService } from '../services/context.service';

interface ConversationHistoryMessage {
  role: string;
  content: string;
}

interface GenerateResponseParams {
  conversationId: string;
  userId: string;
  message: string;
  history: ConversationHistoryMessage[];
  enabledActions?: AgentAction[];
  context?: Record<string, any>;
}

interface AgentResponse {
  content: string;
  toolCalls?: ToolCall[];
  suggestedActions?: AgentAction[];
  metadata?: Record<string, any>;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

@Injectable()
export class AiAgentService {
  constructor(
    private readonly geminiProvider: GeminiProvider,
    private readonly contextService: ContextService,
  ) {}

  async generateResponse(
    params: GenerateResponseParams,
  ): Promise<AgentResponse> {
    const { message, history, userId } = params;

    // Gather user context
    const userContext = await this.contextService.gatherUserContext(userId, {
      includeEmails: true,
      includeWorkflows: true,
      includeContacts: true,
      includeEvents: true,
      emailLimit: 5,
      contactLimit: 5,
    });

    // Build context prompt
    const contextPrompt = this.contextService.buildContextPrompt(userContext);

    // Build system message
    const systemMessage: GeminiChatMessage = {
      role: 'system',
      content: `You are an intelligent assistant for an Event Management System (EMS). Your role is to help users manage their events, contacts, emails, workflows, and tasks efficiently.

${contextPrompt}

Available capabilities:
- Create and send emails
- Manage workflows and automate tasks
- Search and organize contacts
- Schedule events
- Generate email templates
- Analyze data and provide insights

Be helpful, concise, and actionable in your responses. When users ask about their data, reference the context provided above.`,
    };

    // Build conversation history
    const messages: GeminiChatMessage[] = [systemMessage];

    // Add conversation history (last 10 messages)
    history.slice(-10).forEach((msg) => {
      messages.push({
        role: msg.role.toLowerCase() as 'user' | 'assistant' | 'system',
        content: msg.content,
      });
    });

    // Add current user message
    messages.push({
      role: 'user',
      content: message,
    });

    // Generate response using Gemini
    const aiResponse = await this.geminiProvider.generateChatCompletion(
      messages,
      {
        temperature: 0.7,
        maxTokens: 1500,
      },
    );

    // Analyze message for suggested actions
    const suggestedActions = this.getSuggestedActions(message);

    return {
      content: aiResponse.content,
      toolCalls: aiResponse.toolCalls as ToolCall[],
      suggestedActions,
      metadata: { userContext: userContext.stats },
      usage: aiResponse.usage,
    };
  }

  async streamResponse(params: GenerateResponseParams): Promise<{
    stream: AsyncGenerator<string>;
    finalResponse: Promise<AgentResponse>;
  }> {
    const { message, history, userId } = params;

    const userContext = await this.contextService.gatherUserContext(userId, {
      includeEmails: true,
      includeWorkflows: true,
      includeContacts: true,
      includeEvents: true,
      emailLimit: 5,
      contactLimit: 5,
    });

    const contextPrompt = this.contextService.buildContextPrompt(userContext);

    const systemMessage: GeminiChatMessage = {
      role: 'system',
      content: `You are an intelligent assistant for an Event Management System (EMS). Your role is to help users manage their events, contacts, emails, workflows, and tasks efficiently.

${contextPrompt}

Available capabilities:
- Create and send emails
- Manage workflows and automate tasks
- Search and organize contacts
- Schedule events
- Generate email templates
- Analyze data and provide insights

Be helpful, concise, and actionable in your responses. When users ask about their data, reference the context provided above.`,
    };

    const messages: GeminiChatMessage[] = [systemMessage];

    history.slice(-10).forEach((msg) => {
      messages.push({
        role: msg.role.toLowerCase() as 'user' | 'assistant' | 'system',
        content: msg.content,
      });
    });

    messages.push({
      role: 'user',
      content: message,
    });

    const { stream, finalResponse } =
      await this.geminiProvider.streamChatCompletion(messages, {
        temperature: 0.7,
        maxTokens: 1500,
      });

    const suggestedActions = this.getSuggestedActions(message);

    const finalAgentResponse = finalResponse.then((aiResponse) => ({
      content: aiResponse.content,
      toolCalls: aiResponse.toolCalls as ToolCall[],
      suggestedActions,
      metadata: { userContext: userContext.stats },
      usage: aiResponse.usage,
    }));

    return {
      stream,
      finalResponse: finalAgentResponse,
    };
  }

  private getSuggestedActions(message: string): AgentAction[] {
    const suggestions: AgentAction[] = [];
    const lowerMessage = message.toLowerCase();

    if (lowerMessage.includes('email')) {
      suggestions.push(AgentAction.CREATE_EMAIL);
    }
    if (lowerMessage.includes('workflow')) {
      suggestions.push(AgentAction.UPDATE_WORKFLOW);
    }
    if (lowerMessage.includes('contact')) {
      suggestions.push(AgentAction.SEARCH_CONTACTS);
    }
    if (lowerMessage.includes('event') || lowerMessage.includes('schedule')) {
      suggestions.push(AgentAction.SCHEDULE_EVENT);
    }
    if (lowerMessage.includes('template')) {
      suggestions.push(AgentAction.GENERATE_TEMPLATE);
    }

    return suggestions;
  }

  // Tool execution methods
  async executeTool(
    toolName: string,
    args: Record<string, any>,
    userId: string,
  ): Promise<ToolCall> {
    try {
      switch (toolName) {
        case 'create_email':
          return await this.createEmail(args, userId);
        case 'search_contacts':
          return await this.searchContacts(args, userId);
        case 'update_workflow':
          return await this.updateWorkflow(args, userId);
        case 'schedule_event':
          return await this.scheduleEvent(args, userId);
        case 'generate_template':
          return await this.generateTemplate(args, userId);
        case 'analyze_data':
          return await this.analyzeData(args, userId);
        default:
          throw new Error(`Unknown tool: ${toolName}`);
      }
    } catch (error) {
      return {
        name: toolName,
        arguments: args,
        success: false,
        error:
          error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  // Placeholder tool implementations
  private createEmail(
    args: Record<string, any>,
    userId: string,
  ): Promise<ToolCall> {
    void userId;
    // TODO: Implement email creation
    return Promise.resolve({
      name: 'create_email',
      arguments: args,
      success: true,
      result: { message: 'Email creation not yet implemented' },
    });
  }

  private searchContacts(
    args: Record<string, any>,
    userId: string,
  ): Promise<ToolCall> {
    void userId;
    // TODO: Implement contact search
    return Promise.resolve({
      name: 'search_contacts',
      arguments: args,
      success: true,
      result: { message: 'Contact search not yet implemented' },
    });
  }

  private updateWorkflow(
    args: Record<string, any>,
    userId: string,
  ): Promise<ToolCall> {
    void userId;
    // TODO: Implement workflow update
    return Promise.resolve({
      name: 'update_workflow',
      arguments: args,
      success: true,
      result: { message: 'Workflow update not yet implemented' },
    });
  }

  private scheduleEvent(
    args: Record<string, any>,
    userId: string,
  ): Promise<ToolCall> {
    void userId;
    // TODO: Implement event scheduling
    return Promise.resolve({
      name: 'schedule_event',
      arguments: args,
      success: true,
      result: { message: 'Event scheduling not yet implemented' },
    });
  }

  private generateTemplate(
    args: Record<string, any>,
    userId: string,
  ): Promise<ToolCall> {
    void userId;
    // TODO: Implement template generation
    return Promise.resolve({
      name: 'generate_template',
      arguments: args,
      success: true,
      result: { message: 'Template generation not yet implemented' },
    });
  }

  private analyzeData(
    args: Record<string, any>,
    userId: string,
  ): Promise<ToolCall> {
    void userId;
    // TODO: Implement data analysis
    return Promise.resolve({
      name: 'analyze_data',
      arguments: args,
      success: true,
      result: { message: 'Data analysis not yet implemented' },
    });
  }
}
