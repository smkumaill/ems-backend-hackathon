import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWorkflowDto } from './dto/create-workflow.dto';
import { UpdateWorkflowDto } from './dto/update-workflow.dto';

@Injectable()
export class WorkflowsService {
  private readonly logger = new Logger(WorkflowsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(createWorkflowDto: CreateWorkflowDto) {
    this.logger.log(`Creating workflow: ${createWorkflowDto.name}`);

    const { stages, ...workflowData } = createWorkflowDto;

    // Sort stages by order if provided, otherwise use array order
    const sortedStages = stages.map((stage, index) => ({
      ...stage,
      order: stage.order ?? index + 1,
    }));

    return this.prisma.workflow.create({
      data: {
        ...workflowData,
        stages: {
          create: sortedStages,
        },
      },
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
      },
    });
  }

  async findAll() {
    return this.prisma.workflow.findMany({
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
        _count: {
          select: { tasks: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const workflow = await this.prisma.workflow.findUnique({
      where: { id },
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
        tasks: {
          include: {
            currentStage: true,
            event: {
              select: {
                id: true,
                name: true,
                eventDate: true,
              },
            },
          },
        },
      },
    });

    if (!workflow) {
      throw new NotFoundException(`Workflow with ID ${id} not found`);
    }

    return workflow;
  }

  async findByCategory(category: string) {
    return this.prisma.workflow.findMany({
      where: { category, isActive: true },
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async update(id: string, updateWorkflowDto: UpdateWorkflowDto) {
    await this.findOne(id); // Check if exists

    const { stages, ...workflowData } = updateWorkflowDto;

    // If stages are provided, we need to update them
    if (stages) {
      // Delete existing stages and create new ones
      await this.prisma.workflowStage.deleteMany({
        where: { workflowId: id },
      });

      const sortedStages = stages.map((stage, index) => ({
        ...stage,
        order: stage.order ?? index + 1,
      }));

      return this.prisma.workflow.update({
        where: { id },
        data: {
          ...workflowData,
          stages: {
            create: sortedStages,
          },
        },
        include: {
          stages: {
            orderBy: { order: 'asc' },
          },
        },
      });
    }

    return this.prisma.workflow.update({
      where: { id },
      data: workflowData,
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id); // Check if exists

    return this.prisma.workflow.delete({
      where: { id },
    });
  }

  async assignTaskToWorkflow(taskId: string, workflowId: string) {
    const workflow = await this.findOne(workflowId);

    // Get the first stage of the workflow
    const firstStage = workflow.stages[0];

    if (!firstStage) {
      throw new NotFoundException(
        `Workflow ${workflowId} has no stages defined`,
      );
    }

    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        workflowId,
        currentStageId: firstStage.id,
        workflowStatus: 'in_progress',
      },
      include: {
        workflow: true,
        currentStage: true,
      },
    });
  }

  async moveTaskToNextStage(taskId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        workflow: {
          include: {
            stages: {
              orderBy: { order: 'asc' },
            },
          },
        },
        currentStage: true,
      },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    if (!task.workflow || !task.currentStage) {
      throw new NotFoundException(
        `Task ${taskId} is not assigned to a workflow`,
      );
    }

    const currentStageIndex = task.workflow.stages.findIndex(
      (stage) => stage.id === task.currentStageId,
    );

    if (currentStageIndex === -1) {
      throw new NotFoundException('Current stage not found in workflow');
    }

    // Check if there's a next stage
    const nextStage = task.workflow.stages[currentStageIndex + 1];

    if (!nextStage) {
      // This is the last stage, mark workflow as completed
      return this.prisma.task.update({
        where: { id: taskId },
        data: {
          workflowStatus: 'completed',
        },
        include: {
          workflow: true,
          currentStage: true,
        },
      });
    }

    // Move to next stage
    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        currentStageId: nextStage.id,
      },
      include: {
        workflow: true,
        currentStage: true,
      },
    });
  }

  async moveTaskToStage(taskId: string, stageId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        workflow: {
          include: {
            stages: true,
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    if (!task.workflow) {
      throw new NotFoundException(
        `Task ${taskId} is not assigned to a workflow`,
      );
    }

    // Verify the stage belongs to the task's workflow
    const stageExists = task.workflow.stages.some(
      (stage) => stage.id === stageId,
    );

    if (!stageExists) {
      throw new NotFoundException(
        `Stage ${stageId} does not belong to workflow ${task.workflowId}`,
      );
    }

    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        currentStageId: stageId,
        workflowStatus: 'in_progress',
      },
      include: {
        workflow: true,
        currentStage: true,
      },
    });
  }

  async getTasksInStage(stageId: string) {
    return this.prisma.task.findMany({
      where: {
        currentStageId: stageId,
      },
      include: {
        event: {
          select: {
            id: true,
            name: true,
            eventDate: true,
          },
        },
        workflow: true,
        currentStage: true,
      },
    });
  }
}
