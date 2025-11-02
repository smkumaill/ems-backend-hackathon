import {
  IsString,
  IsUUID,
  IsArray,
  IsOptional,
  IsObject,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendBulkEmailsDto {
  @ApiProperty({
    description: 'Task ID to get the email template and vendors from',
    example: 'abc-123-def-456',
  })
  @IsUUID()
  taskId: string;

  @ApiProperty({
    description: 'Array of vendor IDs to send emails to',
    example: ['vendor-uuid-1', 'vendor-uuid-2'],
    type: [String],
  })
  @IsArray()
  @IsUUID('4', { each: true })
  vendorIds: string[];

  @ApiProperty({
    description: 'Email template content (subject and body)',
    example: {
      subject: 'Venue Inquiry for {{EVENT_NAME}}',
      body: 'Dear {{RECIPIENT_NAME}}, we are looking for...',
      signature: 'Best regards, {{SENDER_NAME}}',
    },
  })
  @IsObject()
  template: {
    subject: string;
    body: string;
    signature?: string;
  };

  @ApiPropertyOptional({
    description:
      'Additional context for personalization (applies to all emails)',
    example: { senderName: 'John Doe', senderCompany: 'Event Corp' },
  })
  @IsOptional()
  @IsObject()
  additionalContext?: Record<string, any>;
}
