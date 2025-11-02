import { IsString, IsOptional, IsEnum, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum TemplateType {
  VENUE_INQUIRY = 'venue-inquiry',
  ATTENDEE_INVITATION = 'attendee-invitation',
  FOLLOW_UP = 'follow-up',
  NEGOTIATION = 'negotiation',
  FINAL_CONFIRMATION = 'final-confirmation',
}

export class GenerateTemplateDto {
  @ApiProperty({
    enum: TemplateType,
    description: 'Type of email template to generate',
  })
  @IsEnum(TemplateType)
  templateType: TemplateType;

  @ApiProperty({ description: 'Event ID for context', required: false })
  @IsOptional()
  @IsUUID()
  eventId?: string;

  @ApiProperty({ description: 'Task ID for context', required: false })
  @IsOptional()
  @IsUUID()
  taskId?: string;

  @ApiProperty({
    description: 'Additional context for template generation',
    required: false,
  })
  @IsOptional()
  additionalContext?: Record<string, any>;

  @ApiProperty({
    description: 'Current user ID to personalize signature',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  userId?: string;
}
