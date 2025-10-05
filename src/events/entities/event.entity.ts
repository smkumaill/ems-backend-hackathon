import { ApiProperty } from '@nestjs/swagger';

export class Event {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  dateCreated: Date;

  @ApiProperty()
  eventDate: Date;

  @ApiProperty({ required: false })
  startTime?: string;

  @ApiProperty({ required: false })
  endTime?: string;

  @ApiProperty({ required: false })
  city?: string;

  @ApiProperty({ required: false })
  venue?: string;

  @ApiProperty({ required: false })
  attendeeCount?: number;

  @ApiProperty({ required: false })
  details?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
