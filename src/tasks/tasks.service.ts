import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { PrismaService } from '../prisma/prisma.service';
import { GmailService } from '../gmail/gmail.service';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);
  
  // Default user ID for email sending (temporary until user management is implemented)
  private readonly DEFAULT_USER_ID = '5f14128c-ec2c-450e-9ca2-9140348de4ff';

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
    this.logger.log(`- userId: ${createTaskDto.userId || 'not provided'}`);
    this.logger.log('===================================');

    const { contactIds, userId, ...taskData } = createTaskDto;

    // Create the task
    const task = await this.prisma.task.create({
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
        event: true,
        taskContacts: {
          include: {
            contact: true,
          },
        },
      },
    });

    this.logger.log(`✅ Task created with ID: ${task.id}`);

    // Use default user ID if not provided (temporary until user management is implemented)
    const effectiveUserId = userId || this.DEFAULT_USER_ID;

    // Send emails to contacts if emailTemplate is provided
    if (taskData.emailTemplate && contactIds && contactIds.length > 0) {
      this.logger.log(`📧 Sending emails to ${contactIds.length} contact(s) using user ID: ${effectiveUserId}${!userId ? ' (default)' : ''}...`);
      
      // Extract subject from email template if present
      const extractedSubject = this.extractSubjectFromTemplate(taskData.emailTemplate);
      const emailSubject = extractedSubject || `${task.name} - ${task.event?.name || 'Event'}`;
      const emailBody = extractedSubject 
        ? this.removeSubjectFromTemplate(taskData.emailTemplate)
        : taskData.emailTemplate;
      
      this.logger.log(`📝 Email subject: ${emailSubject}`);
      
      // Fetch all contacts
      const contacts = await this.prisma.contact.findMany({
        where: {
          id: { in: contactIds },
        },
      });

      // Send email to each contact
      const emailPromises = contacts.map(async (contact) => {
        try {
          this.logger.log(`📤 Sending email to ${contact.name} (${contact.email})`);
          
          const result = await this.gmailService.sendEmail(effectiveUserId, {
            to: contact.email || '',
            subject: emailSubject,
            body: emailBody,
            html: emailBody,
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

          this.logger.log(`✅ Email sent to ${contact.name}: ${result.messageId}`);
          return { success: true, contact: contact.name, messageId: result.messageId };
        } catch (error) {
          this.logger.error(`❌ Failed to send email to ${contact.name}:`, error.message);
          return { success: false, contact: contact.name, error: error.message };
        }
      });

      const emailResults = await Promise.all(emailPromises);
      const successCount = emailResults.filter(r => r.success).length;
      const failCount = emailResults.filter(r => !r.success).length;
      
      this.logger.log(`📊 Email sending complete: ${successCount} succeeded, ${failCount} failed`);
      
      // Add email results to the task response
      (task as any).emailResults = {
        total: emailResults.length,
        succeeded: successCount,
        failed: failCount,
        details: emailResults,
      };
    } else {
      if (!taskData.emailTemplate) {
        this.logger.log('⚠️  No email template provided - skipping email sending');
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
