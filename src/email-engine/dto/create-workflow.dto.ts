import { IsString, IsOptional, IsEnum, IsArray, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum WorkflowType {
  VENUE_SCOUTING = 'venue-scouting',
  INVITE_ATTENDEES = 'invite-attendees',
}

export class CreateWorkflowDto {
  @ApiProperty({ description: 'Workflow name' })
  @IsString()
  name: string;

  @ApiProperty({ enum: WorkflowType, description: 'Type of email workflow' })
  @IsEnum(WorkflowType)
  type: WorkflowType;

  @ApiProperty({ description: 'Event ID', required: false })
  @IsOptional()
  @IsUUID()
  eventId?: string;

  @ApiProperty({ description: 'Task ID (for venue scouting)', required: false })
  @IsOptional()
  @IsUUID()
  taskId?: string;
}
