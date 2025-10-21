import { Injectable, Logger } from '@nestjs/common';
import { NotificationsGateway } from './notifications.gateway';
import { EmailNotificationPayload } from './dto/email-notification.dto';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly gateway: NotificationsGateway) {}

  notifyEmailReceived(
    userId: string,
    payload: Extract<EmailNotificationPayload, { type: 'email.received' }>,
  ): void {
    this.logger.log(
      `🚀 Dispatching email notification for user ${userId} | email ${payload.emailId} | task ${payload.taskId ?? 'n/a'} | contact ${payload.contactId ?? 'n/a'}`,
    );
    this.logger.verbose(
      `Notification payload: ${JSON.stringify({
        subject: payload.subject,
        receivedAt: payload.receivedAt,
        from: payload.from,
        threadId: payload.threadId,
      })}`,
    );
    this.gateway.emitEmailNotification(userId, payload);
  }

  notifyDraftGenerated(
    userId: string,
    payload: Extract<EmailNotificationPayload, { type: 'email.draft.generated' }>,
  ): void {
    this.logger.log(
      `📝 Dispatching draft notification for user ${userId} | email ${payload.emailId} | task ${payload.taskId ?? 'n/a'} | contact ${payload.contactId ?? 'n/a'}`,
    );
    this.logger.verbose(
      `Draft notification payload: ${JSON.stringify({
        subject: payload.subject,
        createdAt: payload.receivedAt,
        stage: payload.stage,
        generatedBy: payload.draftMetadata?.generatedByUserId,
      })}`,
    );
    this.gateway.emitEmailNotification(userId, payload);
  }
}
