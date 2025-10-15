import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(private prisma: PrismaService) {}

  async create(createTaskDto: CreateTaskDto) {
    this.logger.log('=== CREATE TASK SERVICE CALLED ===');
    this.logger.log('All fields received from frontend:');
    this.logger.log(`- name: ${createTaskDto.name}`);
    this.logger.log(`- type: ${createTaskDto.type || 'not provided'}`);
    this.logger.log(`- decisionDate: ${createTaskDto.decisionDate || 'not provided'}`);
    this.logger.log(`- decisionTime: ${createTaskDto.decisionTime || 'not provided'}`);
    this.logger.log(`- budget: ${createTaskDto.budget || 'not provided'}`);
    this.logger.log(`- foodCateringPreferences: ${createTaskDto.foodCateringPreferences || 'not provided'}`);
    this.logger.log(`- additionalDetails: ${createTaskDto.additionalDetails || 'not provided'}`);
    this.logger.log(`- emailTemplate: ${createTaskDto.emailTemplate ? `YES (${createTaskDto.emailTemplate.length} characters)` : 'not provided'}`);
    this.logger.log(`- eventId: ${createTaskDto.eventId}`);
    this.logger.log(`- contactIds: ${createTaskDto.contactIds ? `[${createTaskDto.contactIds.join(', ')}]` : 'not provided'}`);
    this.logger.log('===================================');

    const { contactIds, ...taskData } = createTaskDto;

    return this.prisma.task.create({
      data: {
        ...taskData,
        ...(taskData.decisionDate && {
          decisionDate: new Date(taskData.decisionDate),
        }),
        ...(contactIds && contactIds.length > 0 && {
          taskContacts: {
            create: contactIds.map((contactId) => ({
              contact: { connect: { id: contactId } },
            })),
          },
        }),
      },
      include: {
        subtasks: true,
        taskContacts: {
          include: {
            contact: true,
          },
        },
      },
    });
  }

  async findAll() {
    return this.prisma.task.findMany({
      include: {
        subtasks: true,
        event: true,
        taskContacts: {
          include: {
            contact: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        subtasks: true,
        event: true,
        taskContacts: {
          include: {
            contact: true,
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }

    return task;
  }

  async update(id: string, updateTaskDto: UpdateTaskDto) {
    // Check if task exists first
    const existingTask = await this.prisma.task.findUnique({
      where: { id },
    });

    if (!existingTask) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }

    const { contactIds, emailTemplate, ...taskData } = updateTaskDto;

    // If contactIds are provided, update the relations
    if (contactIds !== undefined) {
      // Delete existing relations
      await this.prisma.taskContact.deleteMany({
        where: { taskId: id },
      });

      // Create new relations
      if (contactIds.length > 0) {
        await this.prisma.taskContact.createMany({
          data: contactIds.map((contactId) => ({
            taskId: id,
            contactId,
          })),
        });
      }
    }

    // Only update emailTemplate if it's provided and not already set
    const shouldUpdateTemplate = emailTemplate && !(existingTask as any).emailTemplate;

    return this.prisma.task.update({
      where: { id },
      data: {
        ...taskData,
        ...(taskData.decisionDate && {
          decisionDate: new Date(taskData.decisionDate),
        }),
        ...(shouldUpdateTemplate && { emailTemplate }),
      },
      include: {
        subtasks: true,
        taskContacts: {
          include: {
            contact: true,
          },
        },
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.task.delete({
      where: { id },
    });
  }

  // Add subtask to task
  async addSubtask(taskId: string, subtaskData: any) {
    await this.findOne(taskId);

    return this.prisma.subtask.create({
      data: {
        ...subtaskData,
        taskId,
      },
    });
  }
}
