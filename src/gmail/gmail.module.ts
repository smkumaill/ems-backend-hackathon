import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GmailService } from './gmail.service';
import { GmailController } from './gmail.controller';
import { GmailWebhookService } from './gmail-webhook.service';
import { GmailWebhookController } from './gmail-webhook.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { EmailGenerationService } from '../email-engine/email-generation.service';
import { CommunicationStageService } from '../email-engine/communication-stage.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AutomationModule } from '../automation/automation.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuthModule,
    NotificationsModule,
    AutomationModule,
  ],
  providers: [
    GmailService,
    GmailWebhookService,
    EmailGenerationService,
    CommunicationStageService,
  ],
  controllers: [GmailController, GmailWebhookController],
  exports: [GmailService, GmailWebhookService],
})
export class GmailModule {}
