import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWorkflowDto } from './dto/create-workflow.dto';

@Injectable()
export class EmailWorkflowService {
  constructor(private prisma: PrismaService) {}

  async createWorkflow(createWorkflowDto: CreateWorkflowDto) {
    return this.prisma.emailWorkflow.create({
      data: {
        name: createWorkflowDto.name,
        type: createWorkflowDto.type,
        eventId: createWorkflowDto.eventId,
        taskId: createWorkflowDto.taskId,
      },
      include: {
        emails: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  async findAll() {
    return this.prisma.emailWorkflow.findMany({
      include: {
        emails: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const workflow = await this.prisma.emailWorkflow.findUnique({
      where: { id },
      include: {
        emails: {
          include: {
            replies: true,
            parentEmail: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!workflow) {
      throw new NotFoundException(`Workflow with ID ${id} not found`);
    }

    return workflow;
  }

  async updateStatus(id: string, status: string) {
    return this.prisma.emailWorkflow.update({
      where: { id },
      data: { status },
      include: {
        emails: true,
      },
    });
  }

  async delete(id: string) {
    return this.prisma.emailWorkflow.delete({
      where: { id },
    });
  }

  async getWorkflowsByEvent(eventId: string) {
    return this.prisma.emailWorkflow.findMany({
      where: { eventId },
      include: {
        emails: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getWorkflowsByTask(taskId: string) {
    return this.prisma.emailWorkflow.findMany({
      where: { taskId },
      include: {
        emails: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
