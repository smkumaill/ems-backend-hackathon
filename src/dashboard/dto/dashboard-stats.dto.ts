import { ApiProperty } from '@nestjs/swagger';

export class EventStatsDto {
  @ApiProperty({ description: 'Total number of events' })
  total: number;

  @ApiProperty({ description: 'Number of upcoming events' })
  upcoming: number;

  @ApiProperty({ description: 'Number of past events' })
  past: number;

  @ApiProperty({ description: 'Number of events this month' })
  thisMonth: number;

  @ApiProperty({ description: 'Number of events this week' })
  thisWeek: number;

  @ApiProperty({ description: 'Recent events with basic info', type: 'array' })
  recentEvents: {
    id: string;
    name: string;
    eventDate: Date;
    city?: string;
    venue?: string;
    attendeeCount?: number;
  }[];
}

export class TaskStatsDto {
  @ApiProperty({ description: 'Total number of tasks' })
  total: number;

  @ApiProperty({ description: 'Number of tasks in progress' })
  inProgress: number;

  @ApiProperty({ description: 'Number of completed tasks' })
  completed: number;

  @ApiProperty({ description: 'Number of not started tasks' })
  notStarted: number;

  @ApiProperty({ description: 'Number of cancelled tasks' })
  cancelled: number;

  @ApiProperty({ description: 'Number of overdue tasks' })
  overdue: number;

  @ApiProperty({ description: 'Number of tasks due this week' })
  dueThisWeek: number;

  @ApiProperty({ description: 'Task breakdown by workflow', type: 'array' })
  byWorkflow: {
    workflowName: string;
    count: number;
  }[];

  @ApiProperty({ description: 'Recent tasks with basic info', type: 'array' })
  recentTasks: {
    id: string;
    name: string;
    type?: string;
    workflowStatus: string;
    eventName: string;
    decisionDate?: Date;
  }[];
}

export class EmailStatsDto {
  @ApiProperty({ description: 'Total number of emails' })
  total: number;

  @ApiProperty({ description: 'Number of draft emails' })
  drafts: number;

  @ApiProperty({ description: 'Number of sent emails' })
  sent: number;

  @ApiProperty({ description: 'Number of replied emails' })
  replied: number;

  @ApiProperty({ description: 'Number of failed emails' })
  failed: number;

  @ApiProperty({ description: 'Number of emails sent today' })
  sentToday: number;

  @ApiProperty({ description: 'Number of emails sent this week' })
  sentThisWeek: number;

  @ApiProperty({ description: 'Number of emails sent this month' })
  sentThisMonth: number;

  @ApiProperty({ description: 'Reply rate percentage' })
  replyRate: number;

  @ApiProperty({ description: 'Average response time in hours' })
  avgResponseTime?: number;

  @ApiProperty({ description: 'Email breakdown by stage', type: 'array' })
  byStage: {
    stage: string;
    count: number;
  }[];

  @ApiProperty({ description: 'Email breakdown by status', type: 'array' })
  byStatus: {
    status: string;
    count: number;
  }[];

  @ApiProperty({ description: 'Recent emails with basic info', type: 'array' })
  recentEmails: {
    id: string;
    subject: string;
    recipientEmail: string;
    recipientName?: string;
    status: string;
    sentAt?: Date;
    repliedAt?: Date;
  }[];
}

export class ContactStatsDto {
  @ApiProperty({ description: 'Total number of contacts' })
  total: number;

  @ApiProperty({ description: 'Number of contacts by category', type: 'array' })
  byCategory: {
    category: string;
    count: number;
  }[];

  @ApiProperty({ description: 'Number of contacts by type', type: 'array' })
  byType: {
    contactType: string;
    count: number;
  }[];

  @ApiProperty({ description: 'Top rated contacts', type: 'array' })
  topRated: {
    id: string;
    name: string;
    category: string;
    stars: number;
    reviews: number;
    email?: string;
    phone?: string;
  }[];

  @ApiProperty({ description: 'Recently added contacts', type: 'array' })
  recentContacts: {
    id: string;
    name: string;
    category: string;
    contactType: string;
    email?: string;
    createdAt: Date;
  }[];
}

export class AttendeeStatsDto {
  @ApiProperty({ description: 'Total number of attendees' })
  total: number;

  @ApiProperty({ description: 'Number of attendees by event', type: 'array' })
  byEvent: {
    eventId: string;
    eventName: string;
    attendeeCount: number;
  }[];

  @ApiProperty({ description: 'Recently added attendees', type: 'array' })
  recentAttendees: {
    id: string;
    name: string;
    email: string;
    company?: string;
    role?: string;
    createdAt: Date;
  }[];
}

export class WorkflowStatsDto {
  @ApiProperty({ description: 'Total number of workflows' })
  total: number;

  @ApiProperty({ description: 'Number of active workflows' })
  active: number;

  @ApiProperty({ description: 'Number of inactive workflows' })
  inactive: number;

  @ApiProperty({ description: 'Workflow usage statistics', type: 'array' })
  usage: {
    workflowId: string;
    workflowName: string;
    category: string;
    totalTasks: number;
    activeTasks: number;
    completedTasks: number;
  }[];
}

export class NotificationStatsDto {
  @ApiProperty({ description: 'Total number of notifications' })
  total: number;

  @ApiProperty({ description: 'Number of unread notifications' })
  unread: number;

  @ApiProperty({ description: 'Number of read notifications' })
  read: number;

  @ApiProperty({ description: 'Notifications by type', type: 'array' })
  byType: {
    type: string;
    count: number;
  }[];
}

export class ActivityStatsDto {
  @ApiProperty({ description: 'Number of events created this week' })
  eventsCreatedThisWeek: number;

  @ApiProperty({ description: 'Number of tasks created this week' })
  tasksCreatedThisWeek: number;

  @ApiProperty({ description: 'Number of emails sent this week' })
  emailsSentThisWeek: number;

  @ApiProperty({ description: 'Number of contacts added this week' })
  contactsAddedThisWeek: number;

  @ApiProperty({ description: 'Recent activity timeline', type: 'array' })
  recentActivity: {
    type: 'event' | 'task' | 'email' | 'contact' | 'attendee';
    action: string;
    entityId: string;
    entityName: string;
    timestamp: Date;
    metadata?: any;
  }[];
}

export class GmailIntegrationStatsDto {
  @ApiProperty({ description: 'Whether Gmail is connected' })
  isConnected: boolean;

  @ApiProperty({ description: 'Gmail email address' })
  gmailEmail?: string;

  @ApiProperty({ description: 'Token expiry date' })
  tokenExpiry?: Date;

  @ApiProperty({ description: 'Watch expiration date' })
  watchExpiration?: Date;

  @ApiProperty({ description: 'Whether watch needs renewal' })
  needsWatchRenewal: boolean;

  @ApiProperty({ description: 'Number of emails synced via Gmail' })
  emailsSynced: number;

  @ApiProperty({ description: 'Number of threads tracked' })
  threadsTracked: number;
}

export class DashboardStatsDto {
  @ApiProperty({ description: 'Event statistics', type: EventStatsDto })
  events: EventStatsDto;

  @ApiProperty({ description: 'Task statistics', type: TaskStatsDto })
  tasks: TaskStatsDto;

  @ApiProperty({ description: 'Email statistics', type: EmailStatsDto })
  emails: EmailStatsDto;

  @ApiProperty({ description: 'Contact statistics', type: ContactStatsDto })
  contacts: ContactStatsDto;

  @ApiProperty({ description: 'Attendee statistics', type: AttendeeStatsDto })
  attendees: AttendeeStatsDto;

  @ApiProperty({ description: 'Workflow statistics', type: WorkflowStatsDto })
  workflows: WorkflowStatsDto;

  @ApiProperty({
    description: 'Notification statistics',
    type: NotificationStatsDto,
  })
  notifications: NotificationStatsDto;

  @ApiProperty({ description: 'Activity statistics', type: ActivityStatsDto })
  activity: ActivityStatsDto;

  @ApiProperty({
    description: 'Gmail integration statistics',
    type: GmailIntegrationStatsDto,
  })
  gmailIntegration: GmailIntegrationStatsDto;

  @ApiProperty({ description: 'Timestamp of when stats were generated' })
  generatedAt: Date;
}
