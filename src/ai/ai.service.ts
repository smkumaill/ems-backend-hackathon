import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateConversationDto,
  SendMessageDto,
  AgentResponseDto,
  GetConversationHistoryDto,
  ConversationHistoryResponseDto,
  MessageRole,
} from './dto';
import { AiAgentService } from './agents/ai-agent.service';
import { EventCreationAgent, EventCreationData } from './agents/event-creation.agent';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentService: AiAgentService,
    private readonly eventCreationAgent: EventCreationAgent,
  ) {}

  async createConversation(
    userId: string,
    createConversationDto: CreateConversationDto,
  ) {
    // Map DTO context to Prisma enum (lowercase to uppercase)
    const contextMap = {
      email: 'EMAIL',
      workflow: 'WORKFLOW',
      contact: 'CONTACT',
      event: 'EVENT',
      general: 'GENERAL',
    };

    const conversation = await this.prisma.aiConversation.create({
      data: {
        userId,
        title: createConversationDto.title,
        context: createConversationDto.context 
          ? contextMap[createConversationDto.context] as any
          : undefined,
        contextId: createConversationDto.contextId,
        metadata: createConversationDto.metadata || {},
      },
    });

    return conversation;
  }

  async sendMessage(
    userId: string,
    sendMessageDto: SendMessageDto,
  ): Promise<AgentResponseDto> {
    let conversation;

    // Create or get conversation
    if (sendMessageDto.conversationId) {
      conversation = await this.prisma.aiConversation.findUnique({
        where: { id: sendMessageDto.conversationId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      if (!conversation) {
        throw new NotFoundException('Conversation not found');
      }

      if (conversation.userId !== userId) {
        throw new ForbiddenException('Access denied to this conversation');
      }
    } else {
      // Auto-create conversation
      conversation = await this.prisma.aiConversation.create({
        data: {
          userId,
          title: sendMessageDto.content.substring(0, 50) + '...',
          metadata: {},
        },
        include: { messages: true },
      });
    }

    // Save user message
    await this.prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'USER' as any,
        content: sendMessageDto.content,
        metadata: sendMessageDto.context || {},
      },
    });

    // Check if this is an event creation flow
    const isEventCreation = 
      conversation.context === 'EVENT' || 
      sendMessageDto.context?.intent === 'create_event' ||
      conversation.metadata?.['intent'] === 'create_event';

    let aiResponse;
    let eventCreated = false;

    if (isEventCreation) {
      // Use event creation agent
      const currentEventData = (conversation.metadata?.['eventData'] || {}) as EventCreationData;
      
      // Extract and validate event data
      const validation = await this.eventCreationAgent.extractEventData(
        sendMessageDto.content,
        conversation.messages.map(m => ({
          role: m.role.toLowerCase(),
          content: m.content,
        })),
        currentEventData,
      );

      // Update conversation with latest event data
      await this.prisma.aiConversation.update({
        where: { id: conversation.id },
        data: {
          metadata: {
            ...(conversation.metadata as any),
            intent: 'create_event',
            eventData: validation.extractedData,
          },
          context: 'EVENT',
        },
      });

      if (validation.isComplete) {
        // All required fields collected - create the event
        const event = await this.eventCreationAgent.createEvent(
          userId,
          validation.extractedData,
        );

        const summary = this.eventCreationAgent.generateEventSummary(validation.extractedData);
        
        aiResponse = {
          content: `Perfect! I've gathered all the information needed. Here's what I have:\n\n${summary}\n\nYour event has been created successfully! 🎉\n\nEvent ID: ${event.id}\n\nWould you like to do anything else with this event?`,
          toolCalls: [{
            name: 'create_event',
            arguments: validation.extractedData,
            success: true,
            result: { eventId: event.id },
          }],
          suggestedActions: [],
          metadata: { 
            event, 
            eventData: validation.extractedData,
            isComplete: true,
            eventCreated: true,
            informationCompletion: 100,
            eventId: event.id, // Add to metadata as well
          },
          usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        };

        eventCreated = true;
      } else {
        // Still collecting information
        const summary = Object.entries(validation.extractedData)
          .filter(([_, value]) => value)
          .map(([key, value]) => `✓ ${key}: ${value}`)
          .join('\n');

        const progressMessage = summary 
          ? `Great! Here's what I have so far:\n\n${summary}\n\n` 
          : '';

        // Calculate percentage: 9 required fields total
        const totalRequiredFields = 9;
        const collectedFields = totalRequiredFields - validation.missingFields.length;
        const informationCompletion = Math.round((collectedFields / totalRequiredFields) * 100);

        aiResponse = {
          content: `${progressMessage}${validation.nextQuestion}`,
          toolCalls: [],
          suggestedActions: [],
          metadata: { 
            eventData: validation.extractedData,
            missingFields: validation.missingFields,
            isComplete: false,
            informationCompletion,
          },
          usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        };
      }
    } else {
      // Regular AI response using the agent service
      aiResponse = await this.agentService.generateResponse({
        conversationId: conversation.id,
        userId,
        message: sendMessageDto.content,
        history: conversation.messages,
        enabledActions: sendMessageDto.enabledActions,
        context: sendMessageDto.context,
      });
    }

    // Save assistant message
    const assistantMessage = await this.prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'ASSISTANT' as any,
        content: aiResponse.content,
        toolCalls: (aiResponse.toolCalls || []) as any,
        metadata: {
          usage: aiResponse.usage,
          suggestedActions: aiResponse.suggestedActions,
          ...(eventCreated && { eventCreated: true }),
          ...(aiResponse.metadata?.isComplete !== undefined && { 
            isComplete: aiResponse.metadata.isComplete 
          }),
          ...(aiResponse.metadata?.missingFields && { 
            missingFields: aiResponse.metadata.missingFields 
          }),
        },
      },
    });

    return {
      id: assistantMessage.id,
      content: aiResponse.content,
      role: MessageRole.ASSISTANT,
      conversationId: conversation.id,
      toolCalls: aiResponse.toolCalls,
      suggestedActions: aiResponse.suggestedActions,
      metadata: aiResponse.metadata,
      timestamp: assistantMessage.createdAt,
      usage: aiResponse.usage,
      isComplete: aiResponse.metadata?.isComplete || false,
      missingFields: aiResponse.metadata?.missingFields || [],
      informationCompletion: aiResponse.metadata?.informationCompletion,
      eventId: aiResponse.metadata?.eventId, // Add eventId at top level
    };
  }

  async getUserConversations(userId: string) {
    const conversations = await this.prisma.aiConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: { messages: true },
        },
      },
    });

    return conversations.map((conv) => ({
      id: conv.id,
      title: conv.title,
      context: conv.context,
      contextId: conv.contextId,
      lastMessage: conv.messages[0]?.content || null,
      messageCount: conv._count.messages,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
    }));
  }

  async getConversationHistory(
    userId: string,
    conversationId: string,
    query: GetConversationHistoryDto,
  ): Promise<ConversationHistoryResponseDto> {
    const conversation = await this.prisma.aiConversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (conversation.userId !== userId) {
      throw new ForbiddenException('Access denied to this conversation');
    }

    const limit = query.limit || 50;
    const messages = await this.prisma.aiMessage.findMany({
      where: {
        conversationId,
        ...(query.cursor && {
          createdAt: { lt: new Date(query.cursor) },
        }),
      },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    });

    const hasMore = messages.length > limit;
    const messageList = hasMore ? messages.slice(0, -1) : messages;

    return {
      conversationId,
      title: conversation.title,
      messages: messageList.reverse().map((msg) => ({
        id: msg.id,
        content: msg.content,
        role: msg.role,
        timestamp: msg.createdAt,
        toolCalls: msg.toolCalls as any,
      })),
      nextCursor: hasMore
        ? messages[messages.length - 1].createdAt.toISOString()
        : undefined,
      hasMore,
    };
  }

  async archiveConversation(userId: string, conversationId: string) {
    const conversation = await this.prisma.aiConversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (conversation.userId !== userId) {
      throw new ForbiddenException('Access denied to this conversation');
    }

    // For now, we'll just update metadata to mark as archived
    // You can add an 'archived' field to the schema later if needed
    await this.prisma.aiConversation.update({
      where: { id: conversationId },
      data: {
        metadata: {
          ...(conversation.metadata as object),
          archived: true,
          archivedAt: new Date().toISOString(),
        },
      },
    });

    return { success: true, message: 'Conversation archived successfully' };
  }
}
