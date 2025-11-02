import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EmailEngineController } from './email-engine.controller';
import { EmailEngineService } from './email-engine.service';
import { EmailGenerationService } from './email-generation.service';
import { EmailWorkflowService } from './email-workflow.service';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../email/email.module';
import { GmailModule } from '../gmail/gmail.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    EmailModule,
    GmailModule,
    NotificationsModule,
  ],
  controllers: [EmailEngineController],
  providers: [EmailEngineService, EmailGenerationService, EmailWorkflowService],
  exports: [EmailEngineService, EmailGenerationService, EmailWorkflowService],
})
export class EmailEngineModule {}
