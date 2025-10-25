import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateFeedbackDto {
  @ApiProperty({
    description: 'Feedback message provided by the user',
    example: 'It would be great to have dark mode support.',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  message!: string;

  @ApiPropertyOptional({
    description: 'Optional rating on a 1-5 scale',
    minimum: 1,
    maximum: 5,
    example: 4,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({
    description: 'Category for the feedback (e.g. feature-request, bug, ux)',
    example: 'feature-request',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description: 'Context describing where in the app the feedback originated',
    example: 'tasks/list view',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  context?: string;

  @ApiPropertyOptional({
    description: 'Contact email in case the team needs to follow up',
    example: 'user@example.com',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @ApiPropertyOptional({
    description: 'Additional structured metadata to capture client state',
    type: 'object',
    additionalProperties: true,
    example: { currentStep: 'workflow-stage-3' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
