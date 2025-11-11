import { IsString, IsOptional, IsInt, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class GetConversationHistoryDto {
  @ApiPropertyOptional({ description: 'Number of messages to retrieve', default: 50 })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  @IsOptional()
  limit?: number = 50;

  @ApiPropertyOptional({ description: 'Cursor for pagination' })
  @IsString()
  @IsOptional()
  cursor?: string;
}

export class ConversationMessageDto {
  @ApiPropertyOptional({ description: 'Message ID' })
  id: string;

  @ApiPropertyOptional({ description: 'Message content' })
  content: string;

  @ApiPropertyOptional({ description: 'Message role' })
  role: string;

  @ApiPropertyOptional({ description: 'Message timestamp' })
  timestamp: Date;

  @ApiPropertyOptional({ description: 'Tool calls made' })
  toolCalls?: any[];
}

export class ConversationHistoryResponseDto {
  @ApiPropertyOptional({ description: 'Conversation ID' })
  conversationId: string;

  @ApiPropertyOptional({ description: 'Conversation title' })
  title: string;

  @ApiPropertyOptional({ description: 'Array of messages', type: [ConversationMessageDto] })
  messages: ConversationMessageDto[];

  @ApiPropertyOptional({ description: 'Next cursor for pagination' })
  nextCursor?: string;

  @ApiPropertyOptional({ description: 'Whether there are more messages' })
  hasMore: boolean;
}
