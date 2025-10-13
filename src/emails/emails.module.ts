import { Module } from '@nestjs/common';
import { EmailsController } from './emails.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { GmailModule } from '../gmail/gmail.module';

@Module({
  imports: [PrismaModule, GmailModule],
  controllers: [EmailsController],
})
export class EmailsModule {}
