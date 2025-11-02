import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import OpenAI from 'openai';
import { Email, Prisma, WorkflowCommunicationStage } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCommunicationStageDto,
  EvaluateTaskCommunicationDto,
  UpdateCommunicationStageDto,
} from './dto';

const DEFAULT_LLM_MODEL = 'gpt-4o-mini';
const EMAIL_BODY_MAX_LENGTH = 4000;

interface StageClassificationResult {
  stageKey: string;
  confidence?: number;
  reasoning?: string;
}

@Injectable()
export class AutomationService {
  private readonly logger = new Logger(AutomationService.name);
  private readonly openai: OpenAI | null;

  constructor(private readonly prisma: PrismaService) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      this.logger.warn(
        'OPENAI_API_KEY is not configured; communication automation will not be able to call the LLM',
      );
      this.openai = null;
      return;
    }

    this.openai = new OpenAI({ apiKey });
  }

  async createCommunicationStage(
    workflowId: string,
    dto: CreateCommunicationStageDto,
  ) {
    try {
      return await this.prisma.workflowCommunicationStage.create({
        data: {
          workflowId,
          key: dto.key,
          name: dto.name,
          description: dto.description,
          order: dto.order,
          instructions: dto.instructions,
          exampleIndicators: dto.exampleIndicators,
        },
      });
    } catch (error) {
      this.handlePrismaError(error, 'creating communication stage');
    }
  }

  async listCommunicationStages(workflowId: string) {
    return this.prisma.workflowCommunicationStage.findMany({
      where: { workflowId },
      orderBy: { order: 'asc' },
    });
  }

  async updateCommunicationStage(
    stageId: string,
    dto: UpdateCommunicationStageDto,
  ) {
    try {
      return await this.prisma.workflowCommunicationStage.update({
        where: { id: stageId },
        data: {
          key: dto.key,
          name: dto.name,
          description: dto.description,
          order: dto.order,
          instructions: dto.instructions,
          exampleIndicators: dto.exampleIndicators,
        },
      });
    } catch (error) {
      this.handlePrismaError(error, 'updating communication stage');
    }
  }

  async deleteCommunicationStage(stageId: string) {
    try {
      await this.prisma.workflowCommunicationStage.delete({
        where: { id: stageId },
      });
    } catch (error) {
      this.handlePrismaError(error, 'deleting communication stage');
    }
  }

  async evaluateTaskCommunication(
    taskId: string,
    dto: EvaluateTaskCommunicationDto,
  ) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        workflow: {
          include: {
            communicationStages: {
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundException(`Task ${taskId} not found`);
    }

    if (!task.workflowId || !task.workflow) {
      throw new BadRequestException(
        `Task ${taskId} is not assigned to a workflow, cannot evaluate communication stage`,
      );
    }

    const workflow = task.workflow;
    if (!workflow) {
      throw new BadRequestException(
        `Task ${taskId} is not assigned to a workflow, cannot evaluate communication stage`,
      );
    }

    const stages = workflow.communicationStages;
    if (!stages || stages.length === 0) {
      throw new BadRequestException(
        `Workflow ${task.workflowId} does not have communication stages configured`,
      );
    }

    const targetEmail = await this.resolveTargetEmail(task.id, dto.emailId);
    if (!targetEmail) {
      throw new BadRequestException(
        `No email found to evaluate for task ${task.id}`,
      );
    }

    const threadKey = await this.resolveThreadKey(targetEmail);

    const classification = await this.classifyEmailStage(
      workflow.name,
      workflow.category,
      stages,
      targetEmail.subject,
      targetEmail.body,
      targetEmail.reply,
      targetEmail.status,
      targetEmail.sentAt?.toISOString(),
      targetEmail.createdAt.toISOString(),
    );

    const stage = this.resolveStageFromClassification(stages, classification);
    if (!stage) {
      throw new InternalServerErrorException(
        `LLM returned stage key "${classification.stageKey}" which does not match configured stages`,
      );
    }

    const confidence = this.normalizeConfidence(classification.confidence);

    await this.prisma.$transaction(async (tx) => {
      await tx.email.update({
        where: { id: targetEmail.id },
        data: { stage: stage.key },
      });

      await tx.emailThreadStageDecision.upsert({
        where: { threadKey },
        create: {
          threadKey,
          stageId: stage.id,
          taskId: task.id,
          latestEmailId: targetEmail.id,
          llmModel: DEFAULT_LLM_MODEL,
          confidence,
          reasoning: classification.reasoning,
          metadata: {
            workflowId: task.workflowId,
            workflowName: workflow.name,
            stageKey: stage.key,
            emailId: targetEmail.id,
            evaluatedAt: new Date().toISOString(),
          },
        },
        update: {
          stageId: stage.id,
          taskId: task.id,
          latestEmailId: targetEmail.id,
          llmModel: DEFAULT_LLM_MODEL,
          confidence,
          reasoning: classification.reasoning,
          metadata: {
            workflowId: task.workflowId,
            workflowName: workflow.name,
            stageKey: stage.key,
            emailId: targetEmail.id,
            evaluatedAt: new Date().toISOString(),
          },
        },
      });
    });

    const threadDecision =
      await this.prisma.emailThreadStageDecision.findUnique({
        where: { threadKey },
        include: {
          stage: true,
          latestEmail: {
            select: {
              id: true,
              subject: true,
              stage: true,
              status: true,
              sentAt: true,
              createdAt: true,
            },
          },
        },
      });

    targetEmail.stage = stage.key;

    return {
      email: {
        id: targetEmail.id,
        subject: targetEmail.subject,
        stage: targetEmail.stage,
        status: targetEmail.status,
        sentAt: targetEmail.sentAt,
        createdAt: targetEmail.createdAt,
      },
      threadDecision,
    };
  }

  async ensureThreadStageDecision(emailId: string) {
    const email = await this.prisma.email.findUnique({
      where: { id: emailId },
      include: {
        task: {
          include: {
            workflow: {
              include: {
                communicationStages: true,
              },
            },
          },
        },
      },
    });

    if (!email) {
      this.logger.debug(
        `Skipping thread stage fallback; email ${emailId} not found`,
      );
      return;
    }

    if (!email.task?.workflowId || !email.task.workflow) {
      this.logger.debug(
        `Skipping thread stage fallback; email ${emailId} not tied to a task workflow`,
      );
      return;
    }

    if (!email.stage) {
      this.logger.debug(
        `Skipping thread stage fallback; email ${emailId} does not have a stage value`,
      );
      return;
    }

    const stage = email.task.workflow.communicationStages.find(
      (candidate) =>
        candidate.key.toLowerCase() === email.stage.toLowerCase() ||
        candidate.name.toLowerCase() === email.stage.toLowerCase(),
    );

    if (!stage) {
      this.logger.debug(
        `Skipping thread stage fallback; no communication stage matches key "${email.stage}" for workflow ${email.task.workflowId}`,
      );
      return;
    }

    const threadKey = await this.resolveThreadKey(email);

    const existingDecision =
      await this.prisma.emailThreadStageDecision.findUnique({
        where: { threadKey },
      });

    if (existingDecision) {
      this.logger.debug(
        `Thread stage decision already exists for thread ${threadKey}, skipping fallback creation`,
      );
      return;
    }

    await this.prisma.emailThreadStageDecision.upsert({
      where: { threadKey },
      create: {
        threadKey,
        stageId: stage.id,
        taskId: email.taskId,
        latestEmailId: email.id,
        llmModel: 'fallback-email-stage',
        confidence: null,
        reasoning:
          'Fallback classification using email.stage because automated evaluation was unavailable',
        metadata: {
          fallback: true,
          source: 'automation.ensureThreadStageDecision',
        },
      },
      update: {
        stageId: stage.id,
        taskId: email.taskId,
        latestEmailId: email.id,
        llmModel: 'fallback-email-stage',
        confidence: null,
        reasoning:
          'Fallback classification using email.stage because automated evaluation was unavailable',
        metadata: {
          fallback: true,
          source: 'automation.ensureThreadStageDecision',
        },
      },
    });
  }

  private async resolveTargetEmail(taskId: string, emailId?: string) {
    if (emailId) {
      const email = await this.prisma.email.findFirst({
        where: {
          id: emailId,
          taskId,
        },
      });
      if (!email) {
        throw new NotFoundException(
          `Email ${emailId} not found for task ${taskId}`,
        );
      }
      return email;
    }

    return this.prisma.email.findFirst({
      where: { taskId },
      orderBy: [{ sentAt: 'desc' }, { createdAt: 'desc' }],
    });
  }

  private async resolveThreadKey(email: Email): Promise<string> {
    if (email.gmailThreadId) {
      return `gmail:${email.gmailThreadId}`;
    }

    const rootId = await this.findRootEmailId(email);
    return `email:${rootId}`;
  }

  private async findRootEmailId(email: Email): Promise<string> {
    let current: Email | null = email;
    const visited = new Set<string>();

    while (current?.parentEmailId) {
      if (visited.has(current.parentEmailId)) {
        this.logger.warn(
          `Detected potential cycle while resolving thread root for email ${email.id}`,
        );
        break;
      }

      visited.add(current.parentEmailId);

      current = await this.prisma.email.findUnique({
        where: { id: current.parentEmailId },
      });
      if (!current) {
        break;
      }
    }

    return current?.id ?? email.id;
  }

  private async classifyEmailStage(
    workflowName: string,
    workflowCategory: string,
    stages: WorkflowCommunicationStage[],
    subject: string,
    body: string,
    reply: string | null,
    status: string,
    sentAt?: string,
    createdAt?: string,
  ): Promise<StageClassificationResult> {
    if (!this.openai) {
      throw new BadRequestException(
        'OPENAI_API_KEY is not configured; cannot evaluate communication stage',
      );
    }

    const stageDetails = stages
      .map((stage, index) => {
        const fields = [
          `Index: ${index + 1}`,
          `Key: ${stage.key}`,
          `Name: ${stage.name}`,
          stage.description ? `Description: ${stage.description}` : null,
          stage.instructions ? `Instructions: ${stage.instructions}` : null,
          stage.exampleIndicators
            ? `Indicators: ${stage.exampleIndicators}`
            : null,
        ].filter(Boolean);
        return fields.join('\n');
      })
      .join('\n\n');

    const truncatedBody =
      body && body.length > EMAIL_BODY_MAX_LENGTH
        ? `${body.slice(0, EMAIL_BODY_MAX_LENGTH)}\n...[truncated]`
        : body;

    const emailDetails = [
      `Subject: ${subject || '(no subject)'}`,
      `Status: ${status}`,
      sentAt ? `Sent At: ${sentAt}` : null,
      createdAt ? `Created At: ${createdAt}` : null,
      `Body:\n${truncatedBody || '(empty body)'}`,
      reply ? `Reply:\n${reply}` : null,
    ]
      .filter(Boolean)
      .join('\n\n');

    const messages = [
      {
        role: 'system' as const,
        content:
          'You are an assistant that classifies the current communication stage for an event management workflow. Choose the single best matching stage from the provided options and respond with strict JSON.',
      },
      {
        role: 'user' as const,
        content: [
          `Workflow Name: ${workflowName}`,
          `Workflow Category: ${workflowCategory}`,
          '',
          'Stage Definitions:',
          stageDetails,
          '',
          'Latest Email Context:',
          emailDetails,
          '',
          'Respond with JSON using the shape {"stageKey": "<key>", "confidence": <0-1 number>, "reasoning": "<short explanation>"}. The stageKey must match one of the provided keys exactly.',
        ].join('\n'),
      },
    ];

    const completion = await this.openai.chat.completions.create({
      model: DEFAULT_LLM_MODEL,
      temperature: 0.1,
      max_tokens: 300,
      messages,
    });

    const content = completion.choices[0]?.message?.content;

    if (!content) {
      throw new InternalServerErrorException(
        'LLM did not return a classification result',
      );
    }

    const parsed = this.parseClassificationContent(content);
    this.logger.debug(
      `LLM classified email as ${parsed.stageKey} with confidence ${parsed.confidence}`,
    );
    return parsed;
  }

  private parseClassificationContent(
    content: string,
  ): StageClassificationResult {
    const trimmed = content.trim();

    const match = trimmed.match(/\{.*\}/s);
    if (!match) {
      throw new InternalServerErrorException(
        `Unable to parse LLM classification response: ${trimmed}`,
      );
    }

    try {
      const parsed = JSON.parse(match[0]) as StageClassificationResult;
      if (!parsed.stageKey) {
        throw new Error('stageKey missing in LLM response');
      }
      return parsed;
    } catch (error) {
      this.logger.error(
        `Failed to parse LLM response content: ${error instanceof Error ? error.message : error}`,
      );
      throw new InternalServerErrorException(
        'Failed to parse LLM stage classification response',
      );
    }
  }

  private resolveStageFromClassification(
    stages: WorkflowCommunicationStage[],
    classification: StageClassificationResult,
  ) {
    const matchByKey = stages.find(
      (stage) =>
        stage.key.toLowerCase() === classification.stageKey.toLowerCase(),
    );
    if (matchByKey) {
      return matchByKey;
    }

    return stages.find(
      (stage) =>
        stage.name.toLowerCase() === classification.stageKey.toLowerCase(),
    );
  }

  private normalizeConfidence(confidence?: number) {
    if (confidence === undefined || confidence === null) {
      return null;
    }

    const numeric =
      typeof confidence === 'number' ? confidence : Number(confidence);

    if (Number.isNaN(numeric)) {
      return null;
    }

    if (numeric > 1 && numeric <= 100) {
      return Math.max(0, Math.min(numeric / 100, 1));
    }

    return Math.max(0, Math.min(numeric, 1));
  }

  private handlePrismaError(error: unknown, action: string): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new BadRequestException(
        `Duplicate value detected while ${action}. Please ensure stage keys and order are unique per workflow.`,
      );
    }

    this.logger.error(
      `Unexpected error while ${action}: ${
        error instanceof Error ? error.message : error
      }`,
    );
    throw new InternalServerErrorException(
      `Unexpected error while ${action}. Please try again later.`,
    );
  }
}
