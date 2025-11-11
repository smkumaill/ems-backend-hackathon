import { IsString, IsOptional, IsEnum, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ConversationContext {
  EMAIL = 'email',
  WORKFLOW = 'workflow',
  CONTACT = 'contact',
  EVENT = 'event',
  GENERAL = 'general',
}

export class CreateConversationDto {
  @ApiProperty({ description: 'Title of the conversation' })
  @IsString()
  title: string;

  @ApiPropertyOptional({
    description: 'Context type for the conversation',
    enum: ConversationContext,
  })
  @IsEnum(ConversationContext)
  @IsOptional()
  context?: ConversationContext;

  @ApiPropertyOptional({
    description: 'Related entity ID (e.g., email ID, workflow ID)',
  })
  @IsString()
  @IsOptional()
  contextId?: string;

  @ApiPropertyOptional({
    description: 'Additional metadata for the conversation',
  })
  @IsObject()
  @IsOptional()
  metadata?: Record<string, any>;
}
