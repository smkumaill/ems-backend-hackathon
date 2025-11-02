import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationsGateway } from './notifications.gateway';
import { EmailNotificationPayload } from './dto/email-notification.dto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface PersistedEmailNotification {
  id: string;
  status: string;
  createdAt: Date;
  readAt: Date | null;
  payload: EmailNotificationPayload;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly gateway: NotificationsGateway,
    private readonly prisma: PrismaService,
  ) {}

  async notifyEmailReceived(
    userId: string,
    payload: Extract<
      EmailNotificationPayload,
      { type: 'email.reply.received' }
    >,
  ): Promise<void> {
    this.logger.log(
      `🗂️ Recording reply notification for user ${userId} | email ${payload.emailId} | task ${payload.taskId ?? 'n/a'} | contact ${payload.contactId ?? 'n/a'}`,
    );
    await this.saveEmailNotification(userId, payload, { emit: true });
  }

  async notifyDraftGenerated(
    userId: string,
    payload: Extract<
      EmailNotificationPayload,
      { type: 'email.draft.generated' }
    >,
  ): Promise<void> {
    this.logger.log(
      `📝 Recording draft notification for user ${userId} | email ${payload.emailId} | task ${payload.taskId ?? 'n/a'} | contact ${payload.contactId ?? 'n/a'}`,
    );
    await this.saveEmailNotification(userId, payload, { emit: true });
  }

  async getEmailNotifications(
    userId: string,
    status?: 'unread' | 'read',
  ): Promise<PersistedEmailNotification[]> {
    const notifications = await this.prisma.emailNotification.findMany({
      where: {
        userId,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    return notifications.map((record) => this.toPersistedNotification(record));
  }

  async markEmailNotificationAsRead(
    userId: string,
    notificationId: string,
  ): Promise<PersistedEmailNotification> {
    const existing = await this.prisma.emailNotification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Notification not found');
    }

    if (existing.status !== 'read') {
      await this.prisma.emailNotification.update({
        where: { id: notificationId },
        data: {
          status: 'read',
          readAt: new Date(),
        },
      });
    }

    const updated = await this.prisma.emailNotification.findUnique({
      where: { id: notificationId },
    });

    if (!updated) {
      throw new NotFoundException('Notification not found after update');
    }

    return this.toPersistedNotification(updated);
  }

  async markAllEmailNotificationsAsRead(userId: string): Promise<number> {
    const result = await this.prisma.emailNotification.updateMany({
      where: { userId, status: 'unread' },
      data: { status: 'read', readAt: new Date() },
    });

    return result.count;
  }

  private async saveEmailNotification(
    userId: string,
    payload: EmailNotificationPayload,
    options: { emit: boolean },
  ): Promise<void> {
    await this.prisma.emailNotification.upsert({
      where: {
        userId_emailId_type: {
          userId,
          emailId: payload.emailId,
          type: payload.type,
        },
      },
      update: {
        status: 'unread',
        readAt: null,
        metadata: payload as unknown as Prisma.JsonObject,
      },
      create: {
        userId,
        emailId: payload.emailId,
        type: payload.type,
        metadata: payload as unknown as Prisma.JsonObject,
        status: 'unread',
      },
    });

    this.logger.verbose(
      `📬 Stored notification for user ${userId} | type ${payload.type} | payload ${JSON.stringify(
        payload,
      )}`,
    );

    if (options.emit) {
      this.gateway.emitEmailNotification(userId, payload);
    }
  }

  private toPersistedNotification(record: {
    id: string;
    status: string;
    createdAt: Date;
    readAt: Date | null;
    metadata: Prisma.JsonValue | null;
  }): PersistedEmailNotification {
    return {
      id: record.id,
      status: record.status,
      createdAt: record.createdAt,
      readAt: record.readAt,
      payload: this.deserializePayload(record.metadata),
    };
  }

  private deserializePayload(
    metadata: Prisma.JsonValue | null,
  ): EmailNotificationPayload {
    if (
      !metadata ||
      (typeof metadata !== 'object' && !Array.isArray(metadata))
    ) {
      throw new NotFoundException('Notification payload is missing or invalid');
    }

    return metadata as unknown as EmailNotificationPayload;
  }
}
