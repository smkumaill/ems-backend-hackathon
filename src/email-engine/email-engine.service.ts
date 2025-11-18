import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  EmailGenerationService,
  EmailGenerationContext,
} from './email-generation.service';
import { GenerateEmailDto } from './dto/generate-email.dto';
import { RecordReplyDto } from './dto/record-reply.dto';
import { GenerateTemplateDto } from './dto/generate-template.dto';
import { EmailService } from '../email/email.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailNotificationPayload } from '../notifications/dto/email-notification.dto';

@Injectable()
export class EmailEngineService {
  private readonly logger = new Logger(EmailEngineService.name);

  constructor(
    private prisma: PrismaService,
    private emailGenerationService: EmailGenerationService,
    private emailService: EmailService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async generateEmail(generateEmailDto: GenerateEmailDto) {
    const {
      workflowId,
      recipientType,
      recipientId,
      stage,
      context,
      parentEmailId,
      eventId,
      taskId,
      userId,
    } = generateEmailDto;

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
    if (recipientType === 'contact') {
      recipient = await this.prisma.contact.findUnique({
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
              taskContacts: {
                include: {
                  contact: true,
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
          taskContacts: {
            include: {
              contact: true,
            },
          },
        },
      });
      // If task has an event, use it (unless event was explicitly provided)
      if (task?.event && !eventId) {
        event = task.event;
      }
    }

    // Optionally fetch sender (current user) information for signature personalization
    let senderName: string | undefined;
    let senderEmail: string | undefined;
    let senderCompany: string | undefined;
    let senderPhone: string | undefined; // Not currently in schema; reserved for future

    if (userId) {
      try {
        const user = await this.prisma.user.findUnique({
          where: { id: userId },
          include: { organization: true },
        });
        if (user) {
          senderName = user.name || undefined;
          senderEmail = user.gmailEmail || user.email || undefined;
          senderCompany = user.organization?.name || undefined;
        }
      } catch (err) {
        this.logger.warn(
          `Unable to fetch sender info for user ${userId}: ${err?.message || err}`,
        );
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
      previousEmails: workflow.emails.map((email) => ({
        subject: email.subject,
        body: email.body,
        reply: email.reply || undefined,
      })),
      additionalContext: context,
      senderName,
      senderEmail,
      senderCompany,
      senderPhone,
    };

    // Generate email based on workflow type and stage
    let generatedEmail;
    if (workflow.type === 'venue-scouting') {
      generatedEmail =
        await this.emailGenerationService.generateVenueInquiryEmail(
          generationContext,
        );
    } else if (workflow.type === 'invite-attendees') {
      generatedEmail =
        await this.emailGenerationService.generateAttendeeInviteEmail(
          generationContext,
        );
    } else {
      throw new BadRequestException(
        `Unsupported workflow type: ${workflow.type}`,
      );
    }

    // Save the generated email to database (append signature to body for drafts)
    const fullBody = `${generatedEmail.body}\n\n${generatedEmail.signature}`;
    const email = await this.prisma.email.create({
      data: {
        workflowId: workflowId,
        eventId: event?.id, // Direct association with event
        taskId: task?.id, // Direct association with task
        recipientType: recipientType,
        recipientId: recipientId,
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        // NEW: Direct foreign key relations
        contactId: recipientType === 'contact' ? recipientId : null,
        attendeeId: recipientType === 'attendee' ? recipientId : null,
        subject: generatedEmail.subject,
        body: fullBody,
        stage: stage,
        status: 'draft',
        metadata: {
          tone: generatedEmail.tone,
          suggestions: generatedEmail.suggestions,
          generationContext: context,
          resolvedEventId: event?.id,
          resolvedTaskId: task?.id,
          signature: generatedEmail.signature,
          sender: {
            name: senderName,
            email: senderEmail,
            company: senderCompany,
            phone: senderPhone,
          },
        },
        parentEmailId: parentEmailId,
      },
      include: {
        workflow: true,
        event: true, // Include event data
        task: true, // Include task data
        contact: true, // Include contact data
        attendee: true, // Include attendee data
        parentEmail: true,
      },
    });

    if (userId) {
      try {
        const draftPayload: Extract<
          EmailNotificationPayload,
          { type: 'email.draft.generated' }
        > = {
          type: 'email.draft.generated',
          emailId: email.id,
          threadId: email.gmailThreadId ?? null,
          taskId: email.taskId ?? null,
          taskName: email.task?.name ?? null,
          contactId: email.contactId ?? null,
          contactName: email.contact?.name ?? null,
          recipientEmail: email.recipientEmail,
          subject: email.subject,
          snippet: this.createSnippet(email.body),
          receivedAt: (email.createdAt ?? new Date()).toISOString(),
          from: senderEmail || senderName || null,
          stage: email.stage ?? null,
          status: email.status,
          eventId: email.eventId ?? null,
          eventName: email.event?.name ?? null,
          workflowId: email.workflowId ?? null,
          workflowName: email.workflow?.name ?? null,
          draftMetadata: {
            generatedByUserId: userId,
            generatedByName: senderName ?? null,
          },
        };

        await this.notificationsService.notifyDraftGenerated(
          userId,
          draftPayload,
        );
      } catch (notificationError) {
        this.logger.warn(
          `Unable to dispatch draft notification for user ${userId}: ${
            notificationError instanceof Error
              ? notificationError.message
              : notificationError
          }`,
        );
      }
    } else {
      this.logger.verbose(
        'Draft notification skipped because no userId was provided with generateEmail request.',
      );
    }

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

  async regenerateEmail(
    emailId: string,
    additionalContext?: Record<string, any>,
  ) {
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
      context:
        additionalContext || (existingEmail.metadata as any)?.generationContext,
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
    this.logger.log(
      `Event ID: ${generateTemplateDto.eventId || 'Not provided'}`,
    );
    this.logger.log(`Task ID: ${generateTemplateDto.taskId || 'Not provided'}`);
    this.logger.log(`User ID: ${generateTemplateDto.userId || 'Not provided'}`);

    const { templateType, eventId, taskId, additionalContext, userId } =
      generateTemplateDto;

    // Build context for template generation
    let context: Partial<EmailGenerationContext> = {
      additionalContext,
    };

    // Include sender (current user) info if provided
    if (userId) {
      try {
        const user = await this.prisma.user.findUnique({
          where: { id: userId },
          include: { organization: true },
        });
        if (user) {
          context = {
            ...context,
            senderName: user.name || undefined,
            senderEmail: user.gmailEmail || user.email || undefined,
            senderCompany: user.organization?.name || undefined,
          };
          this.logger.log('Resolved sender from DB:');
          this.logger.log(
            JSON.stringify(
              {
                id: user.id,
                name: context.senderName,
                email: context.senderEmail,
                company: context.senderCompany,
              },
              null,
              2,
            ),
          );
        } else {
          this.logger.warn(
            `User ${userId} not found; sender will be taken from additionalContext if present`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Unable to fetch sender info for user ${userId}: ${err?.message || err}`,
        );
      }
    } else {
      this.logger.verbose(
        'No userId provided; sender will be taken from additionalContext if present',
      );
    }

    // Get event context if provided
    if (eventId) {
      this.logger.verbose(`Fetching event with ID: ${eventId}`);
      const event = await this.prisma.event.findUnique({
        where: { id: eventId },
      });

      if (event) {
        this.logger.debug(
          'Event data retrieved:',
          JSON.stringify(event, null, 2),
        );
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
        this.logger.debug(
          'Task data retrieved:',
          JSON.stringify(task, null, 2),
        );
        context = {
          ...context,
          taskName: task.name,
          taskType: task.type || undefined,
          budget: task.budget || undefined,
          foodPreferences: task.foodCateringPreferences || undefined,
        };

        // If task has an event, use that context too
        if (task.event) {
          this.logger.verbose(
            'Task has associated event, adding event context',
          );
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

    // Fallbacks from additionalContext if present and not already set
    if (additionalContext) {
      const ac = additionalContext as any;
      // Map sender fields
      context = {
        senderName:
          (context.senderName as string) ||
          ac.senderName ||
          ac.SENDER_NAME ||
          undefined,
        senderEmail:
          (context.senderEmail as string) ||
          ac.senderEmail ||
          ac.SENDER_EMAIL ||
          undefined,
        senderCompany:
          (context.senderCompany as string) ||
          ac.senderCompany ||
          ac.SENDER_COMPANY ||
          undefined,
        senderPhone:
          (context.senderPhone as string) ||
          ac.senderPhone ||
          ac.SENDER_PHONE ||
          undefined,
        ...context,
      };

      // Map event fields so template can use actual values even without task/event records
      const acEventName =
        ac.eventName || ac.EVENT_NAME || ac.event || ac.title || undefined;
      const acEventDate = ac.eventDate || ac.EVENT_DATE || ac.date || undefined;
      const acStartTime =
        ac.startTime || ac.START_TIME || ac.start || ac.timeStart || undefined;
      const acEndTime =
        ac.endTime || ac.END_TIME || ac.end || ac.timeEnd || undefined;
      const acCity = ac.city || ac.CITY || ac.location || undefined;
      const acVenue =
        ac.venue || ac.VENUE || ac.venueName || ac.VENUE_NAME || undefined;
      const acAttendees =
        ac.attendeeCount || ac.EXPECTED_ATTENDEES || ac.attendees || undefined;
      const acDetails =
        ac.details || ac.eventDetails || ac.description || undefined;

      context = {
        eventName: (context.eventName as string) || acEventName,
        eventDate: (context.eventDate as any) || acEventDate,
        startTime: (context.startTime as string) || acStartTime,
        endTime: (context.endTime as string) || acEndTime,
        city: (context.city as string) || acCity,
        venue: (context.venue as string) || acVenue,
        attendeeCount: (context.attendeeCount as number) || acAttendees,
        details: (context.details as string) || acDetails,
        ...context,
      };
    }

    // Log final resolved sender before sending to LLM
    this.logger.log('Resolved sender (final):');
    this.logger.log(
      JSON.stringify(
        {
          name: context.senderName,
          email: context.senderEmail,
          company: context.senderCompany,
          phone: context.senderPhone,
        },
        null,
        2,
      ),
    );

    this.logger.log('Final context being sent to LLM:');
    this.logger.log(JSON.stringify(context, null, 2));
    this.logger.log('=================================');

    // Generate the template using the EmailGenerationService
    const generatedTemplate =
      await this.emailGenerationService.generateEmailTemplate(
        templateType,
        context,
      );

    // If taskId is provided, automatically save the template to the database
    if (taskId) {
      this.logger.log(
        `TaskId provided, checking if template should be saved...`,
      );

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
        this.logger.log(
          `Template already exists for task ${taskId} and type ${templateType}, skipping save`,
        );
      } else {
        this.logger.log(
          `Saving new template for task ${taskId} and type ${templateType}`,
        );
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
    const {
      taskId,
      templateType,
      subjectTemplate,
      bodyTemplate,
      signatureTemplate,
      placeholders,
      instructions,
      tone,
    } = saveTemplateDto;

    this.logger.log(
      `Saving template for task ${taskId}, type: ${templateType}`,
    );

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

  // Email Sending Methods

  /**
   * Personalize and send email to a single contact
   */
  async sendPersonalizedEmail(sendEmailDto: any) {
    const { taskId, contactId, template, additionalContext } = sendEmailDto;

    this.logger.log('=== SENDING PERSONALIZED EMAIL ===');
    this.logger.log(`Task ID: ${taskId}`);
    this.logger.log(`Contact ID: ${contactId}`);
    this.logger.log('===================================');

    // 1. Fetch task and event information
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        event: true,
      },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    // 2. Fetch contact information
    const contact = await this.prisma.contact.findUnique({
      where: { id: contactId },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with ID ${contactId} not found`);
    }

    // 3. Build context for AI personalization
    const personalizationContext = {
      eventName: task.event?.name,
      eventDate: task.event?.eventDate,
      startTime: task.event?.startTime,
      endTime: task.event?.endTime,
      city: task.event?.city,
      venue: task.event?.venue,
      attendeeCount: task.event?.attendeeCount,
      details: task.event?.details,
      taskName: task.name,
      taskType: task.type,
      budget: task.budget,
      foodPreferences: task.foodCateringPreferences,
      contactName: contact.name,
      contactCategory: contact.category,
      contactCompany: contact.name,
      recipientEmail: contact.email,
      ...additionalContext,
    };

    this.logger.log('Personalization context:');
    this.logger.log(JSON.stringify(personalizationContext, null, 2));

    // 4. Use AI to personalize the template
    const personalizedEmail = await this.personalizeEmailTemplate(
      template,
      personalizationContext,
    );

    this.logger.log('Personalized email generated:');
    this.logger.log(`Subject: ${personalizedEmail.subject}`);
    this.logger.log(`Body length: ${personalizedEmail.body.length} characters`);

    // 5. Save the personalized email to database
    // First, ensure workflow exists or create it
    const workflowId = `task-${taskId}-workflow`;
    const workflow = await this.prisma.emailWorkflow.upsert({
      where: { id: workflowId },
      update: {},
      create: {
        id: workflowId,
        name: `${task.name} - Email Campaign`,
        type: 'venue-scouting',
        eventId: task.eventId,
        taskId: task.id,
        status: 'active',
      },
    });

    // Build final body with signature if available
    const finalBody = personalizedEmail.signature
      ? `${personalizedEmail.body}\n\n${personalizedEmail.signature}`
      : personalizedEmail.body;

    // Then create the email
    const savedEmail = await this.prisma.email.create({
      data: {
        workflowId: workflow.id,
        ...(task.eventId && { eventId: task.eventId }),
        taskId: task.id,
        recipientType: 'contact',
        recipientId: contact.id,
        recipientEmail: contact.email || '',
        recipientName: contact.name,
        contactId: contact.id,
        subject: personalizedEmail.subject,
        body: finalBody,
        stage: 'initial-inquiry',
        status: 'draft', // Will be 'sent' after actual sending
        metadata: {
          personalizedAt: new Date().toISOString(),
          originalTemplate: template,
          personalizationContext,
          signature: personalizedEmail.signature,
        },
      },
      include: {
        contact: true,
        task: true,
        event: true,
      },
    });

    this.logger.log(`Email saved to database with ID: ${savedEmail.id}`);

    // 6. Actually send the email via email service
    this.logger.log('📧 Attempting to send email...');

    try {
      const emailResult = await this.emailService.sendEmail({
        to: contact.email || '',
        subject: personalizedEmail.subject,
        html: finalBody,
      });

      if (emailResult.success) {
        // Update email status to sent
        await this.prisma.email.update({
          where: { id: savedEmail.id },
          data: {
            status: 'sent',
            sentAt: new Date(),
          },
        });

        this.logger.log(`✅ Email sent successfully to ${contact.email}`);

        return {
          success: true,
          email: {
            ...savedEmail,
            status: 'sent',
            sentAt: new Date(),
          },
          message: 'Email personalized and sent successfully',
          emailServiceResult: emailResult,
        };
      } else {
        // Update email status to failed
        await this.prisma.email.update({
          where: { id: savedEmail.id },
          data: {
            status: 'failed',
          },
        });

        this.logger.warn(`⚠️  Email saved but not sent: ${emailResult.error}`);

        return {
          success: true,
          email: {
            ...savedEmail,
            status: 'failed',
          },
          message: 'Email personalized but sending failed',
          error: emailResult.error,
          note: 'Email saved as failed. Configure SMTP settings to enable sending.',
        };
      }
    } catch (error) {
      this.logger.error('❌ Error sending email:', error);

      // Update status to failed
      await this.prisma.email.update({
        where: { id: savedEmail.id },
        data: {
          status: 'failed',
        },
      });

      return {
        success: true,
        email: {
          ...savedEmail,
          status: 'failed',
        },
        message: 'Email personalized but sending failed',
        error: error.message,
      };
    }
  }

  /**
   * Personalize and send emails to multiple contacts (bulk email)
   */
  async sendBulkEmails(sendBulkDto: any) {
    const { taskId, contactIds, template, additionalContext } = sendBulkDto;

    this.logger.log('=== SENDING BULK EMAILS ===');
    this.logger.log(`Task ID: ${taskId}`);
    this.logger.log(`Number of contacts: ${contactIds.length}`);
    this.logger.log('===========================');

    const results: Array<{
      contactId: string;
      success: boolean;
      emailId: string;
      recipientEmail: string;
    }> = [];
    const errors: Array<{
      contactId: string;
      success: boolean;
      error: string;
    }> = [];

    // Process each contact
    for (const contactId of contactIds) {
      try {
        this.logger.log(`Processing contact: ${contactId}`);

        const result = await this.sendPersonalizedEmail({
          taskId,
          contactId,
          template,
          additionalContext,
        });

        results.push({
          contactId,
          success: true,
          emailId: result.email.id,
          recipientEmail: result.email.recipientEmail,
        });

        this.logger.log(`✅ Email created for contact ${contactId}`);
      } catch (error) {
        this.logger.error(
          `❌ Failed to create email for contact ${contactId}:`,
          error.message,
        );
        errors.push({
          contactId,
          success: false,
          error: error.message,
        });
      }
    }

    this.logger.log('=== BULK EMAIL SUMMARY ===');
    this.logger.log(`Total contacts: ${contactIds.length}`);
    this.logger.log(`Successful: ${results.length}`);
    this.logger.log(`Failed: ${errors.length}`);
    this.logger.log('==========================');

    return {
      success: true,
      total: contactIds.length,
      succeeded: results.length,
      failed: errors.length,
      results,
      errors,
      message: `Bulk email operation completed: ${results.length} successful, ${errors.length} failed`,
    };
  }

  /**
   * Use AI to personalize an email template with specific context
   */
  private async personalizeEmailTemplate(
    template: { subject: string; body: string; signature?: string },
    context: Record<string, any>,
  ): Promise<{ subject: string; body: string; signature?: string }> {
    this.logger.log('Personalizing email template with AI...');

    // Build the prompt for AI
    const systemPrompt = `You are an expert email writer. Your task is to personalize an email template by:
1. Replacing placeholders like {{PLACEHOLDER_NAME}} with actual values from the context
2. Making the email sound natural and personalized for the specific recipient
3. Maintaining a professional and friendly tone
4. Ensuring all important details are included
5. IMPORTANT: Do NOT include any signature, sign-off, or closing phrases in the body. The signature will be added separately.

Write in plain text format without markdown formatting. Do NOT use bold (**text**), italics, bullet points, or any markdown syntax.`;

    const userPrompt = `Please personalize this email template using the provided context.

EMAIL TEMPLATE:
Subject: ${template.subject}
Body: ${template.body}
${template.signature ? `Signature: ${template.signature}` : ''}

CONTEXT:
${JSON.stringify(context, null, 2)}

INSTRUCTIONS:
- Replace all placeholders like {{EVENT_NAME}}, {{RECIPIENT_NAME}}, etc. with actual values from the context
- Make the email sound natural and personalized
- Keep the professional tone
- Do NOT include signature or closing in the body
- Return ONLY the personalized email in the exact format requested.
- If a signature template is provided or sender fields exist in context (e.g., senderName, senderCompany, senderEmail, senderPhone), also return a personalized signature string using only those values. Do not invent missing details.`;

    try {
      // Use the existing email generation service's Gemini client
      const personalizedContent =
        await this.emailGenerationService.personalizeEmail(
          systemPrompt,
          userPrompt,
        );

      return personalizedContent;
    } catch (error) {
      this.logger.error('Error personalizing email:', error);

      // Fallback: Simple placeholder replacement
      this.logger.log('Falling back to simple placeholder replacement');
      return this.simplePersonalization(template, context);
    }
  }

  /**
   * Fallback method for simple placeholder replacement
   */
  private simplePersonalization(
    template: { subject: string; body: string; signature?: string },
    context: Record<string, any>,
  ): { subject: string; body: string; signature?: string } {
    let subject = template.subject;
    let body = template.body;
    let signature = template.signature || '';

    // Common placeholder mappings
    const placeholders = {
      '{{EVENT_NAME}}': context.eventName || 'the event',
      '{{EVENT_DATE}}': context.eventDate
        ? new Date(context.eventDate).toLocaleDateString()
        : '[DATE]',
      '{{CITY}}': context.city || '[CITY]',
      '{{VENUE_NAME}}': context.venue || '[VENUE]',
      '{{EXPECTED_ATTENDEES}}': context.attendeeCount?.toString() || '[NUMBER]',
      '{{RECIPIENT_NAME}}':
        context.vendorName || context.recipientName || '[NAME]',
      '{{RECIPIENT_COMPANY}}':
        context.vendorCompany ||
        context.recipientCompany ||
        context.vendorName ||
        '[COMPANY]',
      '{{SENDER_NAME}}': context.senderName || '[SENDER NAME]',
      '{{SENDER_COMPANY}}': context.senderCompany || '[SENDER COMPANY]',
      '{{SENDER_EMAIL}}': context.senderEmail || '[SENDER EMAIL]',
      '{{SENDER_PHONE}}': context.senderPhone || '[SENDER PHONE]',
      '{{BUDGET}}': context.budget || '[BUDGET]',
      '{{START_TIME}}': context.startTime || '[START TIME]',
      '{{END_TIME}}': context.endTime || '[END TIME]',
    };

    // Replace all placeholders
    Object.entries(placeholders).forEach(([placeholder, value]) => {
      subject = subject.replace(new RegExp(placeholder, 'g'), value);
      body = body.replace(new RegExp(placeholder, 'g'), value);
      signature = signature.replace(new RegExp(placeholder, 'g'), value);
    });

    return { subject, body, signature: signature || undefined };
  }

  private createSnippet(content?: string | null): string | null {
    if (!content) {
      return null;
    }
    const normalized = content.replace(/\s+/g, ' ').trim();
    if (!normalized) {
      return null;
    }
    if (normalized.length <= 180) {
      return normalized;
    }
    return `${normalized.slice(0, 180).trimEnd()}...`;
  }
}
