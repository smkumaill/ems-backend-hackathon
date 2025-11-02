import {
  IsString,
  IsBoolean,
  IsOptional,
  IsInt,
  IsEnum,
  IsJSON,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum FieldType {
  TEXT = 'text',
  TEXTAREA = 'textarea',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  SELECT = 'select',
  MULTISELECT = 'multiselect',
  DATE = 'date',
  DATETIME = 'datetime',
  EMAIL = 'email',
  PHONE = 'phone',
  URL = 'url',
}

export class CreateWorkflowFieldDto {
  @ApiProperty({
    description: 'Internal field name (camelCase)',
    example: 'seatingCapacity',
  })
  @IsString()
  fieldName: string;

  @ApiProperty({
    description: 'Display label for the field',
    example: 'Seating Capacity',
  })
  @IsString()
  fieldLabel: string;

  @ApiProperty({
    description: 'Field type',
    enum: FieldType,
    example: FieldType.NUMBER,
  })
  @IsEnum(FieldType)
  fieldType: FieldType;

  @ApiPropertyOptional({
    description: 'Is this field required?',
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  isRequired?: boolean;

  @ApiPropertyOptional({ description: 'Default value for the field' })
  @IsString()
  @IsOptional()
  defaultValue?: string;

  @ApiPropertyOptional({
    description: 'Options for select/multiselect fields',
    example: ['buffet', 'plated', 'cocktail'],
  })
  @IsOptional()
  options?: string[] | Record<string, any>;

  @ApiPropertyOptional({
    description: 'Validation rules',
    example: { min: 10, max: 1000 },
  })
  @IsOptional()
  validation?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Help text to display in UI' })
  @IsString()
  @IsOptional()
  helpText?: string;

  @ApiProperty({ description: 'Display order', example: 1 })
  @IsInt()
  order: number;
}

export class UpdateWorkflowFieldDto {
  @ApiPropertyOptional({ description: 'Display label for the field' })
  @IsString()
  @IsOptional()
  fieldLabel?: string;

  @ApiPropertyOptional({ description: 'Field type', enum: FieldType })
  @IsEnum(FieldType)
  @IsOptional()
  fieldType?: FieldType;

  @ApiPropertyOptional({ description: 'Is this field required?' })
  @IsBoolean()
  @IsOptional()
  isRequired?: boolean;

  @ApiPropertyOptional({ description: 'Default value for the field' })
  @IsString()
  @IsOptional()
  defaultValue?: string;

  @ApiPropertyOptional({ description: 'Options for select/multiselect fields' })
  @IsOptional()
  options?: string[] | Record<string, any>;

  @ApiPropertyOptional({ description: 'Validation rules' })
  @IsOptional()
  validation?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Help text to display in UI' })
  @IsString()
  @IsOptional()
  helpText?: string;

  @ApiPropertyOptional({ description: 'Display order' })
  @IsInt()
  @IsOptional()
  order?: number;
}

export class SetTaskFieldValueDto {
  @ApiProperty({ description: 'Field name', example: 'seatingCapacity' })
  @IsString()
  fieldName: string;

  @ApiProperty({
    description: 'Field value (stored as string)',
    example: '200',
  })
  @IsString()
  value: string;
}

export class BulkSetTaskFieldValuesDto {
  @ApiProperty({
    description: 'Field values as key-value pairs',
    example: { seatingCapacity: '200', cateringOptions: '["buffet","plated"]' },
  })
  fieldValues: Record<string, string>;
}
