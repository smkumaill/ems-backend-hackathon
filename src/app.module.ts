import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { EventsModule } from './events/events.module';
import { TasksModule } from './tasks/tasks.module';
import { VendorsModule } from './vendors/vendors.module';
import { ContactsModule } from './contacts/contacts.module';
import { AttendeesModule } from './attendees/attendees.module';
import { EmailEngineModule } from './email-engine/email-engine.module';
import { GmailModule } from './gmail/gmail.module';
import { UsersModule } from './users/users.module';
import { EmailsModule } from './emails/emails.module';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { AuthModule } from './auth/auth.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { WorkflowsModule } from './workflows/workflows.module';
import { NotificationsModule } from './notifications/notifications.module';
import { FeedbackModule } from './feedback/feedback.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { AutomationModule } from './automation/automation.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    EventsModule,
    TasksModule,
    VendorsModule,
    ContactsModule,
    AttendeesModule,
    EmailEngineModule,
    GmailModule,
    AuthModule,
    UsersModule,
    EmailsModule,
    OrganizationsModule,
    WorkflowsModule,
    NotificationsModule,
    FeedbackModule,
    DashboardModule,
    AutomationModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes('*'); // Apply to all routes
  }
}
