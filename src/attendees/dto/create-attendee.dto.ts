import { IsString, IsOptional, IsEmail } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAttendeeDto {
  @ApiProperty({ description: 'Attendee name', example: 'John Doe' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Email', example: 'john.doe@example.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ description: 'Company' })
  @IsString()
  @IsOptional()
  company?: string;

  @ApiPropertyOptional({ description: 'Role' })
  @IsString()
  @IsOptional()
  role?: string;
}
