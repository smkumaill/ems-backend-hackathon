import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { gmail_v1, google } from 'googleapis';
import { PrismaService } from '../prisma/prisma.service';
import { GmailService } from './gmail.service';
import { EmailGenerationService } from '../email-engine/email-generation.service';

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
  ) {
    this.topicName = this.configService.get<string>('GMAIL_PUBSUB_TOPIC') || 'gmail-notifications';
  }

  /**
   * Enable push notifications for a user's Gmail inbox
   * This tells Gmail to send webhooks when new emails arrive
   */
  async enablePushNotifications(userId: string): Promise<void> {
    try {
      const gmail = await this.gmailService.getGmailClient(userId);
      const projectId = this.configService.get<string>('GOOGLE_CLOUD_PROJECT_ID');
      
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
          gmailWatchExpiration: expiration ? new Date(parseInt(expiration)) : null,
        },
      });

      this.logger.log(`✅ Push notifications enabled for user ${userId}`);
      this.logger.log(`   History ID: ${historyId}`);
      this.logger.log(`   Expires: ${expiration ? new Date(parseInt(expiration)).toISOString() : 'N/A'}`);
    } catch (error) {
      this.logger.error(`Failed to enable push notifications for user ${userId}:`, error.message);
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
      this.logger.error(`Failed to disable push notifications for user ${userId}:`, error.message);
      throw error;
    }
  }

  /**
   * Handle incoming webhook notification from Google Pub/Sub
   * This is called when Gmail sends a push notification
   */
  async handleWebhookNotification(notification: GmailWebhookNotification): Promise<void> {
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
  private async processHistoryChanges(userId: string, newHistoryId: string): Promise<void> {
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
        
        this.logger.log(`✅ History ID initialized. Will process messages from next notification.`);
        return;
      }

      // Fetch history changes
      const response = await gmail.users.history.list({
        userId: 'me',
        startHistoryId: startHistoryId,
        historyTypes: ['messageAdded'],
      });

      const { history } = response.data;

      if (!history || history.length === 0) {
        this.logger.log('No new messages in history');
        
        // Update history ID even if no messages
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
          this.logger.log(`   Processing ${record.messagesAdded.length} new message(s)`);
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
   * Handle a new message (email received)
   * THIS IS WHERE YOU ADD YOUR CUSTOM LOGIC
   */
  private async handleNewMessage(userId: string, message: gmail_v1.Schema$Message): Promise<void> {
    try {
      const { id, threadId } = message;

      this.logger.log(`📨 New message received!`);
      this.logger.log(`   Message ID: ${id}`);
      this.logger.log(`   Thread ID: ${threadId}`);

      // Check if this thread exists in our emails table
      const existingEmail = await this.prisma.email.findFirst({
        where: { gmailThreadId: threadId },
      });

      if (!existingEmail) {
        this.logger.log(`⏭️  Thread ${threadId} not found in emails table - skipping`);
        return;
      }

      this.logger.log(`✅ Thread ${threadId} found in emails table - processing message`);

      // Get full message details
      const gmail = await this.gmailService.getGmailClient(userId);
      const fullMessage = await gmail.users.messages.get({
        userId: 'me',
        id: id!,
        format: 'full',
      });

      const parsedMessage = this.parseMessage(fullMessage.data);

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
        this.logger.log(`⏭️  Message is from user (${user.gmailEmail}) - skipping reply generation`);
        return;
      }

      this.logger.log(`✅ Message is from external party - processing as reply`);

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
  private async executeCustomHandler(userId: string, message: any): Promise<void> {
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

        this.logger.log(`✅ Updated email ${originalEmail.id} status to 'replied'`);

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
            body: message.body,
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

        this.logger.log(`✅ Saved reply email to database with ID: ${replyEmail.id}`);
        this.logger.log(`   Parent Email ID: ${originalEmail.id}`);
        this.logger.log(`   From: ${message.from}`);

        // Generate AI response using full conversation history
        await this.generateResponseForReply(userId, message, originalEmail, replyEmail.id);

        // Update task if email was associated with a task
        if (originalEmail.taskId) {
          await this.handleTaskEmailReply(originalEmail.taskId, message);
        }
      }
    } catch (error) {
      this.logger.error('Error handling email reply:', error.message);
    }
  }

  /**
   * Generate AI response for received email reply
   */
  private async generateResponseForReply(userId: string, receivedMessage: any, originalEmail: any, replyEmailId: string): Promise<void> {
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

      this.logger.log(`📧 Found ${threadEmails.length} emails in thread history`);

      // Build conversation history for AI context
      const conversationHistory = threadEmails.map(email => ({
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
      const generatedResponse = await this.emailGenerationService.generateEmailReply(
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

      if (generatedResponse.suggestions && generatedResponse.suggestions.length > 0) {
        this.logger.log('💡 Suggestions:');
        generatedResponse.suggestions.forEach((suggestion, index) => {
          this.logger.log(`   ${index + 1}. ${suggestion}`);
        });
      }

      // Save the generated response as a draft in the database
      const fullEmailBody = `${generatedResponse.body}\n\n${generatedResponse.signature}`;
      
      const draftEmail = await this.prisma.email.create({
        data: {
          workflowId: originalEmail.workflowId,
          eventId: originalEmail.eventId,
          taskId: originalEmail.taskId,
          recipientType: originalEmail.recipientType,
          recipientId: originalEmail.recipientId,
          recipientEmail: receivedMessage.from, // Reply to the sender
          recipientName: this.extractNameFromEmail(receivedMessage.from),
          contactId: originalEmail.contactId,
          attendeeId: originalEmail.attendeeId,
          subject: generatedResponse.subject,
          body: fullEmailBody,
          stage: originalEmail.stage,
          status: 'draft', // Save as draft for user approval
          gmailThreadId: receivedMessage.threadId, // Same thread
          parentEmailId: replyEmailId, // Link to the received reply
          metadata: {
            isAiGenerated: true,
            tone: generatedResponse.tone,
            suggestions: generatedResponse.suggestions,
            generatedAt: new Date(),
            needsApproval: true,
          },
        },
      });

      this.logger.log('✅ AI-generated response saved as draft');
      this.logger.log(`   Draft Email ID: ${draftEmail.id}`);
      this.logger.log(`   Status: ${draftEmail.status}`);
      this.logger.log('   User can review and approve to send');

    } catch (error) {
      this.logger.error('❌ Error generating AI response:', error.message);
      // Don't throw - we don't want to fail the webhook if AI generation fails
    }
  }

  /**
   * Handle reply to task-related email
   */
  private async handleTaskEmailReply(taskId: string, message: any): Promise<void> {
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

  /**
   * Handle email from contact
   */
  private async handleContactEmail(userId: string, contactId: string, message: any): Promise<void> {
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
  private async updateEmailStatus(threadId: string, messageId: string): Promise<void> {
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
   * Parse Gmail API message to extract useful information
   */
  private parseMessage(message: gmail_v1.Schema$Message): any {
    const headers = message.payload?.headers || [];
    
    const getHeader = (name: string) => {
      const header = headers.find(h => h.name?.toLowerCase() === name.toLowerCase());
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
      const hoursUntilExpiration = (expiration.getTime() - now.getTime()) / (1000 * 60 * 60);

      // Renew if less than 24 hours until expiration
      if (hoursUntilExpiration < 24) {
        this.logger.log(`⚠️  Watch expiring soon for user ${userId}, renewing...`);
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
