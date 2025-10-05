import { Module } from '@nestjs/common';
import { AttendeesService } from './attendees.service';
import { AttendeesController } from './attendees.controller';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [AttendeesController],
  providers: [AttendeesService, PrismaService],
  exports: [AttendeesService],
})
export class AttendeesModule {}
