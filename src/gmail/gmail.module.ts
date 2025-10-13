import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GmailService } from './gmail.service';
import { GmailController } from './gmail.controller';
import { GmailWebhookService } from './gmail-webhook.service';
import { GmailWebhookController } from './gmail-webhook.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [ConfigModule, PrismaModule],
  providers: [GmailService, GmailWebhookService],
  controllers: [GmailController, GmailWebhookController],
  exports: [GmailService, GmailWebhookService],
})
export class GmailModule {}
