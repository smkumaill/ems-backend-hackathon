import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class MatchPreviewFiltersDto {
  @IsOptional()
  @IsString()
  contactType?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  minStars?: number;

  @IsOptional()
  @IsString()
  orderBy?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  orderDirection?: 'asc' | 'desc';

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  limit?: number;
}

export class MatchPreviewRequirementsDto {
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  seatingCapacity?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cateringOptions?: string[];

  @IsOptional()
  @IsString()
  venueType?: string;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  parkingSpaces?: number;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  hasStage?: boolean;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  hasAvEquipment?: boolean;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  requestedPricePerPerson?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  budgetPerGuest?: number;

  @IsOptional()
  @IsDateString()
  availableDate?: string;

  @IsOptional()
  @IsString()
  eventCity?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  keywordText?: string;
}

export class ContactMatchPreviewDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => MatchPreviewFiltersDto)
  filters?: MatchPreviewFiltersDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => MatchPreviewRequirementsDto)
  requirements?: MatchPreviewRequirementsDto;
}
