import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Param,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AiService } from './ai.service';
import {
  CreateConversationDto,
  SendMessageDto,
  AgentResponseDto,
  GetConversationHistoryDto,
  ConversationHistoryResponseDto,
} from './dto';
import {
  CreateVoiceSessionDto,
  VoiceSessionResponseDto,
} from './dto/create-voice-session.dto';
import { SubmitVoiceOfferDto } from './dto/submit-voice-offer.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('AI Chatbot')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('conversations')
  @ApiOperation({ summary: 'Create a new conversation' })
  @ApiResponse({
    status: 201,
    description: 'Conversation created successfully',
  })
  async createConversation(
    @Body() createConversationDto: CreateConversationDto,
    @Req() req: any,
  ) {
    return this.aiService.createConversation(
      req.user.id,
      createConversationDto,
    );
  }

  @Post('chat')
  @ApiOperation({ summary: 'Send a message to the AI chatbot' })
  @ApiResponse({
    status: 200,
    description: 'AI response generated successfully',
    type: AgentResponseDto,
  })
  async sendMessage(
    @Body() sendMessageDto: SendMessageDto,
    @Req() req: any,
  ): Promise<AgentResponseDto> {
    return this.aiService.sendMessage(req.user.id, sendMessageDto);
  }

  @Post('chat/live')
  @ApiOperation({ summary: 'Stream a live response from the AI chatbot' })
  @ApiResponse({
    status: 200,
    description: 'SSE stream initialized',
  })
  async streamMessage(
    @Body() sendMessageDto: SendMessageDto,
    @Req() req: any,
    @Res() res: Response,
  ) {
    await this.aiService.streamMessage(req.user.id, sendMessageDto, res);
  }

  @Post('voice/session')
  @ApiOperation({ summary: 'Create a short-lived Gemini Live voice session' })
  @ApiResponse({
    status: 201,
    description: 'Voice session token generated',
  })
  async createVoiceSession(
    @Body() dto: CreateVoiceSessionDto,
    @Req() req: any,
  ): Promise<VoiceSessionResponseDto> {
    return this.aiService.createVoiceSession(req.user.id, dto);
  }

  @Post('voice/session/offer')
  @ApiOperation({ summary: 'Proxy WebRTC SDP offer to Gemini Live' })
  @ApiResponse({ status: 200, description: 'SDP answer returned' })
  async submitVoiceOffer(@Body() dto: SubmitVoiceOfferDto, @Req() req: any) {
    return this.aiService.submitVoiceOffer(req.user.id, dto);
  }

  @Get('conversations')
  @ApiOperation({ summary: 'Get all conversations for the current user' })
  @ApiResponse({
    status: 200,
    description: 'Conversations retrieved successfully',
  })
  async getConversations(@Req() req: any) {
    return this.aiService.getUserConversations(req.user.id);
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Get conversation details with message history' })
  @ApiResponse({
    status: 200,
    description: 'Conversation history retrieved successfully',
    type: ConversationHistoryResponseDto,
  })
  async getConversationHistory(
    @Param('id') conversationId: string,
    @Query() query: GetConversationHistoryDto,
    @Req() req: any,
  ): Promise<ConversationHistoryResponseDto> {
    return this.aiService.getConversationHistory(
      req.user.id,
      conversationId,
      query,
    );
  }

  @Post('conversations/:id/archive')
  @ApiOperation({ summary: 'Archive a conversation' })
  @ApiResponse({
    status: 200,
    description: 'Conversation archived successfully',
  })
  async archiveConversation(
    @Param('id') conversationId: string,
    @Req() req: any,
  ) {
    return this.aiService.archiveConversation(req.user.id, conversationId);
  }

  @Post('events/create')
  @ApiOperation({
    summary: 'Start or continue event creation with AI assistant',
  })
  @ApiResponse({
    status: 200,
    description: 'Event creation response from AI',
    type: AgentResponseDto,
  })
  async createEventWithAI(
    @Body() body: { message: string; conversationId?: string },
    @Req() req: any,
  ): Promise<AgentResponseDto> {
    // Use the chat endpoint with event creation context
    return this.aiService.sendMessage(req.user.id, {
      content: body.message,
      conversationId: body.conversationId,
      context: { intent: 'create_event' },
    });
  }
}
