import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EventsService {
  constructor(private prisma: PrismaService) {}

  async create(createEventDto: CreateEventDto) {
    return this.prisma.event.create({
      data: {
        ...createEventDto,
        eventDate: new Date(createEventDto.eventDate),
      },
      include: {
        tasks: {
          include: {
            subtasks: true,
          },
        },
      },
    });
  }

  async findAll() {
    return this.prisma.event.findMany({
      include: {
        tasks: {
          include: {
            subtasks: true,
          },
        },
        eventAttendees: {
          include: {
            attendee: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: {
        tasks: {
          include: {
            subtasks: true,
            taskContacts: {
              include: {
                contact: true,
              },
            },
          },
        },
        eventAttendees: {
          include: {
            attendee: true,
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException(`Event with ID ${id} not found`);
    }

    return event;
  }

  async update(id: string, updateEventDto: UpdateEventDto) {
    await this.findOne(id); // Check if exists

    return this.prisma.event.update({
      where: { id },
      data: {
        ...updateEventDto,
        ...(updateEventDto.eventDate && {
          eventDate: new Date(updateEventDto.eventDate),
        }),
      },
      include: {
        tasks: {
          include: {
            subtasks: true,
          },
        },
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id); // Check if exists

    return this.prisma.event.delete({
      where: { id },
    });
  }

  // Additional method to add tasks to event
  async addTask(eventId: string, taskData: any) {
    await this.findOne(eventId); // Check if event exists

    return this.prisma.task.create({
      data: {
        ...taskData,
        eventId,
        ...(taskData.decisionDate && {
          decisionDate: new Date(taskData.decisionDate),
        }),
      },
      include: {
        subtasks: true,
      },
    });
  }
}
