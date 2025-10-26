import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EventsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, createEventDto: CreateEventDto) {
    return this.prisma.event.create({
      data: {
        ...createEventDto,
        eventDate: new Date(createEventDto.eventDate),
        owners: {
          create: {
            user: {
              connect: {
                id: userId,
              },
            },
          },
        },
      },
      include: {
        tasks: {
          include: {
            subtasks: true,
          },
        },
        owners: {
          include: {
            user: true,
          },
        },
      },
    });
  }

  async findAll(userId: string) {
    return this.prisma.event.findMany({
      where: { owners: { some: { userId } } },
      include: {
        tasks: {
          include: {
            subtasks: true,
            workflow: {
              include: {
                stages: {
                  orderBy: {
                    order: 'asc',
                  },
                },
              },
            },
            currentStage: true,
          },
        },
        eventAttendees: {
          include: {
            attendee: true,
          },
        },
        owners: {
          include: {
            user: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(userId: string, id: string) {
    const event = await this.prisma.event.findFirst({
      where: {
        id,
        owners: {
          some: {
            userId,
          },
        },
      },
      include: {
        tasks: {
          include: {
            subtasks: true,
            workflow: {
              include: {
                stages: {
                  orderBy: {
                    order: 'asc',
                  },
                },
              },
            },
            currentStage: true,
            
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
        owners: {
          include: {
            user: true,
          },
        },
        // Include emails sent for this event to contacts (vendors)
        emails: {
          where: {
            contactId: { not: null },
          },
          include: {
            contact: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException(`Event with ID ${id} not found`);
    }

    return event;
  }

  async update(userId: string, id: string, updateEventDto: UpdateEventDto) {
    await this.findOne(userId, id); // Check if exists and owned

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
        owners: {
          include: {
            user: true,
          },
        },
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id); // Check if exists and owned

    return this.prisma.event.delete({
      where: { id },
    });
  }

  // Additional method to add tasks to event
  async addTask(userId: string, eventId: string, taskData: any) {
    await this.findOne(userId, eventId); // Check if event exists and owned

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
