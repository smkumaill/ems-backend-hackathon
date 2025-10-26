import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  MaxLength,
  IsUUID,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPassword123!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).*$/, {
    message:
      'password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password!: string;

  @ApiProperty({ example: 'Alex Johnson', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiProperty({
    example: 'c57a8923-c24f-4637-9b1f-3f0f3bb5df87',
    required: false,
    description: 'Existing organization identifier to join',
  })
  @IsOptional()
  @IsUUID('4')
  organizationId?: string;

  @ApiProperty({
    example: 'Acme Events',
    required: false,
    description:
      'Create or reference an organization by name when organizationId is not provided',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  organizationName?: string;

  @ApiProperty({
    example: 'acmeevents.com',
    required: false,
    description:
      'Optional domain used for organization matching; defaults to the email domain when provided',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  organizationDomain?: string;
}
