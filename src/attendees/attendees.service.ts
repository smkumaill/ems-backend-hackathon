import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateAttendeeDto } from './dto/create-attendee.dto';
import { UpdateAttendeeDto } from './dto/update-attendee.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AttendeesService {
  constructor(private prisma: PrismaService) {}

  async create(createAttendeeDto: CreateAttendeeDto) {
    return this.prisma.attendee.create({
      data: createAttendeeDto,
    });
  }

  async findAll() {
    return this.prisma.attendee.findMany({
      include: {
        eventAttendees: {
          include: {
            event: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async findOne(id: string) {
    const attendee = await this.prisma.attendee.findUnique({
      where: { id },
      include: {
        eventAttendees: {
          include: {
            event: true,
          },
        },
      },
    });

    if (!attendee) {
      throw new NotFoundException(`Attendee with ID ${id} not found`);
    }

    return attendee;
  }

  async update(id: string, updateAttendeeDto: UpdateAttendeeDto) {
    await this.findOne(id);

    return this.prisma.attendee.update({
      where: { id },
      data: updateAttendeeDto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.attendee.delete({
      where: { id },
    });
  }
}
