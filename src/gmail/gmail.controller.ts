import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Logger,
  BadRequestException,
  Redirect,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GmailService } from './gmail.service';
import { GmailWebhookService } from './gmail-webhook.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { Request } from 'express';

interface AuthenticatedRequest extends Request {
  user: { id: string; email: string };
}

@ApiTags('gmail')
@Controller('gmail')
export class GmailController {
  private readonly logger = new Logger(GmailController.name);

  constructor(
    private readonly gmailService: GmailService,
    private readonly gmailWebhookService: GmailWebhookService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Step 1: Get Gmail OAuth URL for user to authorize
   */
  @Get('auth/url')
  @ApiOperation({ summary: 'Get Gmail OAuth authorization URL' })
  @ApiQuery({
    name: 'userId',
    description: 'User ID to link Gmail account',
    required: true,
  })
  @ApiResponse({
    status: 200,
    description: 'Returns OAuth URL for user to authorize Gmail access',
  })
  getAuthUrl(@Query('userId') userId: string) {
    if (!userId) {
      throw new BadRequestException('userId is required');
    }
    const authUrl = this.gmailService.getAuthUrl(userId);
    return { authUrl };
  }

  /**
   * Start OAuth for currently authenticated user (no userId query needed)
   */
  @Get('me/auth/url')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get Gmail OAuth URL for current user' })
  @ApiResponse({
    status: 200,
    description: 'Returns OAuth URL for Gmail access',
  })
  getAuthUrlForMe(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');
    const authUrl = this.gmailService.getAuthUrl(userId);
    return { authUrl };
  }

  /**
   * Step 2: OAuth callback - exchange code for tokens
   */
  @Get('auth/callback')
  @ApiOperation({ summary: 'Gmail OAuth2 callback - Exchange code for tokens' })
  @ApiQuery({ name: 'code', description: 'Authorization code from Google' })
  @ApiQuery({ name: 'state', description: 'User ID passed from OAuth flow' })
  @Redirect() // Redirect to frontend after success
  async handleCallback(
    @Query('code') code: string,
    @Query('state') userId: string,
  ) {
    this.logger.log(
      `OAuth callback received - code: ${code ? 'present' : 'missing'}, state (userId): ${userId || 'missing'}`,
    );

    if (!code || !userId) {
      throw new BadRequestException('Missing code or userId (state parameter)');
    }

    try {
      await this.gmailService.connectGmailAccount(userId, code);

      // Redirect to frontend success page
      return {
        url: `${process.env.FRONTEND_URL}/gmail/success`,
        statusCode: 302,
      };
    } catch (error) {
      this.logger.error('Failed to connect Gmail:', error);
      // Redirect to frontend error page
      return {
        url: `${process.env.FRONTEND_URL}/gmail/error?message=${encodeURIComponent(error.message)}`,
        statusCode: 302,
      };
    }
  }

  /**
   * Connect Gmail account (alternative to callback)
   */
  @Post('connect')
  @ApiOperation({ summary: 'Connect Gmail account with authorization code' })
  @ApiResponse({
    status: 200,
    description: 'Gmail account connected successfully',
  })
  async connectGmail(
    @Body('userId') userId: string,
    @Body('authCode') authCode: string,
  ) {
    this.logger.log(`Connecting Gmail for user: ${userId}`);

    const result = await this.gmailService.connectGmailAccount(
      userId,
      authCode,
    );

    return {
      message: 'Gmail account connected successfully',
      ...result,
    };
  }

  /**
   * Connect Gmail for the current authenticated user
   */
  @Post('me/connect')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Connect Gmail for current user using authorization code',
  })
  @ApiResponse({
    status: 200,
    description: 'Gmail account connected successfully',
  })
  async connectMe(
    @Req() req: AuthenticatedRequest,
    @Body('authCode') authCode: string,
  ) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');
    if (!authCode) throw new BadRequestException('authCode is required');
    const result = await this.gmailService.connectGmailAccount(
      userId,
      authCode,
    );
    return { message: 'Gmail account connected successfully', ...result };
  }

  /**
   * Disconnect Gmail account
   */
  @Delete('disconnect/:userId')
  @ApiOperation({ summary: 'Disconnect Gmail account' })
  @ApiResponse({ status: 200, description: 'Gmail account disconnected' })
  async disconnectGmail(@Param('userId') userId: string) {
    this.logger.log(`Disconnecting Gmail for user: ${userId}`);

    await this.gmailService.disconnectGmailAccount(userId);

    return {
      message: 'Gmail account disconnected successfully',
    };
  }

  /**
   * Disconnect Gmail for current user
   */
  @Delete('me/disconnect')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Disconnect Gmail for current user' })
  @ApiResponse({ status: 200, description: 'Gmail account disconnected' })
  async disconnectMe(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');
    await this.gmailService.disconnectGmailAccount(userId);
    return { message: 'Gmail account disconnected successfully' };
  }

  /**
   * Get Gmail connection status
   */
  @Get('status/:userId')
  @ApiOperation({ summary: 'Get Gmail connection status' })
  @ApiResponse({
    status: 200,
    description: 'Returns Gmail connection status',
    schema: {
      type: 'object',
      properties: {
        connected: { type: 'boolean' },
        email: { type: 'string' },
        tokenExpiry: { type: 'string', format: 'date-time' },
      },
    },
  })
  async getStatus(@Param('userId') userId: string) {
    return this.gmailService.getGmailStatus(userId);
  }

  /**
   * Get Gmail connection status for current user
   */
  @Get('me/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get Gmail connection status for current user' })
  @ApiResponse({ status: 200, description: 'Returns Gmail connection status' })
  async getMyStatus(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');
    return this.gmailService.getGmailStatus(userId);
  }

  /**
   * Enable Gmail push notifications for current user
   */
  @Post('me/watch/enable')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Enable Gmail push notifications (current user)' })
  async enableWatchMe(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');
    await this.gmailWebhookService.enablePushNotifications(userId);
    return { success: true };
  }

  /**
   * Disable Gmail push notifications for current user
   */
  @Post('me/watch/disable')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Disable Gmail push notifications (current user)' })
  async disableWatchMe(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');
    await this.gmailWebhookService.disablePushNotifications(userId);
    return { success: true };
  }

  /**
   * Renew watch if expiring soon for current user
   */
  @Post('me/watch/renew')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Renew Gmail watch if needed (current user)' })
  async renewWatchMe(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');
    await this.gmailWebhookService.renewWatchIfNeeded(userId);
    return { success: true };
  }

  /**
   * Get webhook/watch status for current user
   */
  @Get('me/webhooks/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get webhook status for current user' })
  @ApiResponse({
    status: 200,
    description: 'Returns webhook configuration status',
    schema: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        historyId: { type: 'string' },
        expiration: { type: 'string', format: 'date-time' },
        hoursUntilExpiration: { type: 'number' },
        needsRenewal: { type: 'boolean' },
      },
    },
  })
  async getWebhookStatus(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        gmailConnected: true,
        gmailHistoryId: true,
        gmailWatchExpiration: true,
      },
    });

    if (!user || !user.gmailConnected) {
      return {
        enabled: false,
        message: 'Gmail not connected',
      };
    }

    if (!user.gmailHistoryId || !user.gmailWatchExpiration) {
      return {
        enabled: false,
        message: 'Webhooks not configured',
        recommendation: 'Call POST /gmail/me/webhooks/setup to configure',
      };
    }

    const now = new Date();
    const expiration = new Date(user.gmailWatchExpiration);
    const hoursUntilExpiration =
      (expiration.getTime() - now.getTime()) / (1000 * 60 * 60);
    const needsRenewal = hoursUntilExpiration < 24;

    return {
      enabled: true,
      historyId: user.gmailHistoryId,
      expiration: expiration.toISOString(),
      hoursUntilExpiration: Math.round(hoursUntilExpiration * 10) / 10,
      needsRenewal,
      message: needsRenewal
        ? 'Webhook watch needs renewal'
        : 'Webhook watch is active',
    };
  }

  /**
   * Manually set up webhooks for current user
   */
  @Post('me/webhooks/setup')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Manually set up Gmail webhooks for current user' })
  @ApiResponse({ status: 200, description: 'Webhooks configured successfully' })
  async setupWebhooks(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) throw new BadRequestException('Missing authenticated user');

    await this.gmailService.renewWebhooks(userId);

    return {
      success: true,
      message: 'Gmail webhooks configured successfully',
    };
  }

  /**
   * Send email through user's Gmail account
   */
  @Post('send')
  @ApiOperation({ summary: 'Send email through Gmail' })
  @ApiResponse({ status: 200, description: 'Email sent successfully' })
  async sendEmail(
    @Body('userId') userId: string,
    @Body('to') to: string,
    @Body('subject') subject: string,
    @Body('body') body: string,
    @Body('html') html?: string,
    @Body('threadId') threadId?: string,
    @Body('inReplyTo') inReplyTo?: string,
    @Body('references') references?: string,
    // Optional database tracking fields
    @Body('workflowId') workflowId?: string,
    @Body('eventId') eventId?: string,
    @Body('taskId') taskId?: string,
    @Body('recipientType') recipientType?: string,
    @Body('recipientId') recipientId?: string,
    @Body('recipientName') recipientName?: string,
    @Body('contactId') contactId?: string,
    @Body('attendeeId') attendeeId?: string,
    @Body('stage') stage?: string,
    @Body('metadata') metadata?: any,
    @Body('parentEmailId') parentEmailId?: string,
  ) {
    this.logger.log(`Sending Gmail email from user: ${userId}`);
    this.logger.log(`  To: ${to}`);
    this.logger.log(`  Subject: ${subject}`);

    const result = await this.gmailService.sendEmail(userId, {
      to,
      subject,
      body,
      html,
      threadId,
      inReplyTo,
      references,
      workflowId,
      eventId,
      taskId,
      recipientType,
      recipientId,
      recipientName,
      contactId,
      attendeeId,
      stage,
      metadata,
      parentEmailId,
    });

    return {
      message: 'Email sent successfully',
      ...result,
    };
  }

  /**
   * Get email thread
   */
  @Get('thread/:userId/:threadId')
  @ApiOperation({ summary: 'Get all emails in a Gmail thread' })
  @ApiResponse({ status: 200, description: 'Returns thread messages' })
  async getThread(
    @Param('userId') userId: string,
    @Param('threadId') threadId: string,
  ) {
    this.logger.log(`Fetching Gmail thread: ${threadId} for user: ${userId}`);

    const messages = await this.gmailService.getThread(userId, threadId);

    return {
      threadId,
      messageCount: messages.length,
      messages,
    };
  }

  /**
   * Search Gmail emails
   */
  @Get('search/:userId')
  @ApiOperation({ summary: 'Search Gmail emails' })
  @ApiQuery({
    name: 'q',
    description: 'Gmail search query (e.g., "from:vendor@example.com")',
  })
  @ApiQuery({
    name: 'maxResults',
    description: 'Maximum number of results',
    required: false,
  })
  @ApiResponse({ status: 200, description: 'Returns search results' })
  async searchEmails(
    @Param('userId') userId: string,
    @Query('q') query: string,
    @Query('maxResults') maxResults?: string,
  ) {
    this.logger.log(`Searching Gmail for user: ${userId}`);
    this.logger.log(`  Query: ${query}`);

    const max = maxResults ? parseInt(maxResults) : 10;
    const messages = await this.gmailService.searchEmails(userId, query, max);

    return {
      query,
      resultCount: messages.length,
      messages,
    };
  }
}
