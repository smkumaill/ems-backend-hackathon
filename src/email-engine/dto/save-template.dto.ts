import { IsString, IsUUID, IsArray, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SaveTemplateDto {
  @ApiProperty({
    description: 'The task ID to associate the template with',
    example: 'abc-123-def-456',
  })
  @IsUUID()
  taskId: string;

  @ApiProperty({
    description: 'Template type (venue-inquiry, follow-up, etc.)',
    example: 'venue-inquiry',
  })
  @IsString()
  templateType: string;

  @ApiProperty({
    description: 'Subject template with placeholders',
    example: 'Inquiry for Award Ceremony - Palm Jumeirah',
  })
  @IsString()
  subjectTemplate: string;

  @ApiProperty({
    description: 'Body template with placeholders',
    example: 'Dear {{RECIPIENT_NAME}}...',
  })
  @IsString()
  bodyTemplate: string;

  @ApiProperty({
    description: 'Signature template with placeholders',
    example: '{{SENDER_NAME}}\n{{SENDER_COMPANY}}',
    required: false,
  })
  @IsOptional()
  @IsString()
  signatureTemplate?: string;

  @ApiProperty({
    description: 'Array of placeholder names used in the template',
    example: ['RECIPIENT_NAME', 'RECIPIENT_COMPANY', 'SENDER_NAME'],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  placeholders: string[];

  @ApiProperty({
    description: 'Instructions for using the template',
    example: [
      'Replace {{RECIPIENT_NAME}} with the vendor name',
      'Ensure all event details are correct',
    ],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  instructions: string[];

  @ApiProperty({
    description: 'Recommended tone for the template',
    example: 'professional',
  })
  @IsString()
  tone: string;
}
