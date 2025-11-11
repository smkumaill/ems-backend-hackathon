import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MessageRole, AgentAction } from './send-message.dto';

export class ToolCall {
  @ApiProperty({ description: 'Name of the tool being called' })
  name: string;

  @ApiProperty({ description: 'Arguments for the tool' })
  arguments: Record<string, any>;

  @ApiPropertyOptional({ description: 'Result of the tool execution' })
  result?: any;

  @ApiProperty({ description: 'Whether the tool call was successful' })
  success: boolean;

  @ApiPropertyOptional({ description: 'Error message if tool call failed' })
  error?: string;
}

export class AgentResponseDto {
  @ApiProperty({ description: 'Unique message ID' })
  id: string;

  @ApiProperty({ description: 'The AI-generated response content' })
  content: string;

  @ApiProperty({ description: 'Role of the message sender', enum: MessageRole })
  role: MessageRole;

  @ApiProperty({ description: 'Conversation ID' })
  conversationId: string;

  @ApiPropertyOptional({
    description: 'Actions performed by the agent',
    type: [ToolCall],
  })
  toolCalls?: ToolCall[];

  @ApiPropertyOptional({
    description: 'Suggested follow-up actions',
    enum: AgentAction,
    isArray: true,
  })
  suggestedActions?: AgentAction[];

  @ApiPropertyOptional({
    description: 'Additional metadata about the response',
  })
  metadata?: Record<string, any>;

  @ApiProperty({ description: 'Timestamp of the message' })
  timestamp: Date;

  @ApiPropertyOptional({ description: 'Token usage information' })
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };

  @ApiPropertyOptional({
    description:
      'Indicates if the information gathering process is complete (for multi-step flows like event creation)',
  })
  isComplete?: boolean;

  @ApiPropertyOptional({
    description:
      'List of fields that are still missing (for information gathering flows)',
    type: [String],
  })
  missingFields?: string[];

  @ApiPropertyOptional({
    description:
      'Percentage of information gathered (0-100) for multi-step flows',
    minimum: 0,
    maximum: 100,
  })
  informationCompletion?: number;

  @ApiPropertyOptional({
    description:
      'The ID of the created event (for event creation flows when complete)',
  })
  eventId?: string;
}
