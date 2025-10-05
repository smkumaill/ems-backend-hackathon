import { IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RecordReplyDto {
  @ApiProperty({ description: 'Email ID that received the reply' })
  @IsUUID()
  emailId: string;

  @ApiProperty({ description: 'Reply content' })
  @IsString()
  reply: string;
}
