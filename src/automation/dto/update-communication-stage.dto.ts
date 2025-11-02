import { PartialType } from '@nestjs/mapped-types';
import { CreateCommunicationStageDto } from './create-communication-stage.dto';

export class UpdateCommunicationStageDto extends PartialType(
  CreateCommunicationStageDto,
) {}
