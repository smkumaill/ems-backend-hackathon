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
    this.logger.log(`- vendorIds: ${createTaskDto.vendorIds ? `[${createTaskDto.vendorIds.join(', ')}]` : 'not provided'}`);
    this.logger.log('===================================');

    const { vendorIds, ...taskData } = createTaskDto;

    return this.prisma.task.create({
      data: {
        ...taskData,
        ...(taskData.decisionDate && {
          decisionDate: new Date(taskData.decisionDate),
        }),
        ...(vendorIds && vendorIds.length > 0 && {
          taskVendors: {
            create: vendorIds.map((vendorId) => ({
              vendor: { connect: { id: vendorId } },
            })),
          },
        }),
      },
      include: {
        subtasks: true,
        taskVendors: {
          include: {
            vendor: true,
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
        taskVendors: {
          include: {
            vendor: true,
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
        taskVendors: {
          include: {
            vendor: true,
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

    const { vendorIds, emailTemplate, ...taskData } = updateTaskDto;

    // If vendorIds are provided, update the relations
    if (vendorIds !== undefined) {
      // Delete existing relations
      await this.prisma.taskVendor.deleteMany({
        where: { taskId: id },
      });

      // Create new relations
      if (vendorIds.length > 0) {
        await this.prisma.taskVendor.createMany({
          data: vendorIds.map((vendorId) => ({
            taskId: id,
            vendorId,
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
        taskVendors: {
          include: {
            vendor: true,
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
