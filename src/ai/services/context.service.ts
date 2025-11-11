import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface UserContext {
  user: {
    id: string;
    name: string;
    email: string;
    organization: string;
  };
  recentEmails?: Array<{
    id: string;
    subject: string;
    recipient: string;
    status: string;
    sentAt: Date;
  }>;
  workflows?: Array<{
    id: string;
    name: string;
    status: string;
    stageCount: number;
  }>;
  contacts?: Array<{
    id: string;
    name: string;
    email: string;
    organization: string;
  }>;
  recentEvents?: Array<{
    id: string;
    title: string;
    date: Date;
  }>;
  stats?: {
    totalEmails: number;
    totalContacts: number;
    totalWorkflows: number;
    totalEvents: number;
  };
}

@Injectable()
export class ContextService {
  private readonly logger = new Logger(ContextService.name);

  constructor(private readonly prisma: PrismaService) {}

  async gatherUserContext(
    userId: string,
    options?: {
      includeEmails?: boolean;
      includeWorkflows?: boolean;
      includeContacts?: boolean;
      includeEvents?: boolean;
      emailLimit?: number;
      contactLimit?: number;
    },
  ): Promise<UserContext> {
    this.logger.debug(`Gathering context for user: ${userId}`);

    try {
      // Get user info
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          organization: true,
        },
      });

      if (!user) {
        throw new Error('User not found');
      }

      const context: UserContext = {
        user: {
          id: user.id,
          name: user.name || 'User',
          email: user.email,
          organization: user.organization.name,
        },
      };

      // Get recent emails if requested
      if (options?.includeEmails !== false) {
        const emails = await this.prisma.email.findMany({
          orderBy: { sentAt: 'desc' },
          take: options?.emailLimit || 10,
          select: {
            id: true,
            subject: true,
            recipientEmail: true,
            status: true,
            sentAt: true,
          },
        });

        context.recentEmails = emails.map((e) => ({
          id: e.id,
          subject: e.subject || 'No subject',
          recipient: e.recipientEmail,
          status: e.status,
          sentAt: e.sentAt || new Date(),
        }));
      }

      // Get workflows if requested
      if (options?.includeWorkflows !== false) {
        const workflows = await this.prisma.emailWorkflow.findMany({
          take: 5,
          include: {
            _count: {
              select: { emails: true },
            },
          },
        });

        context.workflows = workflows.map((w) => ({
          id: w.id,
          name: w.name,
          status: w.status,
          stageCount: w._count.emails,
        }));
      }

      // Get contacts if requested
      if (options?.includeContacts !== false) {
        const contacts = await this.prisma.contact.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: options?.contactLimit || 10,
          select: {
            id: true,
            name: true,
            email: true,
            category: true,
          },
        });

        context.contacts = contacts.map((c) => ({
          id: c.id,
          name: c.name,
          email: c.email || 'No email',
          organization: c.category || 'N/A',
        }));
      }

      // Get recent events if requested
      if (options?.includeEvents !== false) {
        const events = await this.prisma.event.findMany({
          where: {
            owners: {
              some: { userId },
            },
          },
          orderBy: { eventDate: 'desc' },
          take: 5,
          select: {
            id: true,
            name: true,
            eventDate: true,
          },
        });

        context.recentEvents = events.map((e) => ({
          id: e.id,
          title: e.name,
          date: e.eventDate,
        }));
      }

      // Get stats
      const [emailCount, contactCount, workflowCount, eventCount] =
        await Promise.all([
          this.prisma.email.count(),
          this.prisma.contact.count({ where: { userId } }),
          this.prisma.emailWorkflow.count(),
          this.prisma.event.count({
            where: { owners: { some: { userId } } },
          }),
        ]);

      context.stats = {
        totalEmails: emailCount,
        totalContacts: contactCount,
        totalWorkflows: workflowCount,
        totalEvents: eventCount,
      };

      this.logger.debug(`Context gathered successfully for user: ${userId}`);
      return context;
    } catch (error) {
      this.logger.error(
        `Error gathering context for user ${userId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  buildContextPrompt(context: UserContext): string {
    const parts: string[] = [];

    // User info
    parts.push(`You are assisting ${context.user.name} (${context.user.email}) from ${context.user.organization}.`);

    // Stats
    if (context.stats) {
      parts.push(
        `\nUser Statistics:`,
        `- Total Emails Sent: ${context.stats.totalEmails}`,
        `- Total Contacts: ${context.stats.totalContacts}`,
        `- Total Workflows: ${context.stats.totalWorkflows}`,
        `- Total Events: ${context.stats.totalEvents}`,
      );
    }

    // Recent emails
    if (context.recentEmails && context.recentEmails.length > 0) {
      parts.push(`\nRecent Emails (last ${context.recentEmails.length}):`);
      context.recentEmails.forEach((email, idx) => {
        parts.push(
          `${idx + 1}. To: ${email.recipient}, Subject: "${email.subject}", Status: ${email.status}`,
        );
      });
    }

    // Workflows
    if (context.workflows && context.workflows.length > 0) {
      parts.push(`\nAvailable Workflows:`);
      context.workflows.forEach((wf, idx) => {
        parts.push(
          `${idx + 1}. ${wf.name} (${wf.status}, ${wf.stageCount} stages)`,
        );
      });
    }

    // Contacts
    if (context.contacts && context.contacts.length > 0) {
      parts.push(`\nRecent Contacts (last ${context.contacts.length}):`);
      context.contacts.forEach((contact, idx) => {
        parts.push(
          `${idx + 1}. ${contact.name} (${contact.email}) - ${contact.organization}`,
        );
      });
    }

    // Events
    if (context.recentEvents && context.recentEvents.length > 0) {
      parts.push(`\nRecent Events:`);
      context.recentEvents.forEach((event, idx) => {
        parts.push(
          `${idx + 1}. ${event.title} - ${event.date.toLocaleDateString()}`,
        );
      });
    }

    return parts.join('\n');
  }
}
