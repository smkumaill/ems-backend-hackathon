import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'alex@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Alex Johnson', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiProperty({
    example: 'c57a8923-c24f-4637-9b1f-3f0f3bb5df87',
    required: false,
  })
  @ValidateIf((dto) => !dto.organizationName)
  @IsUUID('4')
  organizationId?: string;

  @ApiProperty({
    example: 'Acme Events',
    required: false,
    description:
      'Required when creating a new organization for the user if organizationId is not provided',
  })
  @ValidateIf((dto) => !dto.organizationId)
  @IsString()
  @MaxLength(120)
  organizationName?: string;

  @ApiProperty({
    example: 'acmeevents.com',
    required: false,
    description:
      'Optional domain associated with the organization (useful for onboarding flows)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  organizationDomain?: string;
}
