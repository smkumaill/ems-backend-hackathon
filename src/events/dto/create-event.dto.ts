import {
  IsString,
  IsOptional,
  IsDateString,
  IsInt,
  IsArray,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEventDto {
  @ApiProperty({
    description: 'Event name',
    example: 'Award Ceremony - Palm Jumeirah',
  })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Event date', example: '2025-12-25T00:00:00Z' })
  @IsDateString()
  eventDate: string;

  @ApiPropertyOptional({ description: 'Start time', example: '09:00' })
  @IsString()
  @IsOptional()
  startTime?: string;

  @ApiPropertyOptional({ description: 'End time', example: '18:00' })
  @IsString()
  @IsOptional()
  endTime?: string;

  @ApiPropertyOptional({ description: 'City', example: 'Dubai' })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiPropertyOptional({
    description: 'Venue',
    example: 'Palm Jumeirah Convention Center',
  })
  @IsString()
  @IsOptional()
  venue?: string;

  @ApiPropertyOptional({ description: 'Number of attendees', example: 250 })
  @IsInt()
  @IsOptional()
  attendeeCount?: number;

  @ApiPropertyOptional({
    description: 'Event details',
    example: 'Annual award ceremony',
  })
  @IsString()
  @IsOptional()
  details?: string;
}
