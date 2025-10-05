import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailGenerationService, EmailGenerationContext } from './email-generation.service';
import { GenerateEmailDto } from './dto/generate-email.dto';
import { RecordReplyDto } from './dto/record-reply.dto';
import { GenerateTemplateDto } from './dto/generate-template.dto';

@Injectable()
export class EmailEngineService {
  constructor(
    private prisma: PrismaService,
    private emailGenerationService: EmailGenerationService,
  ) {}

  async generateEmail(generateEmailDto: GenerateEmailDto) {
    const { workflowId, recipientType, recipientId, stage, context, parentEmailId } = generateEmailDto;

    // Get workflow details
    const workflow = await this.prisma.emailWorkflow.findUnique({
      where: { id: workflowId },
      include: {
        emails: {
          where: {
            recipientId: recipientId,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!workflow) {
      throw new NotFoundException(`Workflow with ID ${workflowId} not found`);
    }

    // Get recipient details
    let recipient: any;
    if (recipientType === 'vendor') {
      recipient = await this.prisma.vendor.findUnique({
        where: { id: recipientId },
      });
    } else if (recipientType === 'attendee') {
      recipient = await this.prisma.attendee.findUnique({
        where: { id: recipientId },
      });
    }

    if (!recipient) {
      throw new NotFoundException(`Recipient with ID ${recipientId} not found`);
    }

    // Get event and task context if available
    let event: any;
    let task: any;

    if (workflow.eventId) {
      event = await this.prisma.event.findUnique({
        where: { id: workflow.eventId },
      });
    }

    if (workflow.taskId) {
      task = await this.prisma.task.findUnique({
        where: { id: workflow.taskId },
        include: {
          event: true,
        },
      });
      if (task?.event) {
        event = task.event;
      }
    }

    // Build context for email generation
    const generationContext: EmailGenerationContext = {
      eventName: event?.name,
      eventDate: event?.eventDate,
      startTime: event?.startTime,
      endTime: event?.endTime,
      city: event?.city,
      venue: event?.venue,
      attendeeCount: event?.attendeeCount,
      details: event?.details,
      taskName: task?.name,
      taskType: task?.type,
      budget: task?.budget,
      foodPreferences: task?.foodCateringPreferences,
      recipientName: recipient.name,
      recipientCompany: recipient.company || recipient.category,
      recipientCategory: recipient.category,
      stage: stage,
      previousEmails: workflow.emails.map(email => ({
        subject: email.subject,
        body: email.body,
        reply: email.reply || undefined,
      })),
      additionalContext: context,
    };

    // Generate email based on workflow type and stage
    let generatedEmail;
    if (workflow.type === 'venue-scouting') {
      generatedEmail = await this.emailGenerationService.generateVenueInquiryEmail(generationContext);
    } else if (workflow.type === 'invite-attendees') {
      generatedEmail = await this.emailGenerationService.generateAttendeeInviteEmail(generationContext);
    } else {
      throw new BadRequestException(`Unsupported workflow type: ${workflow.type}`);
    }

    // Save the generated email to database
    const email = await this.prisma.email.create({
      data: {
        workflowId: workflowId,
        recipientType: recipientType,
        recipientId: recipientId,
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        subject: generatedEmail.subject,
        body: generatedEmail.body,
        stage: stage,
        status: 'draft',
        metadata: {
          tone: generatedEmail.tone,
          suggestions: generatedEmail.suggestions,
          generationContext: context,
        },
        parentEmailId: parentEmailId,
      },
      include: {
        workflow: true,
        parentEmail: true,
      },
    });

    return email;
  }

  async findAllEmails(workflowId?: string) {
    const where = workflowId ? { workflowId } : {};
    return this.prisma.email.findMany({
      where,
      include: {
        workflow: true,
        parentEmail: true,
        replies: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneEmail(id: string) {
    const email = await this.prisma.email.findUnique({
      where: { id },
      include: {
        workflow: true,
        parentEmail: true,
        replies: {
          include: {
            replies: true,
          },
        },
      },
    });

    if (!email) {
      throw new NotFoundException(`Email with ID ${id} not found`);
    }

    return email;
  }

  async updateEmailStatus(id: string, status: string) {
    return this.prisma.email.update({
      where: { id },
      data: { status },
    });
  }

  async markEmailAsSent(id: string) {
    return this.prisma.email.update({
      where: { id },
      data: {
        status: 'sent',
        sentAt: new Date(),
      },
    });
  }

  async recordReply(recordReplyDto: RecordReplyDto) {
    const { emailId, reply } = recordReplyDto;

    const email = await this.prisma.email.findUnique({
      where: { id: emailId },
    });

    if (!email) {
      throw new NotFoundException(`Email with ID ${emailId} not found`);
    }

    return this.prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'replied',
        reply: reply,
        repliedAt: new Date(),
      },
    });
  }

  async deleteEmail(id: string) {
    return this.prisma.email.delete({
      where: { id },
    });
  }

  async updateEmailContent(id: string, subject: string, body: string) {
    return this.prisma.email.update({
      where: { id },
      data: { subject, body },
    });
  }

  async getEmailsByRecipient(recipientId: string, recipientType: string) {
    return this.prisma.email.findMany({
      where: {
        recipientId,
        recipientType,
      },
      include: {
        workflow: true,
        parentEmail: true,
        replies: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async regenerateEmail(emailId: string, additionalContext?: Record<string, any>) {
    const existingEmail = await this.prisma.email.findUnique({
      where: { id: emailId },
      include: {
        workflow: true,
      },
    });

    if (!existingEmail) {
      throw new NotFoundException(`Email with ID ${emailId} not found`);
    }

    if (!existingEmail.recipientId) {
      throw new BadRequestException('Email has no recipient ID');
    }

    // Generate new email with same parameters
    const generateDto: GenerateEmailDto = {
      workflowId: existingEmail.workflowId,
      recipientType: existingEmail.recipientType as any,
      recipientId: existingEmail.recipientId,
      stage: existingEmail.stage as any,
      context: additionalContext || (existingEmail.metadata as any)?.generationContext,
      parentEmailId: existingEmail.parentEmailId || undefined,
    };

    const newEmail = await this.generateEmail(generateDto);

    // Delete the old draft if it wasn't sent
    if (existingEmail.status === 'draft') {
      await this.prisma.email.delete({
        where: { id: emailId },
      });
    }

    return newEmail;
  }

  async generateEmailTemplate(generateTemplateDto: GenerateTemplateDto) {
    const { templateType, eventId, taskId, additionalContext } = generateTemplateDto;

    // Build context for template generation
    let context: Partial<EmailGenerationContext> = {
      additionalContext,
    };

    // Get event context if provided
    if (eventId) {
      const event = await this.prisma.event.findUnique({
        where: { id: eventId },
      });
      
      if (event) {
        context = {
          ...context,
          eventName: event.name,
          eventDate: event.eventDate,
          startTime: event.startTime || undefined,
          endTime: event.endTime || undefined,
          city: event.city || undefined,
          venue: event.venue || undefined,
          attendeeCount: event.attendeeCount || undefined,
          details: event.details || undefined,
        };
      }
    }

    // Get task context if provided
    if (taskId) {
      const task = await this.prisma.task.findUnique({
        where: { id: taskId },
        include: {
          event: true,
        },
      });
      
      if (task) {
        context = {
          ...context,
          taskName: task.name,
          taskType: task.type || undefined,
          budget: task.budget || undefined,
          foodPreferences: task.foodCateringPreferences || undefined,
        };
        
        // If task has an event, use that context too
        if (task.event) {
          context = {
            ...context,
            eventName: task.event.name,
            eventDate: task.event.eventDate,
            startTime: task.event.startTime || undefined,
            endTime: task.event.endTime || undefined,
            city: task.event.city || undefined,
            venue: task.event.venue || undefined,
            attendeeCount: task.event.attendeeCount || undefined,
            details: task.event.details || undefined,
          };
        }
      }
    }

    // Generate the template using the EmailGenerationService
    return this.emailGenerationService.generateEmailTemplate(templateType, context);
  }
}
