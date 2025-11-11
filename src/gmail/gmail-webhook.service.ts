import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { gmail_v1 } from 'googleapis';
import { PrismaService } from '../prisma/prisma.service';
import { GmailService } from './gmail.service';
import { EmailGenerationService } from '../email-engine/email-generation.service';
import { CommunicationStageService } from '../email-engine/communication-stage.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailNotificationPayload } from '../notifications/dto/email-notification.dto';
import { AutomationService } from '../automation/automation.service';

/**
 * Gmail Webhook Service
 * Handles Gmail push notifications via Google Cloud Pub/Sub
 *
 * When an email arrives (including replies), Google sends a webhook notification
 * This service processes those notifications and triggers custom handlers
 */
@Injectable()
export class GmailWebhookService {
  private readonly logger = new Logger(GmailWebhookService.name);
  private readonly topicName: string;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private gmailService: GmailService,
    private emailGenerationService: EmailGenerationService,
    private readonly communicationStageService: CommunicationStageService,
    private readonly notificationsService: NotificationsService,
    private readonly automationService: AutomationService,
  ) {
    this.topicName =
      this.configService.get<string>('GMAIL_PUBSUB_TOPIC') ||
      'gmail-notifications';
  }

  /**
   * Enable push notifications for a user's Gmail inbox
   * This tells Gmail to send webhooks when new emails arrive
   */
  async enablePushNotifications(userId: string): Promise<void> {
    try {
      const gmail = await this.gmailService.getGmailClient(userId);
      const projectId = this.configService.get<string>(
        'GOOGLE_CLOUD_PROJECT_ID',
      );

      if (!projectId) {
        throw new Error('GOOGLE_CLOUD_PROJECT_ID not configured');
      }

      const topicName = `projects/${projectId}/topics/${this.topicName}`;

      // Enable push notifications (watch)
      const response = await gmail.users.watch({
        userId: 'me',
        requestBody: {
          topicName: topicName,
          labelIds: ['INBOX'], // Watch inbox messages
          labelFilterAction: 'include',
        },
      });

      const { historyId, expiration } = response.data;

      // Save watch state to database
      // Convert historyId to string in case Gmail returns it as number
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          gmailHistoryId: String(historyId),
          gmailWatchExpiration: expiration
            ? new Date(parseInt(expiration))
            : null,
        },
      });

      this.logger.log(`✅ Push notifications enabled for user ${userId}`);
      this.logger.log(`   History ID: ${historyId}`);
      this.logger.log(
        `   Expires: ${expiration ? new Date(parseInt(expiration)).toISOString() : 'N/A'}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to enable push notifications for user ${userId}:`,
        error.message,
      );
      throw error;
    }
  }

  /**
   * Disable push notifications for a user
   */
  async disablePushNotifications(userId: string): Promise<void> {
    try {
      const gmail = await this.gmailService.getGmailClient(userId);

      await gmail.users.stop({
        userId: 'me',
      });

      // Clear watch state from database
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          gmailHistoryId: null,
          gmailWatchExpiration: null,
        },
      });

      this.logger.log(`✅ Push notifications disabled for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to disable push notifications for user ${userId}:`,
        error.message,
      );
      throw error;
    }
  }

  /**
   * Handle incoming webhook notification from Google Pub/Sub
   * This is called when Gmail sends a push notification
   */
  async handleWebhookNotification(
    notification: GmailWebhookNotification,
  ): Promise<void> {
    try {
      const { emailAddress, historyId } = notification;

      this.logger.log(`📧 Webhook received for: ${emailAddress}`);
      this.logger.log(`   History ID: ${historyId}`);

      // Find user by Gmail email
      const user = await this.prisma.user.findFirst({
        where: { gmailEmail: emailAddress },
      });

      if (!user) {
        this.logger.warn(`No user found for Gmail: ${emailAddress}`);
        return;
      }

      // Get history changes since last known historyId
      await this.processHistoryChanges(user.id, historyId);
    } catch (error) {
      this.logger.error('Error handling webhook notification:', error.message);
      throw error;
    }
  }

  /**
   * Process Gmail history changes to find new messages
   */
  private async processHistoryChanges(
    userId: string,
    newHistoryId: string,
  ): Promise<void> {
    try {
      const gmail = await this.gmailService.getGmailClient(userId);

      // Get last known history ID from database
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { gmailHistoryId: true },
      });

      const startHistoryId = user?.gmailHistoryId;

      if (!startHistoryId) {
        this.logger.log(`ℹ️  No previous history ID found for user ${userId}`);
        this.logger.log(`   Setting initial history ID to: ${newHistoryId}`);

        // Just update the history ID and wait for the next notification
        // This avoids fetching old messages on first setup
        await this.prisma.user.update({
          where: { id: userId },
          data: { gmailHistoryId: String(newHistoryId) },
        });

        this.logger.log(
          `✅ History ID initialized. Will process messages from next notification.`,
        );
        return;
      }

      // Fetch history changes
      this.logger.log(`   Using startHistoryId: ${startHistoryId}`);
      this.logger.log(`   Incoming newHistoryId: ${newHistoryId}`);
      const response = await gmail.users.history.list({
        userId: 'me',
        startHistoryId: startHistoryId,
        historyTypes: ['messageAdded', 'labelAdded'],
      });

      const { history } = response.data;

      if (!history || history.length === 0) {
        this.logger.log('No new messages in history');

        // Boundary fallback: try requesting from previous history id (off-by-one safety)
        try {
          const minusOne = (BigInt(startHistoryId) - 1n).toString();
          this.logger.log(
            `   Trying boundary fallback with startHistoryId-1: ${minusOne}`,
          );
          const response2 = await gmail.users.history.list({
            userId: 'me',
            startHistoryId: minusOne,
            historyTypes: ['messageAdded', 'labelAdded'],
          });
          const history2 = response2.data.history || [];
          if (history2.length > 0) {
            this.logger.log(
              `📬 Boundary fallback found ${history2.length} history record(s)`,
            );
            for (const record of history2) {
              if (record.messagesAdded) {
                this.logger.log(
                  `   Processing ${record.messagesAdded.length} new message(s) [boundary]`,
                );
                for (const added of record.messagesAdded) {
                  if (added.message) {
                    await this.handleNewMessage(userId, added.message);
                  }
                }
              }
            }
          } else {
            // Recent inbox fallback: scan recent INBOX messages and process ones that belong to known threads
            await this.processRecentInboxFallback(userId, gmail);
          }
        } catch (e) {
          this.logger.warn(`Boundary fallback failed: ${e?.message || e}`);
          await this.processRecentInboxFallback(userId, gmail);
        }

        // Update history ID even if no messages (or after fallbacks)
        await this.prisma.user.update({
          where: { id: userId },
          data: { gmailHistoryId: String(newHistoryId) },
        });
        return;
      }

      this.logger.log(`📬 Found ${history.length} history record(s)`);

      // Process each history record
      for (const record of history) {
        if (record.messagesAdded) {
          this.logger.log(
            `   Processing ${record.messagesAdded.length} new message(s)`,
          );
          for (const added of record.messagesAdded) {
            if (added.message) {
              await this.handleNewMessage(userId, added.message);
            }
          }
        }
      }

      // Update history ID in database
      // Convert to string in case it's returned as number
      await this.prisma.user.update({
        where: { id: userId },
        data: { gmailHistoryId: String(newHistoryId) },
      });
    } catch (error) {
      this.logger.error('Error processing history changes:', error.message);
      throw error;
    }
  }

  /**
   * Fallback: scan recent INBOX messages and process those that belong to known threads
   * Useful when history listing returns empty
   */
  private async processRecentInboxFallback(
    userId: string,
    gmail: gmail_v1.Gmail,
  ): Promise<void> {
    try {
      this.logger.log(
        '🔎 Fallback: scanning recent INBOX messages for known threads',
      );
      const list = await gmail.users.messages.list({
        userId: 'me',
        labelIds: ['INBOX'],
        maxResults: 10,
        q: 'newer_than:2d',
      });

      const refs = list.data.messages || [];
      if (refs.length === 0) {
        this.logger.log('   No recent INBOX messages found in fallback');
        return;
      }

      for (const ref of refs) {
        if (!ref.id) continue;

        // Skip if message already in DB
        const existsByMsg = await this.prisma.email.findFirst({
          where: { gmailMessageId: ref.id },
        });
        if (existsByMsg) {
          continue;
        }

        // Fetch full message to get threadId
        const full = await gmail.users.messages.get({
          userId: 'me',
          id: ref.id,
          format: 'full',
        });
        const msg = full.data;
        if (!msg.threadId) continue;

        // Only process if this thread exists in our DB (reply to a platform-sent email)
        const existsByThread = await this.prisma.email.findFirst({
          where: { gmailThreadId: msg.threadId },
        });
        if (!existsByThread) continue;

        this.logger.log(
          `   Fallback processing message ${ref.id} in thread ${msg.threadId}`,
        );
        await this.handleNewMessage(userId, msg);
      }
    } catch (error) {
      this.logger.error('Fallback inbox scan failed:', error?.message || error);
    }
  }

  /**
   * Handle a new message (email received)
   * THIS IS WHERE YOU ADD YOUR CUSTOM LOGIC
   */
  private async handleNewMessage(
    userId: string,
    message: gmail_v1.Schema$Message,
  ): Promise<void> {
    try {
      const { id, threadId } = message;

      this.logger.log(`📨 New message received!`);
      this.logger.log(`   Message ID: ${id}`);
      this.logger.log(`   Thread ID: ${threadId}`);

      // Check if this thread exists in our emails table
      const existingEmail = await this.prisma.email.findFirst({
        where: { gmailThreadId: threadId },
      });

      // Get full message details (used in both branches)
      const gmail = await this.gmailService.getGmailClient(userId);
      const fullMessage = await gmail.users.messages.get({
        userId: 'me',
        id: id!,
        format: 'full',
      });
      const parsedMessageRaw = this.parseMessage(fullMessage.data);
      // Sanitize the body to only include the current reply (remove quoted history)
      const sanitizedBody = this.sanitizeReplyBody(parsedMessageRaw.body || '');
      const parsedMessage = { ...parsedMessageRaw, body: sanitizedBody };

      this.logger.log(`   From: ${parsedMessage.from}`);
      this.logger.log(`   Subject: ${parsedMessage.subject}`);
      this.logger.log(`   Snippet: ${parsedMessage.snippet}`);

      // Get user's Gmail email to check if they sent this message
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { gmailEmail: true },
      });

      // Check if this message is from the user themselves (skip if so)
      if (user?.gmailEmail && parsedMessage.from.includes(user.gmailEmail)) {
        this.logger.log(
          `⏭️  Message is from user (${user.gmailEmail}) - skipping reply generation`,
        );
        return;
      }

      // Optional: Log-only mode for quick debugging (no DB writes, no AI)
      const logOnly =
        (
          this.configService.get<string>('GMAIL_WEBHOOK_LOG_ONLY') || ''
        ).toLowerCase() === 'true';
      if (logOnly) {
        this.logger.log('=== INBOUND EMAIL (LOG-ONLY MODE) ===');
        this.logger.log(`From: ${parsedMessage.from}`);
        this.logger.log(`To: ${parsedMessage.to}`);
        this.logger.log(`Subject: ${parsedMessage.subject}`);
        this.logger.log(
          `Date: ${parsedMessage.date?.toISOString?.() || parsedMessage.date}`,
        );
        const bodyPreview = (parsedMessage.body || '').slice(0, 1200);
        this.logger.log('Body (truncated to 1200 chars):');
        this.logger.log(bodyPreview || '(empty)');
        this.logger.log('====================================');
        return;
      }

      // If thread not in DB, ignore (only process replies to our threads)
      if (!existingEmail) {
        this.logger.log(
          `⏭️  Thread ${threadId} not found in DB. Ignoring inbound message.`,
        );
        return;
      }

      this.logger.log(
        `✅ Thread ${threadId} found in emails table - processing message`,
      );

      this.logger.log(
        `✅ Message is from external party - processing as reply`,
      );

      // 🎯 YOUR CUSTOM LOGIC HERE
      await this.executeCustomHandler(userId, parsedMessage);
    } catch (error) {
      this.logger.error('Error handling new message:', error.message);
    }
  }

  /**
   * Execute custom handler when email is received
   * ADD YOUR BUSINESS LOGIC HERE
   */
  private async executeCustomHandler(
    userId: string,
    message: any,
  ): Promise<void> {
    this.logger.log('🎯 Executing custom handler for new email');

    // Since we already filtered for threads that exist in our database,
    // any message here is a reply to an email we sent
    await this.handleEmailReply(userId, message);

    // Example 2: Check if it's from a specific contact
    const contact = await this.prisma.contact.findFirst({
      where: { email: { contains: message.from } },
    });

    if (contact) {
      this.logger.log(`📧 Email from contact: ${contact.name}`);
      await this.handleContactEmail(userId, contact.id, message);
    }

    // Example 3: Update email status in database
    await this.updateEmailStatus(message.threadId, message.id);

    // Example 4: Trigger workflow or notification
    // await this.triggerWorkflow(userId, message);
    // await this.sendSlackNotification(message);
  }

  /**
   * Handle email reply (when someone replies to your sent email)
   */
  private async handleEmailReply(userId: string, message: any): Promise<void> {
    this.logger.log('💬 Handling email reply');

    try {
      // Find the original email in database by thread ID
      const originalEmail = await this.prisma.email.findFirst({
        where: { gmailThreadId: message.threadId },
        orderBy: { sentAt: 'asc' },
        include: {
          contact: { select: { id: true, name: true, email: true } },
          task: {
            select: { id: true, name: true, type: true, eventId: true },
          },
          event: { select: { id: true, name: true } },
          workflow: { select: { id: true, name: true } },
        },
      });

      if (originalEmail) {
        // Update original email status to 'replied'
        await this.prisma.email.update({
          where: { id: originalEmail.id },
          data: {
            status: 'replied',
            repliedAt: new Date(),
          },
        });

        this.logger.log(
          `✅ Updated email ${originalEmail.id} status to 'replied'`,
        );

        const sanitizedBody = this.sanitizeReplyBody(message.body || '');
        const normalizedMessage = { ...message, body: sanitizedBody };

        // Save the reply to the database as a new email record
        const replyEmail = await this.prisma.email.create({
          data: {
            workflowId: originalEmail.workflowId,
            eventId: originalEmail.eventId,
            taskId: originalEmail.taskId,
            recipientType: originalEmail.recipientType,
            recipientId: originalEmail.recipientId,
            recipientEmail: message.from, // The person who replied
            recipientName: this.extractNameFromEmail(message.from),
            contactId: originalEmail.contactId,
            attendeeId: originalEmail.attendeeId,
            subject: message.subject,
            // Save sanitized body (current reply only)
            body: sanitizedBody,
            stage: originalEmail.stage,
            status: 'replied', // This is a received reply
            gmailMessageId: message.id,
            gmailThreadId: message.threadId,
            sentAt: message.date,
            repliedAt: message.date,
            parentEmailId: originalEmail.id, // Link to the original email
            metadata: {
              isReply: true,
              inReplyTo: message.inReplyTo,
              references: message.references,
            },
          },
        });

        this.logger.log(
          `✅ Saved reply email to database with ID: ${replyEmail.id}`,
        );
        this.logger.log(`   Parent Email ID: ${originalEmail.id}`);
        this.logger.log(`   From: ${message.from}`);

        // Notify frontend via websockets
        const replyNotification = this.buildReplyNotificationPayload(
          originalEmail,
          replyEmail,
          normalizedMessage,
        );
        await this.notificationsService.notifyEmailReceived(
          userId,
          replyNotification,
        );

        // Generate AI response using full conversation history
        await this.generateResponseForReply(
          userId,
          normalizedMessage,
          originalEmail,
          replyEmail.id,
        );

        // Update task if email was associated with a task
        if (originalEmail.taskId) {
          await this.handleTaskEmailReply(
            originalEmail.taskId,
            normalizedMessage,
          );
        }

        await this.triggerCommunicationStageEvaluation(
          replyEmail.taskId ?? originalEmail.taskId,
          replyEmail.id,
        );
      }
    } catch (error) {
      this.logger.error('Error handling email reply:', error.message);
    }
  }

  /**
   * Generate AI response for received email reply
   */
  private async generateResponseForReply(
    userId: string,
    receivedMessage: any,
    originalEmail: any,
    replyEmailId: string,
  ): Promise<void> {
    this.logger.log('🤖 Generating AI response for email reply');

    try {
      // Fetch all emails in this thread from database
      const threadEmails = await this.prisma.email.findMany({
        where: { gmailThreadId: receivedMessage.threadId },
        orderBy: { sentAt: 'asc' },
        include: {
          event: true,
          task: true,
        },
      });

      this.logger.log(
        `📧 Found ${threadEmails.length} emails in thread history`,
      );

      // Build conversation history for AI context
      const conversationHistory = threadEmails.map((email) => ({
        subject: email.subject,
        body: email.body,
        from: email.recipientEmail,
        sentAt: email.sentAt || new Date(),
      }));

      // Get event/task context if available
      const event = threadEmails[0]?.event;
      const task = threadEmails[0]?.task;

      const context = {
        eventName: event?.name,
        eventDate: event?.eventDate,
        startTime: event?.startTime || undefined,
        endTime: event?.endTime || undefined,
        city: event?.city || undefined,
        venue: event?.venue || undefined,
        attendeeCount: event?.attendeeCount || undefined,
        details: event?.details || undefined,
        taskName: task?.name,
        taskType: task?.type || undefined,
        budget: task?.budget || undefined,
        stage: originalEmail.stage,
      };

      // Generate AI response
      const generatedResponse =
        await this.emailGenerationService.generateEmailReply(
          {
            subject: receivedMessage.subject,
            body: receivedMessage.body,
            from: receivedMessage.from,
          },
          conversationHistory,
          context,
        );

      this.logger.log('🎉 AI RESPONSE GENERATED:');
      this.logger.log('========================');
      this.logger.log(`Subject: ${generatedResponse.subject}`);
      this.logger.log(`Tone: ${generatedResponse.tone}`);
      this.logger.log('---');
      this.logger.log('Body:');
      this.logger.log(generatedResponse.body);
      this.logger.log('---');
      this.logger.log('Signature:');
      this.logger.log(generatedResponse.signature);
      this.logger.log('========================');

      if (
        generatedResponse.suggestions &&
        generatedResponse.suggestions.length > 0
      ) {
        this.logger.log('💡 Suggestions:');
        generatedResponse.suggestions.forEach((suggestion, index) => {
          this.logger.log(`   ${index + 1}. ${suggestion}`);
        });
      }

      // Send the AI-generated response directly
      const fullEmailBody = `${generatedResponse.body}\n\n${generatedResponse.signature}`;

      // Get the user who owns this email/workflow
      // First, try to get from the event owners
      let userId: string | null = null;
      
      if (originalEmail.eventId) {
        const event = await this.prisma.event.findUnique({
          where: { id: originalEmail.eventId },
          include: { owners: { select: { userId: true }, take: 1 } },
        });
        userId = event?.owners?.[0]?.userId || null;
      }
      
      // If no user found from event, try to find a user with Gmail access
      if (!userId) {
        const userWithGmail = await this.prisma.user.findFirst({
          where: { 
            gmailAccessToken: { not: null },
            organizationId: originalEmail.event?.organizationId || undefined,
          },
          select: { id: true },
        });
        userId = userWithGmail?.id || null;
      }

      if (!userId) {
        this.logger.error('❌ Could not find user to send email from');
        return;
      }

      // Get threading headers for proper reply
      const headers = await this.gmailService.getLastMessageHeaders(
        userId,
        receivedMessage.threadId,
      );

      this.logger.log('📤 Sending AI-generated response directly...');

      // Send the email using Gmail service
      const sendResult = await this.gmailService.sendEmail(userId, {
        to: receivedMessage.from,
        subject: generatedResponse.subject,
        body: fullEmailBody,
        threadId: receivedMessage.threadId,
        inReplyTo: headers.messageIdHeader,
        references: headers.references,
        workflowId: originalEmail.workflowId,
        eventId: originalEmail.eventId,
        taskId: originalEmail.taskId,
        recipientType: originalEmail.recipientType,
        recipientId: originalEmail.recipientId,
        contactId: originalEmail.contactId,
        attendeeId: originalEmail.attendeeId,
        metadata: {
          isAiGenerated: true,
          tone: generatedResponse.tone,
          suggestions: generatedResponse.suggestions,
          generatedAt: new Date(),
          autoSent: true,
          parentEmailId: replyEmailId,
        },
      });

      this.logger.log('✅ AI-generated response sent successfully');
      this.logger.log(`   Email ID: ${sendResult.emailId}`);
      this.logger.log(`   Message ID: ${sendResult.messageId}`);
      this.logger.log(`   Thread ID: ${sendResult.threadId}`);

      // Analyze if we have all information needed
      const allInfoGathered = await this.analyzeIfAllInformationGathered(
        generatedResponse.body,
        [], // Not needed for heuristic analysis
      );

      if (allInfoGathered) {
        // Mark as waiting for decision
        if (sendResult.emailId) {
          await this.communicationStageService.markAsWaitingForDecision(
            sendResult.emailId,
          );
          this.logger.log(
            `📊 Thread marked as WAITING_FOR_DECISION (all info gathered)`,
          );
        }
      }
      // Otherwise it remains AWAITING_REPLY (already set by sendEmail)

    } catch (error) {
      this.logger.error('❌ Error generating AI response:', error.message);
      // Don't throw - we don't want to fail the webhook if AI generation fails
    }
  }

  /**
   * Handle reply to task-related email
   */
  private async handleTaskEmailReply(
    taskId: string,
    message: any,
  ): Promise<void> {
    this.logger.log(`📋 Handling task email reply for task: ${taskId}`);

    try {
      const task = await this.prisma.task.findUnique({
        where: { id: taskId },
        include: { event: true },
      });

      if (!task) return;

      // Example: Update task status based on reply
      // You can add more sophisticated logic here

      // Create a note/comment about the reply
      this.logger.log(`✅ Vendor replied to task: ${task.name}`);

      // You could:
      // - Update task status
      // - Create a notification
      // - Send to a queue for manual review
      // - Extract information from reply (using AI)
    } catch (error) {
      this.logger.error('Error handling task email reply:', error.message);
    }
  }

  private async triggerCommunicationStageEvaluation(
    initialTaskId?: string | null,
    emailId?: string | null,
  ): Promise<void> {
    if (!emailId) {
      this.logger.debug(
        'Skipping communication stage evaluation; emailId not provided',
      );
      return;
    }

    let taskId = initialTaskId ?? undefined;

    if (!taskId) {
      const email = await this.prisma.email.findUnique({
        where: { id: emailId },
        select: { taskId: true, gmailThreadId: true },
      });

      taskId = email?.taskId ?? undefined;

      if (!taskId && email?.gmailThreadId) {
        const threadTask = await this.prisma.email.findFirst({
          where: {
            gmailThreadId: email.gmailThreadId,
            taskId: { not: null },
          },
          select: { taskId: true },
        });
        taskId = threadTask?.taskId ?? undefined;
      }
    }

    if (!taskId) {
      this.logger.debug(
        `Unable to resolve task for email ${emailId}; attempting fallback thread stage persistence`,
      );
      await this.automationService.ensureThreadStageDecision(emailId);
      return;
    }

    try {
      this.logger.log(
        `Triggering communication stage evaluation for task ${taskId} and email ${emailId}`,
      );
      await this.automationService.evaluateTaskCommunication(taskId, {
        emailId,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown error occurred';
      this.logger.warn(
        `Failed to evaluate communication stage for email ${emailId}: ${message}`,
      );
      await this.automationService.ensureThreadStageDecision(emailId);
    }
  }

  /**
   * Handle email from contact
   */
  private async handleContactEmail(
    userId: string,
    contactId: string,
    message: any,
  ): Promise<void> {
    this.logger.log(`🏢 Handling contact email from contact: ${contactId}`);

    try {
      // Log contact communication
      this.logger.log(`Contact email - Subject: ${message.subject}`);

      // You could:
      // - Update vendor communication log
      // - Parse email for important info (pricing, availability, etc.)
      // - Trigger alerts if keywords detected
      // - Update related tasks/events
    } catch (error) {
      this.logger.error('Error handling vendor email:', error.message);
    }
  }

  /**
   * Update email status in database
   */
  private async updateEmailStatus(
    threadId: string,
    messageId: string,
  ): Promise<void> {
    try {
      // Check if this message already exists in database
      const existingEmail = await this.prisma.email.findFirst({
        where: { gmailMessageId: messageId },
      });

      if (!existingEmail) {
        // This is a NEW email (not one we sent), could be stored if needed
        this.logger.log('This is a received email (not in our database)');
      }
    } catch (error) {
      this.logger.error('Error updating email status:', error.message);
    }
  }

  /**
   * Build persistent notification payload for email replies
   */
  private buildReplyNotificationPayload(
    originalEmail: any,
    replyEmail: any,
    message: any,
  ): Extract<EmailNotificationPayload, { type: 'email.reply.received' }> {
    const receivedAt = replyEmail.sentAt ?? new Date();
    const snippet =
      message.snippet ||
      this.createSnippet(
        typeof replyEmail.body === 'string' ? replyEmail.body : message.body,
      );

    return {
      type: 'email.reply.received',
      emailId: replyEmail.id,
      threadId: replyEmail.gmailThreadId ?? null,
      taskId: replyEmail.taskId ?? null,
      taskName: originalEmail.task?.name ?? null,
      contactId: replyEmail.contactId ?? null,
      contactName:
        originalEmail.contact?.name ??
        replyEmail.recipientName ??
        this.extractNameFromEmail(message.from) ??
        null,
      recipientEmail: replyEmail.recipientEmail,
      subject: replyEmail.subject,
      snippet: snippet ?? null,
      receivedAt: receivedAt.toISOString(),
      from: message.from,
      stage: replyEmail.stage ?? null,
      status: replyEmail.status,
      eventId: originalEmail.eventId ?? null,
      eventName: originalEmail.event?.name ?? null,
      workflowId: replyEmail.workflowId ?? null,
      workflowName: originalEmail.workflow?.name ?? null,
    };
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

  /**
   * Parse Gmail API message to extract useful information
   */
  private parseMessage(message: gmail_v1.Schema$Message): any {
    const headers = message.payload?.headers || [];

    const getHeader = (name: string) => {
      const header = headers.find(
        (h) => h.name?.toLowerCase() === name.toLowerCase(),
      );
      return header?.value || '';
    };

    // Extract body
    let body = '';
    if (message.payload?.body?.data) {
      body = Buffer.from(message.payload.body.data, 'base64').toString('utf-8');
    } else if (message.payload?.parts) {
      // Multi-part message
      for (const part of message.payload.parts) {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          body = Buffer.from(part.body.data, 'base64').toString('utf-8');
          break;
        }
      }
      // Fallback to HTML if no plain text
      if (!body) {
        for (const part of message.payload.parts) {
          if (part.mimeType === 'text/html' && part.body?.data) {
            body = Buffer.from(part.body.data, 'base64').toString('utf-8');
            break;
          }
        }
      }
    }

    const dateHeader = getHeader('Date');
    const date = dateHeader ? new Date(dateHeader) : new Date();

    return {
      id: message.id,
      threadId: message.threadId,
      subject: getHeader('Subject'),
      from: getHeader('From'),
      to: getHeader('To'),
      date: date,
      body: body,
      snippet: message.snippet || '',
      inReplyTo: getHeader('In-Reply-To'),
      references: getHeader('References'),
    };
  }

  /**
   * Sanitize a reply body to include only the newly written content
   * - Strips quoted history markers like "On ... wrote:", "-----Original Message-----", forwarded blocks
   * - Removes lines starting with '>' (quoted text)
   * - If HTML, removes <blockquote> and Gmail quote wrappers, then strips tags
   */
  private sanitizeReplyBody(raw: string): string {
    if (!raw) return '';

    let text = raw;

    // If looks like HTML, drop common quoted sections and strip tags
    const looksHtml = /<[^>]+>/.test(text);
    if (looksHtml) {
      // Remove Gmail quote blocks and generic blockquotes
      try {
        text = text
          .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, '')
          .replace(/<div[^>]*class=["']?gmail_quote["']?[^>]*>[\s\S]*/gi, '')
          .replace(/<div[^>]*class=["']?gmail_attr["']?[^>]*>[\s\S]*/gi, '')
          .replace(/<hr[\s\S]*$/gi, '');
      } catch {}
      // Strip remaining tags to get plain text
      text = text
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<[^>]+>/g, ' ');
    }

    // Normalize line endings
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    // Split at the first occurrence of common quote markers
    const quoteMarkers = [
      /^on .*wrote:$/i, // On Tue, Oct 1, 2024 at ... wrote:
      /^-{2,}\s*original message\s*-{2,}$/i, // -----Original Message-----
      /^begin forwarded message:?$/i, // Begin forwarded message:
      /^from:\s.*$/i, // From: ... (start of previous headers)
    ];

    const lines = text.split('\n');
    let cutIndex = lines.length;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (quoteMarkers.some((re) => re.test(line))) {
        cutIndex = i;
        break;
      }
    }
    let current = lines.slice(0, cutIndex);

    // Remove quoted lines starting with '>'
    current = current.filter((l) => !/^>\s?/.test(l.trim()));

    // Collapse excessive blank lines
    const cleaned: string[] = [];
    let blankRun = 0;
    for (const l of current) {
      const isBlank = l.trim().length === 0;
      if (isBlank) {
        if (blankRun < 2) cleaned.push('');
        blankRun++;
      } else {
        cleaned.push(l);
        blankRun = 0;
      }
    }

    return cleaned.join('\n').trim();
  }

  /**
   * Analyze if all necessary information has been gathered from the conversation
   * Uses AI to determine if we have enough details to make a decision
   */
  private async analyzeIfAllInformationGathered(
    aiResponse: string,
    conversationHistory: Array<{ role: string; content: string }>,
  ): Promise<boolean> {
    try {
      // Simple heuristic analysis
      // Check if the AI response indicates information is complete
      const completionIndicators = [
        'all the information',
        'everything we need',
        'all details',
        'complete information',
        'ready to proceed',
        'have all',
        'fully informed',
        'ready for decision',
        'waiting for your decision',
        'let me know how you',
      ];

      const responseText = aiResponse.toLowerCase();
      const hasCompletionIndicator = completionIndicators.some((indicator) =>
        responseText.includes(indicator),
      );

      // Check if response is asking for more information
      const askingForMore = [
        'could you',
        'can you provide',
        'please confirm',
        'need to know',
        'let me know',
        'what about',
        'would you like',
        'which',
        'when',
        'where',
        '?',
      ];

      const lastMessage = aiResponse.trim().split('\n').pop() || '';
      const isAsking = askingForMore.some((phrase) =>
        lastMessage.toLowerCase().includes(phrase),
      );

      // If we have completion indicators and not asking for more, info is gathered
      return hasCompletionIndicator && !isAsking;
    } catch (error) {
      this.logger.error('Error analyzing information completeness:', error);
      return false; // Default to not complete
    }
  }

  /**
   * Extract name from email address (e.g., "John Doe <john@example.com>" -> "John Doe")
   */
  private extractNameFromEmail(emailString: string): string | null {
    const match = emailString.match(/^([^<]+)<(.+)>$/);
    if (match) {
      return match[1].trim();
    }
    // If no name found, return null
    return null;
  }

  /**
   * Extract bare email address from a header value like "John Doe <john@example.com>"
   */
  private extractEmailAddress(emailString: string): string | null {
    if (!emailString) return null;
    const angleMatch = emailString.match(/<([^>]+)>/);
    if (angleMatch && angleMatch[1]) {
      return angleMatch[1].trim();
    }
    // Fallback: if it's already just an email, return it
    const simpleEmail = emailString.trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(simpleEmail)) {
      return simpleEmail.toLowerCase();
    }
    return null;
  }

  /**
   * Renew watch before expiration
   * Gmail watches expire after 7 days, so they need to be renewed
   */
  async renewWatchIfNeeded(userId: string): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { gmailWatchExpiration: true },
      });

      if (!user?.gmailWatchExpiration) {
        return;
      }

      const now = new Date();
      const expiration = user.gmailWatchExpiration;
      const hoursUntilExpiration =
        (expiration.getTime() - now.getTime()) / (1000 * 60 * 60);

      // Renew if less than 24 hours until expiration
      if (hoursUntilExpiration < 24) {
        this.logger.log(
          `⚠️  Watch expiring soon for user ${userId}, renewing...`,
        );
        await this.enablePushNotifications(userId);
      }
    } catch (error) {
      this.logger.error('Error renewing watch:', error.message);
    }
  }
}

export interface GmailWebhookNotification {
  emailAddress: string;
  historyId: string;
}
