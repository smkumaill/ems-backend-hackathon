import { IsString, IsUUID, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendPersonalizedEmailDto {
  @ApiProperty({
    description: 'Task ID to get the email template from',
    example: 'abc-123-def-456',
  })
  @IsUUID()
  taskId: string;

  @ApiProperty({
    description: 'Vendor ID to send the email to',
    example: 'vendor-uuid-123',
  })
  @IsUUID()
  vendorId: string;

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
    description: 'Additional context for personalization',
    example: { senderName: 'John Doe', senderCompany: 'Event Corp' },
  })
  @IsOptional()
  @IsObject()
  additionalContext?: Record<string, any>;
}
