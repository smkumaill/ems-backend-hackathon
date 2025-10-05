import { IsString, IsOptional, IsEnum, IsUUID, IsObject } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum EmailStage {
  INITIAL_INQUIRY = 'initial-inquiry',
  FOLLOW_UP = 'follow-up',
  NEGOTIATION = 'negotiation',
  FINAL_CONFIRMATION = 'final-confirmation',
}

export enum RecipientType {
  VENDOR = 'vendor',
  ATTENDEE = 'attendee',
}

export class GenerateEmailDto {
  @ApiProperty({ description: 'Workflow ID' })
  @IsUUID()
  workflowId: string;

  @ApiProperty({ enum: RecipientType, description: 'Type of recipient' })
  @IsEnum(RecipientType)
  recipientType: RecipientType;

  @ApiProperty({ description: 'Recipient ID (vendor or attendee ID)' })
  @IsUUID()
  recipientId: string;

  @ApiProperty({ enum: EmailStage, description: 'Stage of communication' })
  @IsEnum(EmailStage)
  stage: EmailStage;

  @ApiProperty({ description: 'Additional context for email generation', required: false })
  @IsOptional()
  @IsObject()
  context?: Record<string, any>;

  @ApiProperty({ description: 'Parent email ID for threading', required: false })
  @IsOptional()
  @IsUUID()
  parentEmailId?: string;
}
