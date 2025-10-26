import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export enum TimeRange {
  TODAY = 'today',
  THIS_WEEK = 'this_week',
  THIS_MONTH = 'this_month',
  THIS_YEAR = 'this_year',
  ALL_TIME = 'all_time',
}

export class QueryDashboardDto {
  @ApiProperty({ 
    description: 'Time range for statistics',
    enum: TimeRange,
    required: false,
    default: TimeRange.ALL_TIME
  })
  @IsOptional()
  @IsEnum(TimeRange)
  timeRange?: TimeRange = TimeRange.ALL_TIME;

  @ApiProperty({ 
    description: 'Limit for recent items in lists',
    required: false,
    default: 5,
    minimum: 1
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  recentLimit?: number = 5;

  @ApiProperty({ 
    description: 'Include detailed breakdowns',
    required: false,
    default: true
  })
  @IsOptional()
  includeBreakdowns?: boolean = true;

  @ApiProperty({ 
    description: 'Include activity timeline',
    required: false,
    default: true
  })
  @IsOptional()
  includeActivity?: boolean = true;
}
