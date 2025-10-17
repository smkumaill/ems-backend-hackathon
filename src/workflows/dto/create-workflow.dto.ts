import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateWorkflowStageDto {
  @ApiProperty({ example: 'Communication initiated' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({
    example: 'Initial contact with vendors to gather information',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 1 })
  @IsOptional()
  order?: number;
}

export class CreateWorkflowDto {
  @ApiProperty({ example: 'Venue Scouting' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({
    example: 'Process for finding and booking the perfect venue',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 'venue-scouting' })
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  category!: string;

  @ApiProperty({ example: true, required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({
    type: [CreateWorkflowStageDto],
    example: [
      { name: 'Communication initiated', order: 1 },
      { name: 'Negotiating with multiple vendors', order: 2 },
      { name: 'Booked', order: 3 },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateWorkflowStageDto)
  stages!: CreateWorkflowStageDto[];
}
