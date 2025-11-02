import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { PrismaService } from '../prisma/prisma.service';
import { GmailService } from '../gmail/gmail.service';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private prisma: PrismaService,
    private gmailService: GmailService,
  ) {}

  /**
   * Extract subject line from email template
   * Looks for "Subject: ..." at the beginning of the template
   */
  private extractSubjectFromTemplate(template: string): string | null {
    // Try to match "Subject: <text>" at the start of the template
    const subjectMatch = template.match(/^Subject:\s*(.+?)(?:\n|$)/i);
    if (subjectMatch && subjectMatch[1]) {
      return subjectMatch[1].trim();
    }
    return null;
  }

  /**
   * Remove subject line from email template body
   */
  private removeSubjectFromTemplate(template: string): string {
    return template.replace(/^Subject:\s*.+?(?:\n|$)/i, '').trim();
  }

  /**
   * Convert plain text email to HTML with proper formatting
   */
  private convertTextToHtml(text: string): string {
    // Split into paragraphs (double line breaks)
    const paragraphs = text.split(/\n\n+/);

    // Convert each paragraph
    const htmlParagraphs = paragraphs.map((para) => {
      // Check if it's a numbered list item
      if (/^\d+\./.test(para.trim())) {
        // Handle numbered lists
        const items = para.split(/\n(?=\d+\.)/);
        const listItems = items
          .map((item) => {
            const content = item.replace(/^\d+\.\s*/, '').trim();
            return `<li>${this.escapeHtml(content)}</li>`;
          })
          .join('\n');
        return `<ol>${listItems}</ol>`;
      }

      // Check if it's a bullet list
      if (/^[-*•]/.test(para.trim())) {
        const items = para.split(/\n(?=[-*•])/);
        const listItems = items
          .map((item) => {
            const content = item.replace(/^[-*•]\s*/, '').trim();
            return `<li>${this.escapeHtml(content)}</li>`;
          })
          .join('\n');
        return `<ul>${listItems}</ul>`;
      }

      // Regular paragraph - convert single line breaks to <br>
      const lines = para
        .split('\n')
        .map((line) => this.escapeHtml(line.trim()))
        .filter((line) => line);
      if (lines.length === 0) return '';
      if (lines.length === 1) return `<p>${lines[0]}</p>`;
      return `<p>${lines.join('<br>')}</p>`;
    });

    // Wrap in basic HTML structure for better email rendering
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
    }
    p {
      margin: 0 0 16px 0;
    }
    ol, ul {
      margin: 0 0 16px 0;
      padding-left: 24px;
    }
    li {
      margin-bottom: 8px;
    }
  </style>
</head>
<body>
${htmlParagraphs.join('\n')}
</body>
</html>`.trim();
  }

  /**
   * Escape HTML special characters
   */
  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return text.replace(/[&<>"']/g, (char) => map[char]);
  }

  /**
   * Replace placeholders in email template with actual values
   */
  private replacePlaceholders(
    text: string,
    context: {
      recipientName?: string;
      recipientCompany?: string;
      recipientEmail?: string;
      eventName?: string;
      eventDate?: Date;
      startTime?: string;
      endTime?: string;
      city?: string;
      venue?: string;
      attendeeCount?: number;
      senderName?: string;
      senderCompany?: string;
      senderEmail?: string;
      senderPhone?: string;
      [key: string]: any;
    },
  ): string {
    let result = text;

    // Define placeholder mappings
    const placeholders: Record<string, string> = {
      '{{RECIPIENT_NAME}}':
        context.recipientName || context.recipientCompany || '[Recipient]',
      '{{RECIPIENT_COMPANY}}':
        context.recipientCompany || context.recipientName || '[Company]',
      '{{RECIPIENT_EMAIL}}': context.recipientEmail || '',
      '{{EVENT_NAME}}': context.eventName || '[Event]',
      '{{EVENT_DATE}}': context.eventDate
        ? new Date(context.eventDate).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })
        : '[Date]',
      '{{START_TIME}}': context.startTime || '[Start Time]',
      '{{END_TIME}}': context.endTime || '[End Time]',
      '{{CITY}}': context.city || '[City]',
      '{{VENUE}}': context.venue || '[Venue]',
      '{{VENUE_NAME}}': context.venue || '[Venue]',
      '{{EXPECTED_ATTENDEES}}': context.attendeeCount?.toString() || '[Number]',
      '{{ATTENDEE_COUNT}}': context.attendeeCount?.toString() || '[Number]',
      '{{SENDER_NAME}}': context.senderName || '[Your Name]',
      '{{SENDER_COMPANY}}': context.senderCompany || '[Your Company]',
      '{{SENDER_EMAIL}}': context.senderEmail || '[Your Email]',
      '{{SENDER_PHONE}}': context.senderPhone || '[Your Phone]',
    };

    // Replace all placeholders
    Object.entries(placeholders).forEach(([placeholder, value]) => {
      result = result.replace(
        new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
        value,
      );
    });

    return result;
  }

  /**
   * Figure out which user's Gmail account should be used for sending
   * Priority:
   *   1. Explicit userId that already has Gmail connected
   *   2. First event owner with a connected Gmail account
   */
  private async resolveEmailSenderUserId(
    userId: string | undefined,
    eventId: string,
  ): Promise<{ userId: string; usedFallback: boolean }> {
    if (userId) {
      const requestingUser = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, gmailConnected: true, gmailAccessToken: true },
      });

      if (requestingUser?.gmailConnected && requestingUser.gmailAccessToken) {
        return { userId: requestingUser.id, usedFallback: false };
      }

      this.logger.warn(
        `Provided user ${userId} ${requestingUser ? 'does not have a connected Gmail account' : 'was not found'}; checking event owners for fallback.`,
      );
    }

    const fallbackOwner = await this.prisma.eventUser.findFirst({
      where: {
        eventId,
        user: {
          gmailConnected: true,
          gmailAccessToken: { not: null },
        },
      },
      orderBy: { createdAt: 'asc' },
      select: { userId: true },
    });

    if (fallbackOwner) {
      this.logger.log(
        `Using event owner ${fallbackOwner.userId} for Gmail email sending.`,
      );
      return { userId: fallbackOwner.userId, usedFallback: true };
    }

    throw new BadRequestException(
      'No Gmail-connected user is available to send emails. Connect Gmail from your account settings and try again.',
    );
  }

  async create(createTaskDto: CreateTaskDto) {
    this.logger.log('=== CREATE TASK SERVICE CALLED ===');
    this.logger.log('All fields received from frontend:');
    this.logger.log(`- name: ${createTaskDto.name}`);
    this.logger.log(`- type: ${createTaskDto.type || 'not provided'}`);
    this.logger.log(
      `- workflowId: ${createTaskDto.workflowId || 'not provided'}`,
    );
    this.logger.log(
      `- decisionDate: ${createTaskDto.decisionDate || 'not provided'}`,
    );
    this.logger.log(
      `- decisionTime: ${createTaskDto.decisionTime || 'not provided'}`,
    );
    this.logger.log(`- budget: ${createTaskDto.budget || 'not provided'}`);
    this.logger.log(
      `- foodCateringPreferences: ${createTaskDto.foodCateringPreferences || 'not provided'}`,
    );
    this.logger.log(
      `- additionalDetails: ${createTaskDto.additionalDetails || 'not provided'}`,
    );
    this.logger.log(
      `- emailTemplate: ${createTaskDto.emailTemplate ? `YES (${createTaskDto.emailTemplate.length} characters)` : 'not provided'}`,
    );
    this.logger.log(`- eventId: ${createTaskDto.eventId}`);
    this.logger.log(
      `- contactIds: ${createTaskDto.contactIds ? `[${createTaskDto.contactIds.join(', ')}]` : 'not provided'}`,
    );
    this.logger.log(`- userId: ${createTaskDto.userId || 'not provided'}`);
    this.logger.log('===================================');

    const { contactIds, userId, workflowId, ...taskData } = createTaskDto;

    // If workflow is specified, get the first stage
    let firstStageId: string | undefined;
    if (workflowId) {
      const firstStage = await this.prisma.workflowStage.findFirst({
        where: { workflowId },
        orderBy: { order: 'asc' },
      });

      if (firstStage) {
        firstStageId = firstStage.id;
        this.logger.log(
          `📍 Task will start at stage: ${firstStage.name} (order: ${firstStage.order})`,
        );
      } else {
        this.logger.warn(`⚠️  Workflow ${workflowId} has no stages defined`);
      }
    }

    // Create the task
    const task = await this.prisma.task.create({
      data: {
        ...taskData,
        ...(taskData.decisionDate && {
          decisionDate: new Date(taskData.decisionDate),
        }),
        ...(workflowId && {
          workflowId,
          workflowStatus: 'in_progress',
        }),
        ...(firstStageId && { currentStageId: firstStageId }),
        ...(contactIds &&
          contactIds.length > 0 && {
            taskContacts: {
              create: contactIds.map((contactId) => ({
                contact: { connect: { id: contactId } },
              })),
            },
          }),
      },
      include: {
        subtasks: true,
        event: true,
        workflow: true,
        currentStage: true,
        taskContacts: {
          include: {
            contact: true,
          },
        },
      },
    });

    this.logger.log(`✅ Task created with ID: ${task.id}`);

    // Create initial stage history entry
    if (firstStageId) {
      await this.prisma.taskStageHistory.create({
        data: {
          taskId: task.id,
          stageId: firstStageId,
          notes: 'Task created and automatically moved to first stage',
        },
      });
      this.logger.log(`📝 Stage history created for initial stage`);
    }

    // Send emails to contacts if emailTemplate is provided
    if (taskData.emailTemplate && contactIds && contactIds.length > 0) {
      // Extract subject from email template if present
      const extractedSubject = this.extractSubjectFromTemplate(
        taskData.emailTemplate,
      );
      const emailSubject =
        extractedSubject || `${task.name} - ${task.event?.name || 'Event'}`;
      const emailBodyText = extractedSubject
        ? this.removeSubjectFromTemplate(taskData.emailTemplate)
        : taskData.emailTemplate;

      // Convert plain text to HTML for proper formatting
      const emailBodyHtml = this.convertTextToHtml(emailBodyText);

      this.logger.log(`📝 Email subject: ${emailSubject}`);

      // Fetch all contacts
      const contacts = await this.prisma.contact.findMany({
        where: {
          id: { in: contactIds },
        },
      });

      let effectiveUserId: string;
      let usedFallback = false;
      try {
        const resolvedUser = await this.resolveEmailSenderUserId(
          userId,
          task.eventId,
        );
        effectiveUserId = resolvedUser.userId;
        usedFallback = resolvedUser.usedFallback;
      } catch (resolveError) {
        this.logger.error(
          `❌ Unable to determine a Gmail-connected user for task ${task.id}: ${resolveError.message}`,
        );

        (task as any).emailResults = {
          total: contacts.length,
          succeeded: 0,
          failed: contacts.length,
          details: contacts.map((contact) => ({
            success: false,
            contact: contact.name,
            error: resolveError.message,
          })),
        };

        return task;
      }

      this.logger.log(
        `📧 Sending emails to ${contacts.length} contact(s) using user ID: ${effectiveUserId}${usedFallback ? ' (event owner fallback)' : ''}...`,
      );

      // Get sender information from the user
      const senderUser = await this.prisma.user.findUnique({
        where: { id: effectiveUserId },
        include: { organization: true },
      });

      // Send email to each contact
      const emailPromises = contacts.map(async (contact) => {
        try {
          this.logger.log(
            `📤 Sending email to ${contact.name} (${contact.email})`,
          );

          // Build context for placeholder replacement
          const placeholderContext = {
            recipientName: contact.name,
            recipientCompany: contact.name, // Use contact name as company fallback
            recipientEmail: contact.email || undefined,
            eventName: task.event?.name,
            eventDate: task.event?.eventDate,
            startTime: task.event?.startTime || undefined,
            endTime: task.event?.endTime || undefined,
            city: task.event?.city || undefined,
            venue: task.event?.venue || undefined,
            attendeeCount: task.event?.attendeeCount || undefined,
            senderName: senderUser?.name || undefined,
            senderCompany: senderUser?.organization?.name || undefined,
            senderEmail:
              senderUser?.gmailEmail || senderUser?.email || undefined,
            senderPhone: undefined, // Phone not in organization schema yet
          };

          // Replace placeholders in subject and body
          const personalizedSubject = this.replacePlaceholders(
            emailSubject,
            placeholderContext,
          );
          const personalizedBodyText = this.replacePlaceholders(
            emailBodyText,
            placeholderContext,
          );
          const personalizedBodyHtml =
            this.convertTextToHtml(personalizedBodyText);

          this.logger.log(`📝 Personalized email for ${contact.name}`);

          const result = await this.gmailService.sendEmail(effectiveUserId, {
            to: contact.email || '',
            subject: personalizedSubject,
            body: personalizedBodyText,
            html: personalizedBodyHtml,
            workflowId: undefined, // You can add workflow support later
            eventId: task.eventId,
            taskId: task.id,
            recipientType: 'contact',
            recipientId: contact.id,
            recipientName: contact.name,
            contactId: contact.id,
            stage: 'initial-inquiry',
            metadata: {
              sentFromTaskCreation: true,
              taskType: task.type,
              category: contact.category,
            },
          });

          this.logger.log(
            `✅ Email sent to ${contact.name}: ${result.messageId}`,
          );
          return {
            success: true,
            contact: contact.name,
            messageId: result.messageId,
          };
        } catch (error) {
          this.logger.error(
            `❌ Failed to send email to ${contact.name}:`,
            error.message,
          );
          return {
            success: false,
            contact: contact.name,
            error: error.message,
          };
        }
      });

      const emailResults = await Promise.all(emailPromises);
      const successCount = emailResults.filter((r) => r.success).length;
      const failCount = emailResults.filter((r) => !r.success).length;

      this.logger.log(
        `📊 Email sending complete: ${successCount} succeeded, ${failCount} failed`,
      );

      // Add email results to the task response
      (task as any).emailResults = {
        total: emailResults.length,
        succeeded: successCount,
        failed: failCount,
        details: emailResults,
      };
    } else {
      if (!taskData.emailTemplate) {
        this.logger.log(
          '⚠️  No email template provided - skipping email sending',
        );
      } else if (!contactIds || contactIds.length === 0) {
        this.logger.log('⚠️  No contacts provided - skipping email sending');
      }
    }

    return task;
  }

  async findAll() {
    return this.prisma.task.findMany({
      include: {
        subtasks: true,
        event: true,
        taskContacts: {
          include: {
            contact: {
              include: {
                emails: {
                  where: {
                    taskId: { not: null },
                  },
                  orderBy: {
                    sentAt: 'desc',
                  },
                },
              },
            },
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
            contact: {
              include: {
                emails: {
                  where: {
                    taskId: id,
                  },
                  orderBy: {
                    sentAt: 'desc',
                  },
                  include: {
                    replies: true,
                  },
                },
              },
            },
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
    const shouldUpdateTemplate =
      emailTemplate && !(existingTask as any).emailTemplate;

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

  /**
   * Get all emails for a task grouped by contact
   * Includes drafts, sent, replied, and failed statuses
   */
  async getEmailsGroupedByContact(taskId: string) {
    // Ensure task exists
    await this.findOne(taskId);

    // Fetch all emails for this task that are tied to contacts
    const emails = await this.prisma.email.findMany({
      where: {
        taskId,
        contactId: { not: null },
      },
      include: {
        contact: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Group by contactId
    const byContact = new Map<
      string,
      { contactId: string; contact: any; emails: any[] }
    >();
    for (const email of emails) {
      const key = email.contactId as string;
      if (!byContact.has(key)) {
        byContact.set(key, {
          contactId: key,
          contact: email.contact,
          emails: [],
        });
      }
      byContact.get(key)!.emails.push(email);
    }

    return Array.from(byContact.values());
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

  /**
   * Move task to next stage in workflow
   */
  async moveToNextStage(taskId: string, notes?: string) {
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

    if (!task.workflowId || !task.workflow) {
      throw new NotFoundException('Task is not associated with a workflow');
    }

    if (!task.currentStageId || !task.currentStage) {
      throw new NotFoundException('Task does not have a current stage');
    }

    // Find the next stage
    const currentOrder = task.currentStage.order;
    const nextStage = task.workflow.stages.find(
      (stage) => stage.order === currentOrder + 1,
    );

    if (!nextStage) {
      // This is the last stage - mark workflow as completed
      this.logger.log(`Task ${taskId} has completed all stages`);

      // Close current stage in history
      await this.prisma.taskStageHistory.updateMany({
        where: {
          taskId,
          stageId: task.currentStageId,
          exitedAt: null,
        },
        data: {
          exitedAt: new Date(),
          notes: notes || 'Stage completed - workflow finished',
        },
      });

      return this.prisma.task.update({
        where: { id: taskId },
        data: {
          workflowStatus: 'completed',
        },
        include: {
          workflow: true,
          currentStage: true,
          stageHistory: {
            include: {
              stage: true,
            },
            orderBy: {
              enteredAt: 'desc',
            },
          },
        },
      });
    }

    this.logger.log(
      `Moving task ${taskId} from stage "${task.currentStage.name}" to "${nextStage.name}"`,
    );

    // Close current stage in history
    await this.prisma.taskStageHistory.updateMany({
      where: {
        taskId,
        stageId: task.currentStageId,
        exitedAt: null,
      },
      data: {
        exitedAt: new Date(),
        notes: notes || `Moved to next stage: ${nextStage.name}`,
      },
    });

    // Create new stage history entry
    await this.prisma.taskStageHistory.create({
      data: {
        taskId,
        stageId: nextStage.id,
        notes: notes || `Entered stage: ${nextStage.name}`,
      },
    });

    // Update task's current stage
    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        currentStageId: nextStage.id,
      },
      include: {
        workflow: true,
        currentStage: true,
        stageHistory: {
          include: {
            stage: true,
          },
          orderBy: {
            enteredAt: 'desc',
          },
        },
      },
    });
  }

  /**
   * Move task to a specific stage
   */
  async moveToStage(taskId: string, stageId: string, notes?: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        workflow: {
          include: {
            stages: true,
          },
        },
        currentStage: true,
      },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    if (!task.workflowId) {
      throw new NotFoundException('Task is not associated with a workflow');
    }

    // Verify the stage belongs to the task's workflow
    const targetStage = task.workflow?.stages.find((s) => s.id === stageId);
    if (!targetStage) {
      throw new NotFoundException('Stage does not belong to task workflow');
    }

    if (task.currentStageId === stageId) {
      this.logger.log(
        `Task ${taskId} is already in stage "${targetStage.name}"`,
      );
      return task;
    }

    this.logger.log(
      `Moving task ${taskId} from stage "${task.currentStage?.name || 'none'}" to "${targetStage.name}"`,
    );

    // Close current stage in history if exists
    if (task.currentStageId) {
      await this.prisma.taskStageHistory.updateMany({
        where: {
          taskId,
          stageId: task.currentStageId,
          exitedAt: null,
        },
        data: {
          exitedAt: new Date(),
          notes: notes || `Moved to stage: ${targetStage.name}`,
        },
      });
    }

    // Create new stage history entry
    await this.prisma.taskStageHistory.create({
      data: {
        taskId,
        stageId,
        notes: notes || `Moved to stage: ${targetStage.name}`,
      },
    });

    // Update task's current stage
    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        currentStageId: stageId,
        workflowStatus: 'in_progress',
      },
      include: {
        workflow: true,
        currentStage: true,
        stageHistory: {
          include: {
            stage: true,
          },
          orderBy: {
            enteredAt: 'desc',
          },
        },
      },
    });
  }

  /**
   * Get stage history for a task
   */
  async getStageHistory(taskId: string) {
    const task = await this.findOne(taskId);

    return this.prisma.taskStageHistory.findMany({
      where: { taskId },
      include: {
        stage: {
          include: {
            workflow: true,
          },
        },
      },
      orderBy: {
        enteredAt: 'asc',
      },
    });
  }
}
