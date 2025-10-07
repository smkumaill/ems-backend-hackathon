import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailGenerationService, EmailGenerationContext } from './email-generation.service';
import { GenerateEmailDto } from './dto/generate-email.dto';
import { RecordReplyDto } from './dto/record-reply.dto';
import { GenerateTemplateDto } from './dto/generate-template.dto';

@Injectable()
export class EmailEngineService {
  private readonly logger = new Logger(EmailEngineService.name);

  constructor(
    private prisma: PrismaService,
    private emailGenerationService: EmailGenerationService,
  ) {}

  async generateEmail(generateEmailDto: GenerateEmailDto) {
    const { workflowId, recipientType, recipientId, stage, context, parentEmailId, eventId, taskId } = generateEmailDto;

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
    // Priority: DTO eventId/taskId > workflow eventId/taskId
    let event: any;
    let task: any;

    const targetEventId = eventId || workflow.eventId;
    const targetTaskId = taskId || workflow.taskId;

    if (targetEventId) {
      event = await this.prisma.event.findUnique({
        where: { id: targetEventId },
        include: {
          tasks: {
            include: {
              taskVendors: {
                include: {
                  vendor: true,
                },
              },
            },
          },
        },
      });
    }

    if (targetTaskId) {
      task = await this.prisma.task.findUnique({
        where: { id: targetTaskId },
        include: {
          event: true,
          taskVendors: {
            include: {
              vendor: true,
            },
          },
        },
      });
      // If task has an event, use it (unless event was explicitly provided)
      if (task?.event && !eventId) {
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
        eventId: event?.id,        // Direct association with event
        taskId: task?.id,          // Direct association with task
        recipientType: recipientType,
        recipientId: recipientId,
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        // NEW: Direct foreign key relations
        vendorId: recipientType === 'vendor' ? recipientId : null,
        attendeeId: recipientType === 'attendee' ? recipientId : null,
        subject: generatedEmail.subject,
        body: generatedEmail.body,
        stage: stage,
        status: 'draft',
        metadata: {
          tone: generatedEmail.tone,
          suggestions: generatedEmail.suggestions,
          generationContext: context,
          resolvedEventId: event?.id,
          resolvedTaskId: task?.id,
        },
        parentEmailId: parentEmailId,
      },
      include: {
        workflow: true,
        event: true,              // Include event data
        task: true,               // Include task data
        vendor: true,             // Include vendor data
        attendee: true,           // Include attendee data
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
        event: true,
        task: true,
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
        event: true,
        task: true,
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
    this.logger.log(`=== Template Generation Request ===`);
    this.logger.log(`Template Type: ${generateTemplateDto.templateType}`);
    this.logger.log(`Event ID: ${generateTemplateDto.eventId || 'Not provided'}`);
    this.logger.log(`Task ID: ${generateTemplateDto.taskId || 'Not provided'}`);
    
    const { templateType, eventId, taskId, additionalContext } = generateTemplateDto;

    // Build context for template generation
    let context: Partial<EmailGenerationContext> = {
      additionalContext,
    };

    // Get event context if provided
    if (eventId) {
      this.logger.verbose(`Fetching event with ID: ${eventId}`);
      const event = await this.prisma.event.findUnique({
        where: { id: eventId },
      });
      
      if (event) {
        this.logger.debug('Event data retrieved:', JSON.stringify(event, null, 2));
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
      } else {
        this.logger.warn(`Event with ID ${eventId} not found in database`);
      }
    } else {
      this.logger.warn('No eventId provided - template will be generic');
    }

    // Get task context if provided
    if (taskId) {
      this.logger.verbose(`Fetching task with ID: ${taskId}`);
      const task = await this.prisma.task.findUnique({
        where: { id: taskId },
        include: {
          event: true,
        },
      });
      
      if (task) {
        this.logger.debug('Task data retrieved:', JSON.stringify(task, null, 2));
        context = {
          ...context,
          taskName: task.name,
          taskType: task.type || undefined,
          budget: task.budget || undefined,
          foodPreferences: task.foodCateringPreferences || undefined,
        };
        
        // If task has an event, use that context too
        if (task.event) {
          this.logger.verbose('Task has associated event, adding event context');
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
      } else {
        this.logger.warn(`Task with ID ${taskId} not found in database`);
      }
    }

    this.logger.log('Final context being sent to LLM:');
    this.logger.log(JSON.stringify(context, null, 2));
    this.logger.log('=================================');

    // Generate the template using the EmailGenerationService
    const generatedTemplate = await this.emailGenerationService.generateEmailTemplate(templateType, context);

    // If taskId is provided, automatically save the template to the database
    if (taskId) {
      this.logger.log(`TaskId provided, checking if template should be saved...`);
      
      // Check if template already exists for this task and type
      const existingTemplate = await this.prisma.taskEmailTemplate.findUnique({
        where: {
          taskId_templateType: {
            taskId,
            templateType,
          },
        },
      });

      if (existingTemplate) {
        this.logger.log(`Template already exists for task ${taskId} and type ${templateType}, skipping save`);
      } else {
        this.logger.log(`Saving new template for task ${taskId} and type ${templateType}`);
        await this.prisma.taskEmailTemplate.create({
          data: {
            taskId,
            templateType,
            subjectTemplate: generatedTemplate.subjectTemplate,
            bodyTemplate: generatedTemplate.bodyTemplate,
            signatureTemplate: generatedTemplate.signatureTemplate,
            placeholders: generatedTemplate.placeholders,
            instructions: generatedTemplate.instructions,
            tone: generatedTemplate.tone,
          },
        });
        this.logger.log(`Template saved successfully`);
      }
    }

    return generatedTemplate;
  }

  // Template Management Methods

  async saveTemplate(saveTemplateDto: any) {
    const { taskId, templateType, subjectTemplate, bodyTemplate, signatureTemplate, placeholders, instructions, tone } = saveTemplateDto;

    this.logger.log(`Saving template for task ${taskId}, type: ${templateType}`);

    // Check if task exists
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    // Check if template already exists for this task and type
    const existingTemplate = await this.prisma.taskEmailTemplate.findUnique({
      where: {
        taskId_templateType: {
          taskId,
          templateType,
        },
      },
    });

    if (existingTemplate) {
      // Update existing template
      return this.prisma.taskEmailTemplate.update({
        where: { id: existingTemplate.id },
        data: {
          subjectTemplate,
          bodyTemplate,
          signatureTemplate,
          placeholders,
          instructions,
          tone,
        },
        include: {
          task: true,
        },
      });
    }

    // Create new template
    return this.prisma.taskEmailTemplate.create({
      data: {
        taskId,
        templateType,
        subjectTemplate,
        bodyTemplate,
        signatureTemplate,
        placeholders,
        instructions,
        tone,
      },
      include: {
        task: true,
      },
    });
  }

  async getTaskTemplates(taskId: string) {
    this.logger.log(`Fetching templates for task ${taskId}`);

    const templates = await this.prisma.taskEmailTemplate.findMany({
      where: { taskId },
      include: {
        task: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return templates;
  }

  async getTemplateById(id: string) {
    const template = await this.prisma.taskEmailTemplate.findUnique({
      where: { id },
      include: {
        task: true,
      },
    });

    if (!template) {
      throw new NotFoundException(`Template with ID ${id} not found`);
    }

    return template;
  }

  async deleteTemplate(id: string) {
    const template = await this.prisma.taskEmailTemplate.findUnique({
      where: { id },
    });

    if (!template) {
      throw new NotFoundException(`Template with ID ${id} not found`);
    }

    return this.prisma.taskEmailTemplate.delete({
      where: { id },
    });
  }
}
