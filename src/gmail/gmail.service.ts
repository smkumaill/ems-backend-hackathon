// gmail.service.ts
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google, gmail_v1 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { PrismaService } from '../prisma/prisma.service';
import { AutomationService } from '../automation/automation.service';
import { Email as EmailModel } from '@prisma/client';

import * as dns from 'node:dns';
import * as https from 'node:https';
import { HttpsProxyAgent } from 'https-proxy-agent';

export interface GmailMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  body: string;
  snippet: string;
  date: Date;
  inReplyTo?: string;
  references?: string;
  messageIdHeader?: string;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  body: string;
  html?: string;
  threadId?: string; // For replies
  inReplyTo?: string; // For replies
  references?: string; // For replies
  // Database fields for storing the email
  workflowId?: string;
  eventId?: string;
  taskId?: string;
  recipientType?: string; // contact, attendee
  recipientId?: string;
  recipientName?: string;
  contactId?: string;
  attendeeId?: string;
  stage?: string; // initial-inquiry, follow-up, negotiation, final-confirmation
  metadata?: any;
  parentEmailId?: string;
}

@Injectable()
export class GmailService {
  private readonly logger = new Logger(GmailService.name);
  private oauth2Client!: OAuth2Client;

  // Reuse one Agent for the process to enable keep-alive and IPv4 lookup
  private readonly httpsAgent: https.Agent;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private readonly automationService: AutomationService,
  ) {
    // 1) Prefer IPv4 globally (Node >=16.14)
    try {
      // 'ipv4first' keeps OS order but prefers IPv4 when both are available
      dns.setDefaultResultOrder('ipv4first');
      this.logger.log('🌐 DNS result order set to ipv4first');
    } catch {
      // Older Node — ignore; we’ll still force IPv4 via Agent.lookup below
    }

    // 2) Build a single, shared HTTPS agent (IPv4 + keep-alive + optional proxy)
    this.httpsAgent = this.buildHttpsAgent();

    // 3) Apply the agent to all googleapis requests (gaxios under the hood)
    google.options({ agent: this.httpsAgent });

    // 4) Init OAuth client that also uses this agent
    this.initializeOAuth2Client();
  }

  /** Create an HTTPS agent that:
   *  - forces IPv4 resolution,
   *  - uses keep-alive to reduce SNAT usage,
   *  - respects HTTPS_PROXY/HTTP_PROXY if set.
   */
  private buildHttpsAgent(): https.Agent {
    const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;

    // Force IPv4 lookups for all HTTPS requests that use this agent
    const forceIPv4Lookup = (hostname: string, _opts: any, cb: any) => {
      // Support old/new signatures automatically
      const callback = typeof _opts === 'function' ? _opts : cb;
      dns.lookup(hostname, { family: 4, hints: dns.ADDRCONFIG }, callback);
    };

    // Base agent settings
    const baseOptions: https.AgentOptions = {
      keepAlive: true,
      maxSockets: 64,          // tune if your VM is very busy
      maxFreeSockets: 16,
      timeout: 30_000,         // socket idle timeout
      lookup: forceIPv4Lookup, // **key fix**
    };

    if (proxyUrl) {
      // Route traffic through corporate/egress proxy if required by your VNet
      this.logger.log(`🛰️ Using HTTPS proxy: ${proxyUrl}`);
      // HttpsProxyAgent accepts standard agent options too
      return new HttpsProxyAgent({
        ...baseOptions,
        url: proxyUrl,
      } as any);
    }

    return new https.Agent(baseOptions);
  }

  private initializeOAuth2Client() {
    const clientId = this.configService.get<string>('GMAIL_CLIENT_ID');
    const clientSecret = this.configService.get<string>('GMAIL_CLIENT_SECRET');
    const redirectUri = this.configService.get<string>('GMAIL_REDIRECT_URI');

    if (!clientId || !clientSecret) {
      this.logger.warn('⚠️  Gmail OAuth2 not configured');
      this.logger.warn('   Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .env');
      return;
    }

    // Pass transporterOptions so google-auth-library uses our agent too
    this.oauth2Client = new google.auth.OAuth2({
      clientId,
      clientSecret,
      redirectUri,
      transporterOptions: { agent: this.httpsAgent },
    });

    this.logger.log('✅ Gmail OAuth2 client initialized (IPv4 + keep-alive enabled)');
  }

  /**
   * Generate OAuth2 authorization URL for user to connect their Gmail
   * @param userId - User ID to be passed as state parameter (required)
   */
  getAuthUrl(userId: string): string {
    if (!this.oauth2Client) {
      throw new BadRequestException('Gmail OAuth2 not configured');
    }
    if (!userId) {
      throw new BadRequestException('userId is required to generate auth URL');
    }

    const authUrl = this.oauth2Client.generateAuthUrl({
      access_type: 'offline', // Request refresh token
      scope: [
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/gmail.modify',
      ],
      prompt: 'consent', // Force consent screen to get refresh token
      state: userId, // Pass userId as state to get it back in callback
    });

    this.logger.log(`Generated OAuth URL for user: ${userId} with state parameter`);
    return authUrl;
  }

  /**
   * Exchange authorization code for tokens and save to user account
   */
  async connectGmailAccount(userId: string, authCode: string) {
    if (!this.oauth2Client) {
      throw new BadRequestException('Gmail OAuth2 not configured');
    }

    try {
      // Exchange code for tokens
      const { tokens } = await this.oauth2Client.getToken(authCode);

      this.logger.log('✅ Gmail tokens obtained successfully');
      this.logger.log(`   Access Token: ${tokens.access_token?.substring(0, 20)}...`);
      this.logger.log(`   Refresh Token: ${tokens.refresh_token ? 'Present' : 'Missing'}`);

      // Set credentials
      this.oauth2Client.setCredentials(tokens);

      // Get user's Gmail email address
      const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });
      const profile = await gmail.users.getProfile({ userId: 'me' });
      const gmailEmail = profile.data.emailAddress;

      this.logger.log(`   Gmail Email: ${gmailEmail}`);

      // Save tokens to database
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          gmailAccessToken: tokens.access_token || null,
          gmailRefreshToken: tokens.refresh_token || null,
          gmailTokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
          gmailEmail: gmailEmail || null,
          gmailConnected: true,
        },
      });

      this.logger.log('✅ Gmail account connected successfully');

      // (Optional) Enable webhooks; non-fatal on failure
      await this.setupWebhooksForUser(userId).catch((e) =>
        this.logger.warn(`Webhook setup skipped: ${e.message}`),
      );

      return {
        success: true,
        email: gmailEmail,
        webhooksEnabled: true,
      };
    } catch (error: any) {
      this.logger.error('❌ Failed to connect Gmail account:', error);
      throw new BadRequestException('Failed to connect Gmail account: ' + error.message);
    }
  }

  /**
   * Set up Gmail push notifications (webhooks) for a user
   * This is called automatically when connecting Gmail
   */
  private async setupWebhooksForUser(userId: string, skipWebhookCheck = false): Promise<void> {
    try {
      this.logger.log(`🔔 Setting up Gmail webhooks for user ${userId}...`);

      const projectId = this.configService.get<string>('GOOGLE_CLOUD_PROJECT_ID');
      const topicName = this.configService.get<string>('GMAIL_PUBSUB_TOPIC') || 'gmail-notifications';

      if (!projectId) {
        this.logger.warn('⚠️  GOOGLE_CLOUD_PROJECT_ID not configured - skipping webhook setup');
        this.logger.warn('   Add GOOGLE_CLOUD_PROJECT_ID to .env to enable push notifications');
        return;
      }

      const gmail = await this.getGmailClient(userId, skipWebhookCheck);
      const fullTopicName = `projects/${projectId}/topics/${topicName}`;

      const response = await gmail.users.watch({
        userId: 'me',
        requestBody: {
          topicName: fullTopicName,
          labelIds: ['INBOX'],
          labelFilterAction: 'include',
        },
      });

      const { historyId, expiration } = response.data;

      await this.prisma.user.update({
        where: { id: userId },
        data: {
          gmailHistoryId: historyId ? String(historyId) : null,
          gmailWatchExpiration: expiration ? new Date(parseInt(expiration)) : null,
        },
      });

      const expirationDate = expiration ? new Date(parseInt(expiration)) : null;
      this.logger.log(`✅ Gmail webhooks enabled successfully`);
      this.logger.log(`   History ID: ${historyId}`);
      this.logger.log(`   Expires: ${expirationDate ? expirationDate.toISOString() : 'N/A'}`);
      this.logger.log(`   Topic: ${fullTopicName}`);
    } catch (error: any) {
      this.logger.error(`⚠️  Failed to set up webhooks (continuing anyway): ${error.message}`);
      this.logger.error(`   Gmail connection is still active, but push notifications may be disabled`);
    }
  }

  /**
   * Disconnect Gmail account
   */
  async disconnectGmailAccount(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        gmailAccessToken: null,
        gmailRefreshToken: null,
        gmailTokenExpiry: null,
        gmailEmail: null,
        gmailConnected: false,
      },
    });

    this.logger.log('✅ Gmail account disconnected');
  }

  /**
   * Get authenticated Gmail client for a user
   * Made public so other services (like webhook service) can use it
   */
  async getGmailClient(userId: string, skipWebhookCheck = false): Promise<gmail_v1.Gmail> {
    if (!this.oauth2Client) {
      throw new BadRequestException('Gmail OAuth2 not configured');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.gmailConnected || !user.gmailAccessToken) {
      throw new BadRequestException('Gmail account not connected');
    }

    // Refresh if expired
    const now = new Date();
    if (user.gmailTokenExpiry && user.gmailTokenExpiry < now) {
      this.logger.log('🔄 Refreshing expired Gmail token...');

      this.oauth2Client.setCredentials({ refresh_token: user.gmailRefreshToken || undefined });

      // Note: refreshAccessToken is still present; adjust if you upgrade libs later
      const { credentials } = await this.oauth2Client.refreshAccessToken();

      await this.prisma.user.update({
        where: { id: userId },
        data: {
          gmailAccessToken: credentials.access_token || null,
          gmailTokenExpiry: credentials.expiry_date ? new Date(credentials.expiry_date) : null,
        },
      });

      this.logger.log('✅ Gmail token refreshed successfully');
    } else {
      this.oauth2Client.setCredentials({
        access_token: user.gmailAccessToken || undefined,
        refresh_token: user.gmailRefreshToken || undefined,
      });
    }

    if (!skipWebhookCheck) {
      await this.checkAndRenewWebhooks(userId, user);
    }

    return google.gmail({ version: 'v1', auth: this.oauth2Client });
  }

  /**
   * Check if webhooks are expired or about to expire, and renew them
   */
  private async checkAndRenewWebhooks(userId: string, user?: any): Promise<void> {
    try {
      if (!user) {
        user = await this.prisma.user.findUnique({ where: { id: userId } });
      }

      if (!user?.gmailWatchExpiration) {
        this.logger.log(`⚠️  No webhook watch found for user ${userId}, setting up now...`);
        await this.setupWebhooksForUser(userId, true);
        return;
      }

      const now = new Date();
      const expirationDate = new Date(user.gmailWatchExpiration);
      const hoursUntilExpiration = (expirationDate.getTime() - now.getTime()) / (1000 * 60 * 60);

      if (hoursUntilExpiration < 24) {
        this.logger.log(`🔄 Webhook watch expires in ${hoursUntilExpiration.toFixed(1)} hours, renewing...`);
        await this.setupWebhooksForUser(userId, true);
      }
    } catch (error: any) {
      this.logger.warn(`⚠️  Failed to check/renew webhooks for user ${userId}: ${error.message}`);
    }
  }

  /**
   * Manually renew webhooks for a user
   */
  async renewWebhooks(userId: string): Promise<void> {
    this.logger.log(`🔄 Manually renewing webhooks for user ${userId}...`);
    await this.setupWebhooksForUser(userId);
  }

  /**
   * Send an email through user's Gmail account
   */
  async sendEmail(userId: string, options: SendEmailOptions): Promise<{
    success: boolean;
    messageId: string;
    threadId: string;
    emailId?: string;
  }> {
    const gmail = await this.getGmailClient(userId);

    this.logger.log('=== SENDING GMAIL EMAIL ===');
    this.logger.log(`To: ${options.to}`);
    this.logger.log(`Subject: ${options.subject}`);
    this.logger.log(`ThreadId: ${options.threadId || 'New thread'}`);
    if (options.inReplyTo) this.logger.log(`In-Reply-To: ${options.inReplyTo}`);
    if (options.references) this.logger.log(`References: ${options.references}`);

    try {
      const email = this.createEmailMessage(options);

      const response = await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: email,
          threadId: options.threadId,
        },
      });

      this.logger.log('✅ Gmail email sent successfully');
      this.logger.log(`   Message ID: ${response.data.id}`);
      this.logger.log(`   Thread ID: ${response.data.threadId}`);

      // Save email to database - create workflow if not provided
      let savedEmail: EmailModel | null = null;
      let workflowId = options.workflowId;

      if (!workflowId) {
        const workflow = await this.prisma.emailWorkflow.create({
          data: {
            name: `Email to ${options.to}`,
            type: 'general',
            status: 'active',
            eventId: options.eventId,
            taskId: options.taskId,
          },
        });
        workflowId = workflow.id;
        this.logger.log(`✅ Auto-created workflow with ID: ${workflowId}`);
      }

      savedEmail = await this.saveEmailToDatabase(
        { ...options, workflowId },
        response.data.id || '',
        response.data.threadId || '',
      );
      this.logger.log(`✅ Email saved to database with ID: ${savedEmail.id}`);

      await this.triggerCommunicationStageEvaluation(savedEmail);

      return {
        success: true,
        messageId: response.data.id || '',
        threadId: response.data.threadId || '',
        emailId: savedEmail?.id,
      };
    } catch (error: any) {
      this.logger.error('❌ Failed to send Gmail email:', error);
      throw new BadRequestException('Failed to send email: ' + error.message);
    }
  }

  /**
   * Get headers from the last message in a thread for proper reply threading
   */
  async getLastMessageHeaders(
    userId: string,
    threadId: string,
  ): Promise<{ messageIdHeader?: string; references?: string; subject?: string }> {
    const gmail = await this.getGmailClient(userId);
    const response = await gmail.users.threads.get({ userId: 'me', id: threadId, format: 'full' });
    const messages = response.data.messages || [];
    if (messages.length === 0) return {};
    const last = messages[messages.length - 1];
    const headers = last.payload?.headers || [];
    const getHeader = (name: string) => headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';
    const msgId = getHeader('Message-Id') || getHeader('Message-ID') || undefined;
    const refs = getHeader('References') || undefined;
    const subj = getHeader('Subject') || undefined;
    return { messageIdHeader: msgId, references: refs, subject: subj };
  }

  /**
   * Save sent email to database
   */
  private async saveEmailToDatabase(options: SendEmailOptions, gmailMessageId: string, gmailThreadId: string) {
    return await this.prisma.email.create({
      data: {
        workflowId: options.workflowId!,
        eventId: options.eventId,
        taskId: options.taskId,
        recipientType: options.recipientType || 'contact',
        recipientId: options.recipientId,
        recipientEmail: options.to,
        recipientName: options.recipientName,
        contactId: options.contactId,
        attendeeId: options.attendeeId,
        subject: options.subject,
        body: options.html || options.body,
        stage: options.stage || 'initial-inquiry',
        status: 'sent',
        gmailMessageId: gmailMessageId,
        gmailThreadId: gmailThreadId,
        sentAt: new Date(),
        metadata: options.metadata,
        parentEmailId: options.parentEmailId,
      },
    });
  }

  private async triggerCommunicationStageEvaluation(email: EmailModel | null) {
    if (!email) return;

    if (!email.taskId) {
      await this.automationService.ensureThreadStageDecision(email.id);
      return;
    }

    try {
      await this.automationService.evaluateTaskCommunication(email.taskId, {
        emailId: email.id,
      });
    } catch (error: any) {
      this.logger.warn(
        `Failed to evaluate communication stage for email ${email.id}: ${error.message || 'Unknown error'}`,
      );
      await this.automationService.ensureThreadStageDecision(email.id);
    }
  }

  /**
   * Create RFC 2822 formatted email message
   */
  private createEmailMessage(options: SendEmailOptions): string {
    const { to, subject, body, html, inReplyTo, references } = options;

    const headers = [
      `To: ${to}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
    ];

    if (inReplyTo) headers.push(`In-Reply-To: ${inReplyTo}`);
    if (references) headers.push(`References: ${references}`);

    if (html) {
      headers.push('Content-Type: text/html; charset=utf-8');
    } else {
      headers.push('Content-Type: text/plain; charset=utf-8');
    }

    const email = headers.join('\r\n') + '\r\n\r\n' + (html || body);

    // base64url
    return Buffer.from(email)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  /**
   * Get emails from a thread
   */
  async getThread(userId: string, threadId: string): Promise<GmailMessage[]> {
    const gmail = await this.getGmailClient(userId);

    this.logger.log(`📧 Fetching Gmail thread: ${threadId}`);

    try {
      const response = await gmail.users.threads.get({
        userId: 'me',
        id: threadId,
        format: 'full',
      });

      const messages = response.data.messages || [];
      const parsedMessages: GmailMessage[] = [];

      for (const message of messages) {
        parsedMessages.push(this.parseMessage(message));
      }

      this.logger.log(`✅ Retrieved ${parsedMessages.length} messages from thread`);
      return parsedMessages;
    } catch (error: any) {
      this.logger.error('❌ Failed to get Gmail thread:', error);
      throw new BadRequestException('Failed to get thread: ' + error.message);
    }
  }

  /**
   * Search for emails matching a query
   */
  async searchEmails(userId: string, query: string, maxResults: number = 10): Promise<GmailMessage[]> {
    const gmail = await this.getGmailClient(userId);

    this.logger.log(`🔍 Searching Gmail: ${query}`);

    try {
      const response = await gmail.users.messages.list({
        userId: 'me',
        q: query,
        maxResults,
      });

      const messageIds = response.data.messages || [];
      const messages: GmailMessage[] = [];

      for (const messageRef of messageIds) {
        const messageResponse = await gmail.users.messages.get({
          userId: 'me',
          id: messageRef.id || '',
          format: 'full',
        });

        messages.push(this.parseMessage(messageResponse.data));
      }

      this.logger.log(`✅ Found ${messages.length} emails`);
      return messages;
    } catch (error: any) {
      this.logger.error('❌ Failed to search Gmail:', error);
      throw new BadRequestException('Failed to search emails: ' + error.message);
    }
  }

  /**
   * Parse Gmail API message into our format
   */
  private parseMessage(message: gmail_v1.Schema$Message): GmailMessage {
    const headers = message.payload?.headers || [];
    const getHeader = (name: string): string =>
      headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

    // Extract body
    let body = '';
    if (message.payload?.body?.data) {
      body = Buffer.from(message.payload.body.data, 'base64').toString('utf-8');
    } else if (message.payload?.parts) {
      for (const part of message.payload.parts) {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          body = Buffer.from(part.body.data, 'base64').toString('utf-8');
          break;
        }
      }
      if (!body) {
        for (const part of message.payload.parts) {
          if (part.mimeType === 'text/html' && part.body?.data) {
            body = Buffer.from(part.body.data, 'base64').toString('utf-8');
            break;
          }
        }
      }
    }

    const internalDate = message.internalDate ? parseInt(message.internalDate) : Date.now();
    const messageIdHeader = getHeader('Message-Id') || getHeader('Message-ID');

    return {
      id: message.id || '',
      threadId: message.threadId || '',
      subject: getHeader('Subject'),
      from: getHeader('From'),
      to: getHeader('To'),
      body: body,
      snippet: message.snippet || '',
      date: new Date(internalDate),
      inReplyTo: getHeader('In-Reply-To'),
      references: getHeader('References'),
      messageIdHeader,
    };
  }

  /**
   * Check if user has Gmail connected
   */
  async isGmailConnected(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { gmailConnected: true },
    });
    return user?.gmailConnected || false;
  }

  /**
   * Get Gmail connection status
   */
  async getGmailStatus(userId: string): Promise<{
    connected: boolean;
    email?: string;
    tokenExpiry?: Date;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        gmailConnected: true,
        gmailEmail: true,
        gmailTokenExpiry: true,
      },
    });

    return {
      connected: user?.gmailConnected || false,
      email: user?.gmailEmail || undefined,
      tokenExpiry: user?.gmailTokenExpiry || undefined,
    };
  }
}
