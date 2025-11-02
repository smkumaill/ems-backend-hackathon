import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateOrganizationDto {
  @ApiProperty({ example: 'Acme Events' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({
    example: 'acmeevents.com',
    required: false,
    description:
      'Primary domain for the organization (used for onboarding matching)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  domain?: string;
}
