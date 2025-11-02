import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  DashboardStatsDto,
  EventStatsDto,
  TaskStatsDto,
  EmailStatsDto,
  ContactStatsDto,
  AttendeeStatsDto,
  WorkflowStatsDto,
  NotificationStatsDto,
  ActivityStatsDto,
  GmailIntegrationStatsDto,
} from './dto/dashboard-stats.dto';
import { QueryDashboardDto, TimeRange } from './dto/query-dashboard.dto';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Get comprehensive dashboard statistics for a user
   */
  async getDashboardStats(
    userId: string,
    query: QueryDashboardDto,
  ): Promise<DashboardStatsDto> {
    this.logger.log(`Getting dashboard stats for user: ${userId}`);

    const {
      timeRange = TimeRange.ALL_TIME,
      recentLimit = 5,
      includeBreakdowns = true,
      includeActivity = true,
    } = query;

    // Get date range based on timeRange parameter
    const dateRange = this.getDateRange(timeRange);

    // Fetch all stats in parallel for better performance
    const [
      events,
      tasks,
      emails,
      contacts,
      attendees,
      workflows,
      notifications,
      activity,
      gmailIntegration,
    ] = await Promise.all([
      this.getEventStats(userId, dateRange, recentLimit),
      this.getTaskStats(userId, dateRange, recentLimit, includeBreakdowns),
      this.getEmailStats(userId, dateRange, recentLimit, includeBreakdowns),
      this.getContactStats(userId, recentLimit, includeBreakdowns),
      this.getAttendeeStats(userId, recentLimit),
      this.getWorkflowStats(userId),
      this.getNotificationStats(userId, includeBreakdowns),
      includeActivity
        ? this.getActivityStats(userId, recentLimit)
        : this.getEmptyActivityStats(),
      this.getGmailIntegrationStats(userId),
    ]);

    return {
      events,
      tasks,
      emails,
      contacts,
      attendees,
      workflows,
      notifications,
      activity,
      gmailIntegration,
      generatedAt: new Date(),
    };
  }

  /**
   * Get event statistics
   */
  private async getEventStats(
    userId: string,
    dateRange: { start?: Date; end?: Date },
    recentLimit: number,
  ): Promise<EventStatsDto> {
    const now = new Date();

    // Get user's events through EventUser relationship
    const userEvents = await this.prisma.eventUser.findMany({
      where: { userId },
      select: { eventId: true },
    });
    const eventIds = userEvents.map((e) => e.eventId);

    const whereClause: any = {
      id: { in: eventIds },
    };

    if (dateRange.start || dateRange.end) {
      whereClause.createdAt = {};
      if (dateRange.start) whereClause.createdAt.gte = dateRange.start;
      if (dateRange.end) whereClause.createdAt.lte = dateRange.end;
    }

    const [total, upcoming, past, thisMonth, thisWeek, recentEvents] =
      await Promise.all([
        this.prisma.event.count({ where: whereClause }),
        this.prisma.event.count({
          where: { ...whereClause, eventDate: { gte: now } },
        }),
        this.prisma.event.count({
          where: { ...whereClause, eventDate: { lt: now } },
        }),
        this.prisma.event.count({
          where: {
            ...whereClause,
            createdAt: { gte: this.getStartOfMonth() },
          },
        }),
        this.prisma.event.count({
          where: {
            ...whereClause,
            createdAt: { gte: this.getStartOfWeek() },
          },
        }),
        this.prisma.event.findMany({
          where: whereClause,
          orderBy: { createdAt: 'desc' },
          take: recentLimit,
          select: {
            id: true,
            name: true,
            eventDate: true,
            city: true,
            venue: true,
            attendeeCount: true,
          },
        }),
      ]);

    return {
      total,
      upcoming,
      past,
      thisMonth,
      thisWeek,
      recentEvents: recentEvents.map((e) => ({
        ...e,
        city: e.city ?? undefined,
        venue: e.venue ?? undefined,
        attendeeCount: e.attendeeCount ?? undefined,
      })),
    };
  }

  /**
   * Get task statistics
   */
  private async getTaskStats(
    userId: string,
    dateRange: { start?: Date; end?: Date },
    recentLimit: number,
    includeBreakdowns: boolean,
  ): Promise<TaskStatsDto> {
    const now = new Date();

    // Get user's events to filter tasks
    const userEvents = await this.prisma.eventUser.findMany({
      where: { userId },
      select: { eventId: true },
    });
    const eventIds = userEvents.map((e) => e.eventId);

    // If user has no events, return empty stats
    if (eventIds.length === 0) {
      this.logger.log(
        `User ${userId} has no events, returning empty task stats`,
      );
      return {
        total: 0,
        inProgress: 0,
        completed: 0,
        notStarted: 0,
        cancelled: 0,
        overdue: 0,
        dueThisWeek: 0,
        byWorkflow: [],
        recentTasks: [],
      };
    }

    const whereClause: any = {
      eventId: { in: eventIds },
    };

    if (dateRange.start || dateRange.end) {
      whereClause.createdAt = {};
      if (dateRange.start) whereClause.createdAt.gte = dateRange.start;
      if (dateRange.end) whereClause.createdAt.lte = dateRange.end;
    }

    const [
      total,
      inProgress,
      completed,
      notStarted,
      cancelled,
      overdue,
      dueThisWeek,
      recentTasks,
    ] = await Promise.all([
      this.prisma.task.count({ where: whereClause }),
      this.prisma.task.count({
        where: { ...whereClause, workflowStatus: 'in_progress' },
      }),
      this.prisma.task.count({
        where: { ...whereClause, workflowStatus: 'completed' },
      }),
      this.prisma.task.count({
        where: { ...whereClause, workflowStatus: 'not_started' },
      }),
      this.prisma.task.count({
        where: { ...whereClause, workflowStatus: 'cancelled' },
      }),
      this.prisma.task.count({
        where: {
          ...whereClause,
          decisionDate: { lt: now },
          workflowStatus: { not: 'completed' },
        },
      }),
      this.prisma.task.count({
        where: {
          ...whereClause,
          decisionDate: {
            gte: now,
            lte: this.getEndOfWeek(),
          },
        },
      }),
      this.prisma.task.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        take: recentLimit,
        select: {
          id: true,
          name: true,
          type: true,
          workflowStatus: true,
          decisionDate: true,
          event: { select: { name: true } },
        },
      }),
    ]);

    // Get workflow breakdown if requested
    let byWorkflow: { workflowName: string; count: number }[] = [];
    if (includeBreakdowns) {
      const workflowGroups = await this.prisma.task.groupBy({
        by: ['workflowId'],
        where: whereClause,
        _count: true,
      });

      const workflowIds = workflowGroups
        .map((g) => g.workflowId)
        .filter((id) => id !== null);

      const workflows = await this.prisma.workflow.findMany({
        where: { id: { in: workflowIds } },
        select: { id: true, name: true },
      });

      byWorkflow = workflowGroups.map((group) => ({
        workflowName:
          workflows.find((w) => w.id === group.workflowId)?.name ||
          'No Workflow',
        count: group._count,
      }));
    }

    return {
      total,
      inProgress,
      completed,
      notStarted,
      cancelled,
      overdue,
      dueThisWeek,
      byWorkflow,
      recentTasks: recentTasks.map((task) => ({
        id: task.id,
        name: task.name,
        type: task.type ?? undefined,
        workflowStatus: task.workflowStatus,
        eventName: task.event.name,
        decisionDate: task.decisionDate ?? undefined,
      })),
    };
  }

  /**
   * Get email statistics
   */
  private async getEmailStats(
    userId: string,
    dateRange: { start?: Date; end?: Date },
    recentLimit: number,
    includeBreakdowns: boolean,
  ): Promise<EmailStatsDto> {
    // Get user's events to filter emails
    const userEvents = await this.prisma.eventUser.findMany({
      where: { userId },
      select: { eventId: true },
    });
    const eventIds = userEvents.map((e) => e.eventId);

    // If user has no events, return empty stats
    if (eventIds.length === 0) {
      this.logger.log(
        `User ${userId} has no events, returning empty email stats`,
      );
      return {
        total: 0,
        drafts: 0,
        sent: 0,
        replied: 0,
        failed: 0,
        sentToday: 0,
        sentThisWeek: 0,
        sentThisMonth: 0,
        replyRate: 0,
        avgResponseTime: undefined,
        byStage: [],
        byStatus: [],
        recentEmails: [],
      };
    }

    const whereClause: any = {
      eventId: { in: eventIds },
    };

    if (dateRange.start || dateRange.end) {
      whereClause.createdAt = {};
      if (dateRange.start) whereClause.createdAt.gte = dateRange.start;
      if (dateRange.end) whereClause.createdAt.lte = dateRange.end;
    }

    const [
      total,
      drafts,
      sent,
      replied,
      failed,
      sentToday,
      sentThisWeek,
      sentThisMonth,
      recentEmails,
    ] = await Promise.all([
      this.prisma.email.count({ where: whereClause }),
      this.prisma.email.count({ where: { ...whereClause, status: 'draft' } }),
      this.prisma.email.count({ where: { ...whereClause, status: 'sent' } }),
      this.prisma.email.count({ where: { ...whereClause, status: 'replied' } }),
      this.prisma.email.count({ where: { ...whereClause, status: 'failed' } }),
      this.prisma.email.count({
        where: {
          ...whereClause,
          sentAt: { gte: this.getStartOfDay() },
        },
      }),
      this.prisma.email.count({
        where: {
          ...whereClause,
          sentAt: { gte: this.getStartOfWeek() },
        },
      }),
      this.prisma.email.count({
        where: {
          ...whereClause,
          sentAt: { gte: this.getStartOfMonth() },
        },
      }),
      this.prisma.email.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        take: recentLimit,
        select: {
          id: true,
          subject: true,
          recipientEmail: true,
          recipientName: true,
          status: true,
          sentAt: true,
          repliedAt: true,
        },
      }),
    ]);

    // Calculate reply rate
    const replyRate = sent > 0 ? Math.round((replied / sent) * 100) : 0;

    // Calculate average response time (only for replied emails)
    let avgResponseTime: number | undefined;
    const repliedEmails = await this.prisma.email.findMany({
      where: {
        ...whereClause,
        status: 'replied',
        sentAt: { not: null },
        repliedAt: { not: null },
      },
      select: { sentAt: true, repliedAt: true },
    });

    if (repliedEmails.length > 0) {
      const totalResponseTime = repliedEmails.reduce((sum, email) => {
        if (email.sentAt && email.repliedAt) {
          const diffMs = email.repliedAt.getTime() - email.sentAt.getTime();
          return sum + diffMs / (1000 * 60 * 60); // Convert to hours
        }
        return sum;
      }, 0);
      avgResponseTime = Math.round(totalResponseTime / repliedEmails.length);
    }

    // Get breakdowns if requested
    let byStage: { stage: string; count: number }[] = [];
    let byStatus: { status: string; count: number }[] = [];

    if (includeBreakdowns) {
      const stageGroups = await this.prisma.email.groupBy({
        by: ['stage'],
        where: whereClause,
        _count: true,
      });
      byStage = stageGroups.map((g) => ({ stage: g.stage, count: g._count }));

      const statusGroups = await this.prisma.email.groupBy({
        by: ['status'],
        where: whereClause,
        _count: true,
      });
      byStatus = statusGroups.map((g) => ({
        status: g.status,
        count: g._count,
      }));
    }

    return {
      total,
      drafts,
      sent,
      replied,
      failed,
      sentToday,
      sentThisWeek,
      sentThisMonth,
      replyRate,
      avgResponseTime,
      byStage,
      byStatus,
      recentEmails: recentEmails.map((e) => ({
        ...e,
        recipientName: e.recipientName ?? undefined,
        sentAt: e.sentAt ?? undefined,
        repliedAt: e.repliedAt ?? undefined,
      })),
    };
  }

  /**
   * Get contact statistics
   */
  private async getContactStats(
    userId: string,
    recentLimit: number,
    includeBreakdowns: boolean,
  ): Promise<ContactStatsDto> {
    const total = await this.prisma.contact.count({ where: { userId } });

    let byCategory: { category: string; count: number }[] = [];
    let byType: { contactType: string; count: number }[] = [];

    if (includeBreakdowns) {
      const categoryGroups = await this.prisma.contact.groupBy({
        by: ['category'],
        where: { userId },
        _count: true,
      });
      byCategory = categoryGroups.map((g) => ({
        category: g.category,
        count: g._count,
      }));

      const typeGroups = await this.prisma.contact.groupBy({
        by: ['contactType'],
        where: { userId },
        _count: true,
      });
      byType = typeGroups.map((g) => ({
        contactType: g.contactType,
        count: g._count,
      }));
    }

    const [topRated, recentContacts] = await Promise.all([
      this.prisma.contact.findMany({
        where: { userId, stars: { gt: 0 } },
        orderBy: [{ stars: 'desc' }, { reviews: 'desc' }],
        take: recentLimit,
        select: {
          id: true,
          name: true,
          category: true,
          stars: true,
          reviews: true,
          email: true,
          phone: true,
        },
      }),
      this.prisma.contact.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: recentLimit,
        select: {
          id: true,
          name: true,
          category: true,
          contactType: true,
          email: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      total,
      byCategory,
      byType,
      topRated: topRated.map((c) => ({
        ...c,
        email: c.email ?? undefined,
        phone: c.phone ?? undefined,
      })),
      recentContacts: recentContacts.map((c) => ({
        ...c,
        email: c.email ?? undefined,
      })),
    };
  }

  /**
   * Get attendee statistics
   */
  private async getAttendeeStats(
    userId: string,
    recentLimit: number,
  ): Promise<AttendeeStatsDto> {
    // Get user's events
    const userEvents = await this.prisma.eventUser.findMany({
      where: { userId },
      select: { eventId: true },
    });
    const eventIds = userEvents.map((e) => e.eventId);

    const total = await this.prisma.attendee.count();

    const eventAttendees = await this.prisma.eventAttendee.groupBy({
      by: ['eventId'],
      where: { eventId: { in: eventIds } },
      _count: true,
    });

    const events = await this.prisma.event.findMany({
      where: { id: { in: eventIds } },
      select: { id: true, name: true },
    });

    const byEvent = eventAttendees.map((ea) => ({
      eventId: ea.eventId,
      eventName:
        events.find((e) => e.id === ea.eventId)?.name || 'Unknown Event',
      attendeeCount: ea._count,
    }));

    const recentAttendees = await this.prisma.attendee.findMany({
      orderBy: { createdAt: 'desc' },
      take: recentLimit,
      select: {
        id: true,
        name: true,
        email: true,
        company: true,
        role: true,
        createdAt: true,
      },
    });

    return {
      total,
      byEvent,
      recentAttendees: recentAttendees.map((a) => ({
        ...a,
        company: a.company ?? undefined,
        role: a.role ?? undefined,
      })),
    };
  }

  /**
   * Get workflow statistics
   */
  private async getWorkflowStats(userId: string): Promise<WorkflowStatsDto> {
    const [total, active, inactive, workflowsWithTasks] = await Promise.all([
      this.prisma.workflow.count(),
      this.prisma.workflow.count({ where: { isActive: true } }),
      this.prisma.workflow.count({ where: { isActive: false } }),
      this.prisma.workflow.findMany({
        select: {
          id: true,
          name: true,
          category: true,
          _count: {
            select: { tasks: true },
          },
          tasks: {
            select: { workflowStatus: true },
          },
        },
      }),
    ]);

    const usage = workflowsWithTasks.map((w) => ({
      workflowId: w.id,
      workflowName: w.name,
      category: w.category,
      totalTasks: w._count.tasks,
      activeTasks: w.tasks.filter((t) => t.workflowStatus === 'in_progress')
        .length,
      completedTasks: w.tasks.filter((t) => t.workflowStatus === 'completed')
        .length,
    }));

    return { total, active, inactive, usage };
  }

  /**
   * Get notification statistics
   */
  private async getNotificationStats(
    userId: string,
    includeBreakdowns: boolean,
  ): Promise<NotificationStatsDto> {
    const [total, unread, read] = await Promise.all([
      this.prisma.emailNotification.count({ where: { userId } }),
      this.prisma.emailNotification.count({
        where: { userId, status: 'unread' },
      }),
      this.prisma.emailNotification.count({
        where: { userId, status: 'read' },
      }),
    ]);

    let byType: { type: string; count: number }[] = [];

    if (includeBreakdowns) {
      const typeGroups = await this.prisma.emailNotification.groupBy({
        by: ['type'],
        where: { userId },
        _count: true,
      });
      byType = typeGroups.map((g) => ({ type: g.type, count: g._count }));
    }

    return { total, unread, read, byType };
  }

  /**
   * Get activity statistics
   */
  private async getActivityStats(
    userId: string,
    recentLimit: number,
  ): Promise<ActivityStatsDto> {
    const startOfWeek = this.getStartOfWeek();

    // Get user's events
    const userEvents = await this.prisma.eventUser.findMany({
      where: { userId },
      select: { eventId: true },
    });
    const eventIds = userEvents.map((e) => e.eventId);

    // If user has no events, still get contact stats but skip event-related stats
    if (eventIds.length === 0) {
      this.logger.log(
        `User ${userId} has no events, returning limited activity stats`,
      );
      const contactsAddedThisWeek = await this.prisma.contact.count({
        where: {
          userId,
          createdAt: { gte: startOfWeek },
        },
      });

      const recentContacts = await this.prisma.contact.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: recentLimit,
        select: { id: true, name: true, createdAt: true },
      });

      const recentActivity: ActivityStatsDto['recentActivity'] =
        recentContacts.map((c) => ({
          type: 'contact' as const,
          action: 'added',
          entityId: c.id,
          entityName: c.name,
          timestamp: c.createdAt,
        }));

      return {
        eventsCreatedThisWeek: 0,
        tasksCreatedThisWeek: 0,
        emailsSentThisWeek: 0,
        contactsAddedThisWeek,
        recentActivity: recentActivity.slice(0, recentLimit),
      };
    }

    const [
      eventsCreatedThisWeek,
      tasksCreatedThisWeek,
      emailsSentThisWeek,
      contactsAddedThisWeek,
    ] = await Promise.all([
      this.prisma.event.count({
        where: {
          id: { in: eventIds },
          createdAt: { gte: startOfWeek },
        },
      }),
      this.prisma.task.count({
        where: {
          eventId: { in: eventIds },
          createdAt: { gte: startOfWeek },
        },
      }),
      this.prisma.email.count({
        where: {
          eventId: { in: eventIds },
          sentAt: { gte: startOfWeek },
        },
      }),
      this.prisma.contact.count({
        where: {
          userId,
          createdAt: { gte: startOfWeek },
        },
      }),
    ]);

    // Build recent activity timeline
    const recentActivity: ActivityStatsDto['recentActivity'] = [];

    // Get recent events
    const recentEvents = await this.prisma.event.findMany({
      where: { id: { in: eventIds } },
      orderBy: { createdAt: 'desc' },
      take: Math.ceil(recentLimit / 4),
      select: { id: true, name: true, createdAt: true },
    });
    recentEvents.forEach((e) =>
      recentActivity.push({
        type: 'event',
        action: 'created',
        entityId: e.id,
        entityName: e.name,
        timestamp: e.createdAt,
      }),
    );

    // Get recent tasks
    const recentTasks = await this.prisma.task.findMany({
      where: { eventId: { in: eventIds } },
      orderBy: { createdAt: 'desc' },
      take: Math.ceil(recentLimit / 4),
      select: { id: true, name: true, createdAt: true },
    });
    recentTasks.forEach((t) =>
      recentActivity.push({
        type: 'task',
        action: 'created',
        entityId: t.id,
        entityName: t.name,
        timestamp: t.createdAt,
      }),
    );

    // Get recent emails
    const recentEmails = await this.prisma.email.findMany({
      where: { eventId: { in: eventIds }, sentAt: { not: null } },
      orderBy: { sentAt: 'desc' },
      take: Math.ceil(recentLimit / 4),
      select: { id: true, subject: true, sentAt: true },
    });
    recentEmails.forEach((e) =>
      recentActivity.push({
        type: 'email',
        action: 'sent',
        entityId: e.id,
        entityName: e.subject,
        timestamp: e.sentAt!,
      }),
    );

    // Get recent contacts
    const recentContacts = await this.prisma.contact.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: Math.ceil(recentLimit / 4),
      select: { id: true, name: true, createdAt: true },
    });
    recentContacts.forEach((c) =>
      recentActivity.push({
        type: 'contact',
        action: 'added',
        entityId: c.id,
        entityName: c.name,
        timestamp: c.createdAt,
      }),
    );

    // Sort by timestamp and limit
    recentActivity.sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime(),
    );
    const limitedActivity = recentActivity.slice(0, recentLimit);

    return {
      eventsCreatedThisWeek,
      tasksCreatedThisWeek,
      emailsSentThisWeek,
      contactsAddedThisWeek,
      recentActivity: limitedActivity,
    };
  }

  /**
   * Get Gmail integration statistics
   */
  private async getGmailIntegrationStats(
    userId: string,
  ): Promise<GmailIntegrationStatsDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        gmailConnected: true,
        gmailEmail: true,
        gmailTokenExpiry: true,
        gmailWatchExpiration: true,
      },
    });

    if (!user || !user.gmailConnected) {
      return {
        isConnected: false,
        needsWatchRenewal: false,
        emailsSynced: 0,
        threadsTracked: 0,
      };
    }

    // Check if watch needs renewal (within 24 hours)
    const now = new Date();
    const needsWatchRenewal =
      user.gmailWatchExpiration !== null &&
      user.gmailWatchExpiration.getTime() - now.getTime() < 24 * 60 * 60 * 1000;

    // Get user's events
    const userEvents = await this.prisma.eventUser.findMany({
      where: { userId },
      select: { eventId: true },
    });
    const eventIds = userEvents.map((e) => e.eventId);

    // Count emails with Gmail IDs
    const [emailsSynced, threadsTracked] = await Promise.all([
      this.prisma.email.count({
        where: {
          eventId: { in: eventIds },
          gmailMessageId: { not: null },
        },
      }),
      this.prisma.email
        .findMany({
          where: {
            eventId: { in: eventIds },
            gmailThreadId: { not: null },
          },
          distinct: ['gmailThreadId'],
        })
        .then((emails) => emails.length),
    ]);

    return {
      isConnected: true,
      gmailEmail: user.gmailEmail ?? undefined,
      tokenExpiry: user.gmailTokenExpiry ?? undefined,
      watchExpiration: user.gmailWatchExpiration ?? undefined,
      needsWatchRenewal,
      emailsSynced,
      threadsTracked,
    };
  }

  /**
   * Helper: Get date range based on time range enum
   */
  private getDateRange(timeRange: TimeRange): { start?: Date; end?: Date } {
    const now = new Date();
    let start: Date | undefined;
    let end: Date | undefined = now;

    switch (timeRange) {
      case TimeRange.TODAY:
        start = this.getStartOfDay();
        break;
      case TimeRange.THIS_WEEK:
        start = this.getStartOfWeek();
        break;
      case TimeRange.THIS_MONTH:
        start = this.getStartOfMonth();
        break;
      case TimeRange.THIS_YEAR:
        start = this.getStartOfYear();
        break;
      case TimeRange.ALL_TIME:
      default:
        start = undefined;
        end = undefined;
    }

    return { start, end };
  }

  private getStartOfDay(): Date {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  }

  private getStartOfWeek(): Date {
    const date = new Date();
    const day = date.getDay();
    const diff = date.getDate() - day;
    date.setDate(diff);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  private getEndOfWeek(): Date {
    const date = this.getStartOfWeek();
    date.setDate(date.getDate() + 7);
    return date;
  }

  private getStartOfMonth(): Date {
    const date = new Date();
    date.setDate(1);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  private getStartOfYear(): Date {
    const date = new Date();
    date.setMonth(0, 1);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  private getEmptyActivityStats(): ActivityStatsDto {
    return {
      eventsCreatedThisWeek: 0,
      tasksCreatedThisWeek: 0,
      emailsSentThisWeek: 0,
      contactsAddedThisWeek: 0,
      recentActivity: [],
    };
  }
}
