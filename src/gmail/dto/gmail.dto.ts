import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendGmailDto {
  @ApiProperty({ description: 'User ID who is sending the email' })
  @IsNotEmpty()
  @IsString()
  userId: string;

  @ApiProperty({ description: 'Recipient email address' })
  @IsEmail()
  @IsNotEmpty()
  to: string;

  @ApiProperty({ description: 'Email subject' })
  @IsString()
  @IsNotEmpty()
  subject: string;

  @ApiProperty({ description: 'Email body (plain text)' })
  @IsString()
  @IsNotEmpty()
  body: string;

  @ApiPropertyOptional({ description: 'Email body (HTML)' })
  @IsOptional()
  @IsString()
  html?: string;

  @ApiPropertyOptional({ description: 'Thread ID for replies' })
  @IsOptional()
  @IsString()
  threadId?: string;

  @ApiPropertyOptional({ description: 'In-Reply-To header for threading' })
  @IsOptional()
  @IsString()
  inReplyTo?: string;

  @ApiPropertyOptional({ description: 'References header for threading' })
  @IsOptional()
  @IsString()
  references?: string;
}

export class ConnectGmailDto {
  @ApiProperty({ description: 'User ID to connect Gmail account' })
  @IsNotEmpty()
  @IsString()
  userId: string;

  @ApiProperty({ description: 'Authorization code from Google OAuth' })
  @IsNotEmpty()
  @IsString()
  authCode: string;
}
