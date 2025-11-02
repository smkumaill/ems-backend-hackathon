import {
  IsString,
  IsOptional,
  IsDateString,
  IsArray,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTaskDto {
  @ApiProperty({ description: 'Task name', example: 'Venue Scouting' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'Task type', example: 'venue-scouting' })
  @IsString()
  @IsOptional()
  type?: string;

  @ApiPropertyOptional({ description: 'Workflow ID' })
  @IsUUID()
  @IsOptional()
  workflowId?: string;

  @ApiPropertyOptional({
    description: 'Decision date',
    example: '2025-01-20T00:00:00Z',
  })
  @IsDateString()
  @IsOptional()
  decisionDate?: string;

  @ApiPropertyOptional({ description: 'Decision time', example: '14:00' })
  @IsString()
  @IsOptional()
  decisionTime?: string;

  @ApiPropertyOptional({ description: 'Budget', example: '50000' })
  @IsString()
  @IsOptional()
  budget?: string;

  @ApiPropertyOptional({ description: 'Food catering preferences' })
  @IsString()
  @IsOptional()
  foodCateringPreferences?: string;

  @ApiPropertyOptional({ description: 'Additional details' })
  @IsString()
  @IsOptional()
  additionalDetails?: string;

  @ApiPropertyOptional({ description: 'Email template for this task' })
  @IsString()
  @IsOptional()
  emailTemplate?: string;

  @ApiProperty({ description: 'Event ID' })
  @IsUUID()
  eventId: string;

  @ApiPropertyOptional({ description: 'Contact IDs', type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  @IsOptional()
  contactIds?: string[];

  @ApiPropertyOptional({
    description:
      'User ID whose Gmail account should send the email (falls back to event owner if omitted)',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @IsString()
  @IsOptional()
  userId?: string;
}
