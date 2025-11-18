import {
  Controller,
  Post,
  Body,
  Param,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { GmailWebhookService } from './gmail-webhook.service';

/**
 * Gmail Webhook Controller
 * Handles Gmail push notifications and webhook management
 */
@ApiTags('Gmail Webhooks')
@Controller('gmail/webhook')
export class GmailWebhookController {
  private readonly logger = new Logger(GmailWebhookController.name);

  constructor(private readonly webhookService: GmailWebhookService) {}

  /**
   * Enable push notifications for a user
   * This tells Gmail to send webhooks when new emails arrive
   */
  @Post('enable/:userId')
  @ApiOperation({ summary: 'Enable Gmail push notifications for user' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'Push notifications enabled successfully',
  })
  async enableWebhooks(@Param('userId') userId: string) {
    this.logger.log(`Enabling webhooks for user: ${userId}`);

    try {
      await this.webhookService.enablePushNotifications(userId);

      return {
        success: true,
        message: 'Gmail push notifications enabled',
        userId,
      };
    } catch (error) {
      this.logger.error(`Failed to enable webhooks:`, error);
      throw new BadRequestException(error.message);
    }
  }

  /**
   * Disable push notifications for a user
   */
  @Post('disable/:userId')
  @ApiOperation({ summary: 'Disable Gmail push notifications for user' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'Push notifications disabled successfully',
  })
  async disableWebhooks(@Param('userId') userId: string) {
    this.logger.log(`Disabling webhooks for user: ${userId}`);

    try {
      await this.webhookService.disablePushNotifications(userId);

      return {
        success: true,
        message: 'Gmail push notifications disabled',
        userId,
      };
    } catch (error) {
      this.logger.error(`Failed to disable webhooks:`, error);
      throw new BadRequestException(error.message);
    }
  }

  /**
   * Renew watch before expiration
   * Gmail watches expire after 7 days
   */
  @Post('renew/:userId')
  @ApiOperation({ summary: 'Renew Gmail watch for user' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'Watch renewed successfully',
  })
  async renewWatch(@Param('userId') userId: string) {
    this.logger.log(`Renewing watch for user: ${userId}`);

    try {
      await this.webhookService.renewWatchIfNeeded(userId);

      return {
        success: true,
        message: 'Gmail watch renewed',
        userId,
      };
    } catch (error) {
      this.logger.error(`Failed to renew watch:`, error);
      throw new BadRequestException(error.message);
    }
  }

  /**
   * Webhook receiver endpoint
   * This is called by Google Pub/Sub when new emails arrive
   *
   * Pub/Sub sends the notification in this format:
   * {
   *   "message": {
   *     "data": "base64-encoded-json",
   *     "messageId": "123",
   *     "publishTime": "..."
   *   },
   *   "subscription": "..."
   * }
   */
  @Post()
  @ApiOperation({
    summary: 'Receive Gmail push notification (called by Google Pub/Sub)',
    description:
      'This endpoint receives push notifications from Google Cloud Pub/Sub when emails arrive in watched inboxes',
  })
  @ApiResponse({
    status: 200,
    description: 'Webhook processed successfully',
  })
  async receiveWebhook(@Body() body: any) {
    try {
      console.log('==========================================');
      console.log(`📨 WEBHOOK RECEIVED - ${new Date().toISOString()}`);
      console.log('Raw body:', JSON.stringify(body, null, 2));
      console.log('==========================================');
      
      // Log raw webhook receipt
      this.logger.log('📨 Webhook received from Google Pub/Sub');

      // Pub/Sub sends data as base64-encoded JSON
      if (!body.message || !body.message.data) {
        console.log('⚠️  INVALID WEBHOOK FORMAT - missing message.data');
        this.logger.warn('Invalid webhook format - missing message.data');
        // Return 200 anyway to acknowledge receipt
        return { success: true };
      }

      // Decode base64 data
      const decodedData = Buffer.from(body.message.data, 'base64').toString(
        'utf-8',
      );
      const notification = JSON.parse(decodedData);

      console.log('📧 Decoded notification:', JSON.stringify(notification, null, 2));
      this.logger.log(`📧 Notification data: ${JSON.stringify(notification)}`);

      // Process the notification
      await this.webhookService.handleWebhookNotification({
        emailAddress: notification.emailAddress,
        historyId: notification.historyId,
      });

      console.log('✅ Webhook processed successfully');
      console.log('==========================================');
      
      // Return 200 to acknowledge receipt
      // IMPORTANT: Always return 200, even if processing fails
      // Otherwise Pub/Sub will retry indefinitely
      return { success: true };
    } catch (error) {
      console.log('==========================================');
      console.log('❌ WEBHOOK PROCESSING ERROR');
      console.log('Error:', error.message);
      console.log('Stack:', error.stack);
      console.log('==========================================');
      
      // Log error but still return 200 to Pub/Sub
      this.logger.error('Error processing webhook:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Test webhook endpoint (for development/testing only)
   * Send a manual notification to test your handler
   */
  @Post('test/:userId')
  @ApiOperation({
    summary: 'Test webhook handler (development only)',
    description: 'Manually trigger webhook processing for testing',
  })
  @ApiParam({ name: 'userId', description: 'User ID' })
  async testWebhook(@Param('userId') userId: string) {
    this.logger.log(`Testing webhook for user: ${userId}`);

    try {
      // Get user's Gmail email
      const user = await this.webhookService['prisma'].user.findUnique({
        where: { id: userId },
        select: { gmailEmail: true, gmailHistoryId: true },
      });

      if (!user || !user.gmailEmail) {
        throw new BadRequestException('User Gmail not connected');
      }

      // Trigger webhook handler with dummy data
      await this.webhookService.handleWebhookNotification({
        emailAddress: user.gmailEmail,
        historyId: user.gmailHistoryId || '1',
      });

      return {
        success: true,
        message: 'Test webhook processed',
        userId,
      };
    } catch (error) {
      this.logger.error(`Test webhook failed:`, error);
      throw new BadRequestException(error.message);
    }
  }
}
