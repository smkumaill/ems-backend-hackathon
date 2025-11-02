import {
  IsString,
  IsOptional,
  IsNumber,
  IsEmail,
  IsEnum,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVendorDto {
  @ApiProperty({
    description: 'Vendor name',
    example: 'Southern Food & Catering Services',
  })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Category', example: 'Caterer' })
  @IsString()
  category: string;

  @ApiPropertyOptional({ description: 'Address' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ description: 'Website' })
  @IsString()
  @IsOptional()
  website?: string;

  @ApiPropertyOptional({ description: 'Phone' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ description: 'Email' })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ description: 'Star rating', example: 4.5 })
  @IsNumber()
  @IsOptional()
  stars?: number;

  @ApiPropertyOptional({ description: 'Number of reviews', example: 120 })
  @IsNumber()
  @IsOptional()
  reviews?: number;

  @ApiPropertyOptional({
    description: 'Type',
    enum: ['vendor', 'personal'],
    example: 'vendor',
  })
  @IsEnum(['vendor', 'personal'])
  @IsOptional()
  type?: string;
}
