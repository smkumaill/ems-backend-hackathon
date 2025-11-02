import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class EvaluateTaskCommunicationDto {
  @ApiPropertyOptional({
    description:
      'Specific email ID to evaluate; defaults to the latest email associated with the task when omitted',
  })
  @IsString()
  @IsOptional()
  emailId?: string;
}
