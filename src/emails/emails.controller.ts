import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { GmailService } from '../gmail/gmail.service';

@ApiTags('emails')
@Controller('emails')
export class EmailsController {
  private readonly logger = new Logger(EmailsController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gmailService: GmailService,
  ) {}

  /**
   * Get all draft emails for a user
   */
  @Get('drafts')
  @ApiOperation({ summary: 'Get all draft emails pending review' })
  @ApiQuery({ name: 'userId', required: true })
  @ApiResponse({ status: 200, description: 'Returns list of draft emails' })
  async getDrafts(@Query('userId') userId: string) {
    this.logger.log(`Fetching draft emails for user: ${userId}`);

    if (!userId) {
      throw new BadRequestException('userId is required');
    }

    // Find all draft emails that need approval
    const drafts = await this.prisma.email.findMany({
      where: {
        status: 'draft',
      },
      include: {
        workflow: true,
        event: true,
        task: true,
        contact: true,
        attendee: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    this.logger.log(`Found ${drafts.length} draft email(s)`);

    return drafts;
  }

  /**
   * Get all emails in a thread
   */
  @Get('thread/:threadId')
  @ApiOperation({ summary: 'Get all emails in a thread from database' })
  @ApiQuery({ name: 'userId', required: true })
  @ApiResponse({ status: 200, description: 'Returns thread emails' })
  async getThreadEmails(
    @Param('threadId') threadId: string,
    @Query('userId') userId: string,
  ) {
    this.logger.log(`Fetching thread emails: ${threadId}`);

    const emails = await this.prisma.email.findMany({
      where: { gmailThreadId: threadId },
      orderBy: { sentAt: 'asc' },
      include: {
        event: true,
        task: true,
        contact: true,
        attendee: true,
      },
    });

    return emails;
  }

  /**
   * Send a draft email (approve and send)
   */
  @Post('send-draft/:draftId')
  @ApiOperation({ summary: 'Approve and send a draft email' })
  @ApiResponse({ status: 200, description: 'Draft sent successfully' })
  async sendDraft(
    @Param('draftId') draftId: string,
    @Body('userId') userId: string,
    @Body('subject') newSubject?: string,
    @Body('body') newBody?: string,
  ) {
    this.logger.log(`Sending draft email: ${draftId}`);

    if (!userId) {
      throw new BadRequestException('userId is required');
    }

    // Get the draft email
    const draft = await this.prisma.email.findUnique({
      where: { id: draftId },
    });

    if (!draft) {
      throw new BadRequestException('Draft email not found');
    }

    if (draft.status !== 'draft') {
      throw new BadRequestException('Email is not a draft');
    }

    // Use updated subject/body if provided
    const subject = newSubject || draft.subject;
    const body = newBody || draft.body;

    // If sending within an existing thread, fetch last message headers to satisfy Gmail threading preconditions
    let inReplyTo: string | undefined;
    let references: string | undefined;
    let finalSubject = subject;
    if (draft.gmailThreadId) {
      try {
        const last = await this.gmailService.getLastMessageHeaders(
          userId,
          draft.gmailThreadId,
        );
        if (last?.messageIdHeader) {
          inReplyTo = last.messageIdHeader;
          // Build References header including prior refs + last message-id
          if (last.references) {
            // Ensure last.messageIdHeader is appended if not present
            const hasMsg = last.references
              .split(/\s+/)
              .some(
                (r) =>
                  r.replace(/[<>]/g, '') ===
                  last.messageIdHeader?.replace(/[<>]/g, ''),
              );
            references = hasMsg
              ? last.references
              : `${last.references} ${last.messageIdHeader}`.trim();
          } else {
            references = last.messageIdHeader;
          }
        }
        // Ensure reply subject uses Re: if not already
        if (last?.subject && !/^\s*(re:)/i.test(finalSubject || '')) {
          finalSubject = `Re: ${last.subject}`;
        }
      } catch (e) {
        this.logger.warn(
          `Could not fetch last message headers for thread ${draft.gmailThreadId}: ${e?.message || e}`,
        );
      }
    }

    // Send the email via Gmail
    const result = await this.gmailService.sendEmail(userId, {
      to: draft.recipientEmail,
      subject: finalSubject,
      body: body,
      html: body, // Treat as HTML
      threadId: draft.gmailThreadId || undefined,
      inReplyTo,
      references,
      workflowId: draft.workflowId,
      eventId: draft.eventId || undefined,
      taskId: draft.taskId || undefined,
      recipientType: draft.recipientType,
      recipientId: draft.recipientId || undefined,
      recipientName: draft.recipientName || undefined,
      contactId: draft.contactId || undefined,
      attendeeId: draft.attendeeId || undefined,
      stage: draft.stage,
      parentEmailId: draft.parentEmailId || undefined,
      metadata: {
        ...(draft.metadata as any),
        draftId: draftId,
        approvedAt: new Date(),
      },
    });

    // Update the existing draft row to 'sent' so the frontend can seamlessly
    // transition the same item without reloading a new ID.
    const updatedMetadata: any = {
      ...(draft.metadata as any),
      needsApproval: false,
      approvedAt: new Date(),
      sentFromDraft: true,
    };

    const updatedDraft = await this.prisma.email.update({
      where: { id: draftId },
      data: {
        status: 'sent',
        gmailMessageId: result.messageId,
        gmailThreadId: result.threadId || draft.gmailThreadId,
        sentAt: new Date(),
        updatedAt: new Date(),
        metadata: updatedMetadata,
      },
    });

    // Avoid duplicate records: GmailService already created a 'sent' row.
    // Remove that auto-created row since we've transitioned the draft itself.
    if (result.emailId) {
      try {
        await this.prisma.email.delete({ where: { id: result.emailId } });
      } catch (e) {
        this.logger.warn(
          `Could not delete auto-created sent email ${result.emailId}: ${e?.message || e}`,
        );
      }
    }

    this.logger.log(
      `✓ Draft sent successfully: ${result.messageId}. Draft updated to 'sent'.`,
    );

    return {
      success: true,
      message: 'Draft sent successfully',
      messageId: result.messageId,
      threadId: result.threadId,
      sent: updatedDraft,
    };
  }

  /**
   * Delete a draft email
   */
  @Delete(':emailId')
  @ApiOperation({ summary: 'Delete an email (draft)' })
  @ApiResponse({ status: 200, description: 'Email deleted successfully' })
  async deleteEmail(@Param('emailId') emailId: string) {
    this.logger.log(`Deleting email: ${emailId}`);

    await this.prisma.email.delete({
      where: { id: emailId },
    });

    return {
      success: true,
      message: 'Email deleted successfully',
    };
  }

  /**
   * Update a draft email
   */
  @Post(':emailId')
  @ApiOperation({ summary: 'Update a draft email' })
  @ApiResponse({ status: 200, description: 'Draft updated successfully' })
  async updateDraft(
    @Param('emailId') emailId: string,
    @Body('subject') subject?: string,
    @Body('body') body?: string,
  ) {
    this.logger.log(`Updating draft email: ${emailId}`);

    const updatedEmail = await this.prisma.email.update({
      where: { id: emailId },
      data: {
        ...(subject && { subject }),
        ...(body && { body }),
        updatedAt: new Date(),
      },
    });

    return {
      success: true,
      message: 'Draft updated successfully',
      email: updatedEmail,
    };
  }
}
