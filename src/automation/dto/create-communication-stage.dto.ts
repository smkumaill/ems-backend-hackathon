import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class CreateCommunicationStageDto {
  @ApiProperty({
    description:
      'Unique key identifier for the stage within a workflow (e.g. communication_initiated)',
    example: 'communication_initiated',
  })
  @IsString()
  @IsNotEmpty()
  key!: string;

  @ApiProperty({
    description: 'Human friendly name for the stage',
    example: 'Communication Initiated',
  })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiPropertyOptional({
    description:
      'Detailed description of the stage to help LLMs understand the stage intent',
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description:
      'Ordering of the stage within the workflow communication progression',
    example: 1,
  })
  @IsInt()
  @Min(1)
  order!: number;

  @ApiPropertyOptional({
    description:
      'Prompt instructions intended for the LLM when deciding if this stage applies',
  })
  @IsString()
  @IsOptional()
  instructions?: string;

  @ApiPropertyOptional({
    description:
      'Example indicators or signals that hint the conversation is at this stage',
  })
  @IsString()
  @IsOptional()
  exampleIndicators?: string;
}
