import { IsString, IsOptional, IsArray, IsEnum, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system',
}

export enum AgentAction {
  CREATE_EMAIL = 'create_email',
  UPDATE_WORKFLOW = 'update_workflow',
  SEARCH_CONTACTS = 'search_contacts',
  SCHEDULE_EVENT = 'schedule_event',
  GENERATE_TEMPLATE = 'generate_template',
  ANALYZE_DATA = 'analyze_data',
}

export class SendMessageDto {
  @ApiProperty({ description: 'The message content from the user' })
  @IsString()
  content: string;

  @ApiPropertyOptional({
    description: 'Conversation ID to continue existing conversation',
  })
  @IsString()
  @IsOptional()
  conversationId?: string;

  @ApiPropertyOptional({
    description: 'Specific agent actions to enable',
    enum: AgentAction,
    isArray: true,
  })
  @IsArray()
  @IsEnum(AgentAction, { each: true })
  @IsOptional()
  enabledActions?: AgentAction[];

  @ApiPropertyOptional({
    description: 'Additional context for the agent',
  })
  @IsObject()
  @IsOptional()
  context?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Whether to stream the response',
  })
  @IsOptional()
  stream?: boolean;
}
