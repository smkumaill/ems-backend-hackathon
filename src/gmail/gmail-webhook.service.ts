import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { gmail_v1, google } from 'googleapis';
import { PrismaService } from '../prisma/prisma.service';
import { GmailService } from './gmail.service';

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
        this.logger.warn(`No history ID found for user ${userId}, skipping history processing`);
        return;
      }

      // Fetch history changes
      const response = await gmail.users.history.list({
        userId: 'me',
        startHistoryId: startHistoryId,
        historyTypes: ['messageAdded', 'labelAdded'],
      });

      const { history } = response.data;

      if (!history || history.length === 0) {
        this.logger.log('No new messages in history');
        return;
      }

      // Process each history record
      for (const record of history) {
        if (record.messagesAdded) {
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

    // Example 1: Check if it's a reply to an existing email
    if (message.inReplyTo) {
      await this.handleEmailReply(userId, message);
    }

    // Example 2: Check if it's from a specific vendor
    const vendor = await this.prisma.vendor.findFirst({
      where: { email: message.from },
    });

    if (vendor) {
      this.logger.log(`📧 Email from vendor: ${vendor.name}`);
      await this.handleVendorEmail(userId, vendor.id, message);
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
        // Update email status to 'replied'
        await this.prisma.email.update({
          where: { id: originalEmail.id },
          data: { 
            status: 'replied',
            repliedAt: new Date(),
          },
        });

        this.logger.log(`✅ Updated email ${originalEmail.id} status to 'replied'`);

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
   * Handle email from vendor
   */
  private async handleVendorEmail(userId: string, vendorId: string, message: any): Promise<void> {
    this.logger.log(`🏢 Handling vendor email from vendor: ${vendorId}`);

    try {
      // Log vendor communication
      this.logger.log(`Vendor email - Subject: ${message.subject}`);
      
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

    return {
      id: message.id,
      threadId: message.threadId,
      subject: getHeader('Subject'),
      from: getHeader('From'),
      to: getHeader('To'),
      date: new Date(getHeader('Date')),
      snippet: message.snippet || '',
      inReplyTo: getHeader('In-Reply-To'),
      references: getHeader('References'),
    };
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
