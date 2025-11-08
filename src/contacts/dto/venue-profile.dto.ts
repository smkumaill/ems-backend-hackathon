import {
  IsOptional,
  IsInt,
  Min,
  IsArray,
  IsString,
  IsBoolean,
  IsNumber,
  IsDateString,
  IsObject,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class VenueProfileInputDto {
  @ApiPropertyOptional({
    description: 'Maximum seating capacity the contact can support',
    example: 300,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  seatingCapacity?: number;

  @ApiPropertyOptional({
    description: 'Alias for seatingCapacity if provided as maxCapacity',
    example: 300,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxCapacity?: number;

  @ApiPropertyOptional({
    description: 'Supported catering styles',
    example: ['buffet', 'plated'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cateringOptions?: string[];

  @ApiPropertyOptional({
    description: 'Venue type classification',
    example: 'indoor',
  })
  @IsOptional()
  @IsString()
  venueType?: string;

  @ApiPropertyOptional({
    description: 'Available parking spaces',
    example: 120,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  parkingSpaces?: number;

  @ApiPropertyOptional({
    description: 'Indicates if a stage or performance area is available',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  hasStage?: boolean;

  @ApiPropertyOptional({
    description: 'Indicates if A/V equipment is available',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  hasAvEquipment?: boolean;

  @ApiPropertyOptional({
    description: 'Typical price per person in USD',
    example: 95.5,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  pricePerPerson?: number;

  @ApiPropertyOptional({
    description: 'Earliest available date (ISO string)',
    example: '2025-05-20',
  })
  @IsOptional()
  @IsDateString()
  availableDate?: string;

  @ApiPropertyOptional({
    description: 'Additional notes about the contact offering',
    example: 'Riverside ballroom with skyline views',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Structured amenities metadata',
    example: { hasWifi: true, breakoutRooms: 4 },
  })
  @IsOptional()
  @IsObject()
  amenities?: Record<string, any>;
}
