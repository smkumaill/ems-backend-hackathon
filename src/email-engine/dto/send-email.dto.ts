import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendEmailDto {
  @ApiProperty({ description: 'Email ID to send' })
  @IsUUID()
  emailId: string;
}
