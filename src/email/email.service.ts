import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter;
  private isConfigured: boolean = false;

  constructor(private configService: ConfigService) {
    this.initializeTransporter();
  }

  private initializeTransporter() {
    try {
      const smtpHost = this.configService.get<string>('SMTP_HOST');
      const smtpPort = this.configService.get<number>('SMTP_PORT');
      const smtpUser = this.configService.get<string>('SMTP_USER');
      const smtpPassword = this.configService.get<string>('SMTP_PASSWORD');
      const smtpSecure = this.configService.get<boolean>('SMTP_SECURE', false);

      // Check if SMTP is configured
      if (!smtpHost || !smtpUser) {
        this.logger.warn(
          '⚠️  SMTP not configured - emails will be logged but not sent',
        );
        this.logger.warn(
          '   To enable email sending, set SMTP_HOST, SMTP_USER, SMTP_PASSWORD in .env',
        );
        this.isConfigured = false;
        return;
      }

      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort || 587,
        secure: smtpSecure, // true for 465, false for other ports
        auth: {
          user: smtpUser,
          pass: smtpPassword,
        },
      });

      this.isConfigured = true;
      this.logger.log('✅ Email service initialized successfully');
      this.logger.log(`   SMTP Host: ${smtpHost}`);
      this.logger.log(`   SMTP Port: ${smtpPort || 587}`);
      this.logger.log(`   SMTP User: ${smtpUser}`);

      // Verify connection configuration
      this.verifyConnection();
    } catch (error) {
      this.logger.error('❌ Failed to initialize email service:', error);
      this.isConfigured = false;
    }
  }

  private async verifyConnection() {
    if (!this.isConfigured) {
      return;
    }

    try {
      await this.transporter.verify();
      this.logger.log('✅ SMTP connection verified successfully');
    } catch (error) {
      this.logger.error(
        '❌ SMTP connection verification failed:',
        error.message,
      );
      this.logger.warn(
        '   Emails will be logged but not sent until SMTP is properly configured',
      );
      this.isConfigured = false;
    }
  }

  /**
   * Send an email
   */
  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    const { to, subject, html, text, from, replyTo } = options;

    this.logger.log('=== SENDING EMAIL ===');
    this.logger.log(`To: ${to}`);
    this.logger.log(`Subject: ${subject}`);
    this.logger.log(`Body length: ${html.length} characters`);
    this.logger.log('====================');

    // If SMTP is not configured, log the email but don't actually send
    if (!this.isConfigured) {
      this.logger.warn('⚠️  SMTP not configured - email logged but not sent');
      this.logger.log('Email preview:');
      this.logger.log(`  To: ${to}`);
      this.logger.log(`  Subject: ${subject}`);
      this.logger.log(`  Body (first 200 chars): ${html.substring(0, 200)}...`);

      return {
        success: false,
        error: 'SMTP not configured',
      };
    }

    try {
      const smtpUser = this.configService.get<string>('SMTP_USER');
      const smtpFrom = this.configService.get<string>('SMTP_FROM');
      const fromAddress = from || smtpFrom || smtpUser || '';

      const info = await this.transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        html,
        text: text || this.htmlToText(html),
        replyTo: replyTo || fromAddress,
      });

      this.logger.log('✅ Email sent successfully');
      this.logger.log(`   Message ID: ${info?.messageId || 'N/A'}`);
      this.logger.log(`   Response: ${info?.response || 'N/A'}`);

      return {
        success: true,
        messageId: info?.messageId,
      };
    } catch (error) {
      this.logger.error('❌ Failed to send email:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Convert HTML to plain text (basic implementation)
   */
  private htmlToText(html: string): string {
    return html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
  }

  /**
   * Check if email service is configured and ready
   */
  isReady(): boolean {
    return this.isConfigured;
  }

  /**
   * Get configuration status
   */
  getStatus(): { configured: boolean; host?: string; user?: string } {
    return {
      configured: this.isConfigured,
      host: this.configService.get<string>('SMTP_HOST'),
      user: this.configService.get<string>('SMTP_USER'),
    };
  }
}
