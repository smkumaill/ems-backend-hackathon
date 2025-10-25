# Dashboard API Documentation

## Overview
The Dashboard module provides comprehensive statistics and insights about the EMS (Event Management System) platform. It aggregates data from events, tasks, emails, contacts, attendees, workflows, and notifications to give users a complete overview of their system usage.

## Endpoint

### GET `/dashboard/stats`

Retrieves comprehensive dashboard statistics for the authenticated user.

**Authentication Required:** Yes (JWT Bearer Token)

## Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `timeRange` | enum | `all_time` | Time range for statistics. Options: `today`, `this_week`, `this_month`, `this_year`, `all_time` |
| `recentLimit` | number | `5` | Limit for recent items in lists (minimum: 1) |
| `includeBreakdowns` | boolean | `true` | Include detailed breakdowns by category, status, etc. |
| `includeActivity` | boolean | `true` | Include activity timeline |

## Response Structure

The response contains the following sections:

### 1. Event Statistics (`events`)
```typescript
{
  total: number;              // Total number of events
  upcoming: number;           // Number of upcoming events
  past: number;              // Number of past events
  thisMonth: number;         // Number of events this month
  thisWeek: number;          // Number of events this week
  recentEvents: [            // List of recent events
    {
      id: string;
      name: string;
      eventDate: Date;
      city?: string;
      venue?: string;
      attendeeCount?: number;
    }
  ];
}
```

### 2. Task Statistics (`tasks`)
```typescript
{
  total: number;             // Total number of tasks
  inProgress: number;        // Tasks currently in progress
  completed: number;         // Completed tasks
  notStarted: number;        // Tasks not yet started
  cancelled: number;         // Cancelled tasks
  overdue: number;           // Overdue tasks
  dueThisWeek: number;       // Tasks due this week
  byWorkflow: [              // Task breakdown by workflow (if includeBreakdowns=true)
    {
      workflowName: string;
      count: number;
    }
  ];
  recentTasks: [             // List of recent tasks
    {
      id: string;
      name: string;
      type?: string;
      workflowStatus: string;
      eventName: string;
      decisionDate?: Date;
    }
  ];
}
```

### 3. Email Statistics (`emails`)
```typescript
{
  total: number;             // Total number of emails
  drafts: number;            // Number of draft emails
  sent: number;              // Number of sent emails
  replied: number;           // Number of replied emails
  failed: number;            // Number of failed emails
  sentToday: number;         // Emails sent today
  sentThisWeek: number;      // Emails sent this week
  sentThisMonth: number;     // Emails sent this month
  replyRate: number;         // Reply rate percentage
  avgResponseTime?: number;  // Average response time in hours
  byStage: [                 // Email breakdown by stage (if includeBreakdowns=true)
    {
      stage: string;
      count: number;
    }
  ];
  byStatus: [                // Email breakdown by status (if includeBreakdowns=true)
    {
      status: string;
      count: number;
    }
  ];
  recentEmails: [            // List of recent emails
    {
      id: string;
      subject: string;
      recipientEmail: string;
      recipientName?: string;
      status: string;
      sentAt?: Date;
      repliedAt?: Date;
    }
  ];
}
```

### 4. Contact Statistics (`contacts`)
```typescript
{
  total: number;             // Total number of contacts
  byCategory: [              // Contact breakdown by category (if includeBreakdowns=true)
    {
      category: string;
      count: number;
    }
  ];
  byType: [                  // Contact breakdown by type (if includeBreakdowns=true)
    {
      contactType: string;
      count: number;
    }
  ];
  topRated: [                // Top rated contacts
    {
      id: string;
      name: string;
      category: string;
      stars: number;
      reviews: number;
      email?: string;
      phone?: string;
    }
  ];
  recentContacts: [          // Recently added contacts
    {
      id: string;
      name: string;
      category: string;
      contactType: string;
      email?: string;
      createdAt: Date;
    }
  ];
}
```

### 5. Attendee Statistics (`attendees`)
```typescript
{
  total: number;             // Total number of attendees
  byEvent: [                 // Attendee breakdown by event
    {
      eventId: string;
      eventName: string;
      attendeeCount: number;
    }
  ];
  recentAttendees: [         // Recently added attendees
    {
      id: string;
      name: string;
      email: string;
      company?: string;
      role?: string;
      createdAt: Date;
    }
  ];
}
```

### 6. Workflow Statistics (`workflows`)
```typescript
{
  total: number;             // Total number of workflows
  active: number;            // Number of active workflows
  inactive: number;          // Number of inactive workflows
  usage: [                   // Workflow usage statistics
    {
      workflowId: string;
      workflowName: string;
      category: string;
      totalTasks: number;
      activeTasks: number;
      completedTasks: number;
    }
  ];
}
```

### 7. Notification Statistics (`notifications`)
```typescript
{
  total: number;             // Total number of notifications
  unread: number;            // Number of unread notifications
  read: number;              // Number of read notifications
  byType: [                  // Notification breakdown by type (if includeBreakdowns=true)
    {
      type: string;
      count: number;
    }
  ];
}
```

### 8. Activity Statistics (`activity`)
```typescript
{
  eventsCreatedThisWeek: number;   // Events created this week
  tasksCreatedThisWeek: number;    // Tasks created this week
  emailsSentThisWeek: number;      // Emails sent this week
  contactsAddedThisWeek: number;   // Contacts added this week
  recentActivity: [                // Recent activity timeline (if includeActivity=true)
    {
      type: 'event' | 'task' | 'email' | 'contact' | 'attendee';
      action: string;
      entityId: string;
      entityName: string;
      timestamp: Date;
      metadata?: any;
    }
  ];
}
```

### 9. Gmail Integration Statistics (`gmailIntegration`)
```typescript
{
  isConnected: boolean;              // Whether Gmail is connected
  gmailEmail?: string;               // Gmail email address
  tokenExpiry?: Date;                // Token expiry date
  watchExpiration?: Date;            // Watch expiration date
  needsWatchRenewal: boolean;        // Whether watch needs renewal
  emailsSynced: number;              // Number of emails synced via Gmail
  threadsTracked: number;            // Number of threads tracked
}
```

### 10. Metadata
```typescript
{
  generatedAt: Date;         // Timestamp of when stats were generated
}
```

## Example Request

### Basic Request
```bash
curl -X GET "http://localhost:3000/dashboard/stats" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Request with Custom Parameters
```bash
curl -X GET "http://localhost:3000/dashboard/stats?timeRange=this_month&recentLimit=10&includeBreakdowns=true&includeActivity=true" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Using Fetch API
```javascript
const response = await fetch('http://localhost:3000/dashboard/stats?timeRange=this_week&recentLimit=5', {
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});

const dashboardStats = await response.json();
console.log('Dashboard Stats:', dashboardStats);
```

### Using Axios
```javascript
import axios from 'axios';

const dashboardStats = await axios.get('/dashboard/stats', {
  params: {
    timeRange: 'this_month',
    recentLimit: 10,
    includeBreakdowns: true,
    includeActivity: true
  },
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

console.log('Dashboard Stats:', dashboardStats.data);
```

## Example Response

```json
{
  "events": {
    "total": 25,
    "upcoming": 12,
    "past": 13,
    "thisMonth": 5,
    "thisWeek": 2,
    "recentEvents": [
      {
        "id": "event-1",
        "name": "Annual Conference 2024",
        "eventDate": "2024-12-15T00:00:00.000Z",
        "city": "New York",
        "venue": "Convention Center",
        "attendeeCount": 500
      }
    ]
  },
  "tasks": {
    "total": 48,
    "inProgress": 15,
    "completed": 25,
    "notStarted": 5,
    "cancelled": 3,
    "overdue": 2,
    "dueThisWeek": 8,
    "byWorkflow": [
      {
        "workflowName": "Venue Scouting",
        "count": 12
      },
      {
        "workflowName": "Catering",
        "count": 10
      }
    ],
    "recentTasks": [
      {
        "id": "task-1",
        "name": "Book venue for conference",
        "type": "venue",
        "workflowStatus": "in_progress",
        "eventName": "Annual Conference 2024",
        "decisionDate": "2024-11-30T00:00:00.000Z"
      }
    ]
  },
  "emails": {
    "total": 156,
    "drafts": 8,
    "sent": 130,
    "replied": 45,
    "failed": 3,
    "sentToday": 5,
    "sentThisWeek": 23,
    "sentThisMonth": 67,
    "replyRate": 35,
    "avgResponseTime": 18,
    "byStage": [
      {
        "stage": "initial-inquiry",
        "count": 45
      },
      {
        "stage": "follow-up",
        "count": 60
      }
    ],
    "byStatus": [
      {
        "status": "sent",
        "count": 130
      },
      {
        "status": "draft",
        "count": 8
      }
    ],
    "recentEmails": [
      {
        "id": "email-1",
        "subject": "Venue Inquiry for Annual Conference",
        "recipientEmail": "venue@example.com",
        "recipientName": "John Doe",
        "status": "sent",
        "sentAt": "2024-10-23T10:30:00.000Z"
      }
    ]
  },
  "contacts": {
    "total": 89,
    "byCategory": [
      {
        "category": "venue",
        "count": 25
      },
      {
        "category": "catering",
        "count": 30
      }
    ],
    "byType": [
      {
        "contactType": "vendor",
        "count": 65
      },
      {
        "contactType": "supplier",
        "count": 24
      }
    ],
    "topRated": [
      {
        "id": "contact-1",
        "name": "Premium Venues Inc",
        "category": "venue",
        "stars": 4.8,
        "reviews": 45,
        "email": "contact@premiumvenues.com",
        "phone": "+1-234-567-8900"
      }
    ],
    "recentContacts": [
      {
        "id": "contact-2",
        "name": "Elite Catering Services",
        "category": "catering",
        "contactType": "vendor",
        "email": "info@elitecatering.com",
        "createdAt": "2024-10-20T14:22:00.000Z"
      }
    ]
  },
  "attendees": {
    "total": 487,
    "byEvent": [
      {
        "eventId": "event-1",
        "eventName": "Annual Conference 2024",
        "attendeeCount": 500
      }
    ],
    "recentAttendees": [
      {
        "id": "attendee-1",
        "name": "Jane Smith",
        "email": "jane.smith@example.com",
        "company": "Tech Corp",
        "role": "CTO",
        "createdAt": "2024-10-22T09:15:00.000Z"
      }
    ]
  },
  "workflows": {
    "total": 8,
    "active": 6,
    "inactive": 2,
    "usage": [
      {
        "workflowId": "workflow-1",
        "workflowName": "Venue Scouting",
        "category": "venue-scouting",
        "totalTasks": 12,
        "activeTasks": 4,
        "completedTasks": 7
      }
    ]
  },
  "notifications": {
    "total": 45,
    "unread": 12,
    "read": 33,
    "byType": [
      {
        "type": "email.reply.received",
        "count": 25
      },
      {
        "type": "email.draft.generated",
        "count": 20
      }
    ]
  },
  "activity": {
    "eventsCreatedThisWeek": 2,
    "tasksCreatedThisWeek": 8,
    "emailsSentThisWeek": 23,
    "contactsAddedThisWeek": 5,
    "recentActivity": [
      {
        "type": "email",
        "action": "sent",
        "entityId": "email-1",
        "entityName": "Venue Inquiry for Annual Conference",
        "timestamp": "2024-10-23T10:30:00.000Z"
      },
      {
        "type": "task",
        "action": "created",
        "entityId": "task-1",
        "entityName": "Book venue for conference",
        "timestamp": "2024-10-23T08:15:00.000Z"
      }
    ]
  },
  "gmailIntegration": {
    "isConnected": true,
    "gmailEmail": "user@example.com",
    "tokenExpiry": "2024-11-23T10:30:00.000Z",
    "watchExpiration": "2024-10-30T10:30:00.000Z",
    "needsWatchRenewal": false,
    "emailsSynced": 130,
    "threadsTracked": 45
  },
  "generatedAt": "2024-10-24T12:00:00.000Z"
}
```

## Use Cases

### 1. Dashboard Overview Page
Display key metrics and recent activity for quick insights into system usage.

### 2. Analytics & Reporting
Generate reports on email performance, task completion rates, and workflow efficiency.

### 3. Performance Monitoring
Track reply rates, response times, and overall system engagement.

### 4. Activity Timeline
Show users what has happened recently across all modules.

### 5. Gmail Integration Health
Monitor Gmail connection status and sync health.

## Performance Considerations

- All statistics are calculated in real-time
- Queries use database indexes for optimal performance
- Parallel queries are used to fetch different stat categories simultaneously
- Consider caching for high-traffic scenarios
- The `includeBreakdowns` and `includeActivity` parameters can be set to `false` to reduce response size and query time

## Error Handling

| Status Code | Description |
|-------------|-------------|
| 200 | Success |
| 401 | Unauthorized - Invalid or missing JWT token |
| 500 | Internal Server Error |

## Security

- Endpoint requires JWT authentication
- Users can only access their own statistics
- Event-level access control ensures users only see data for events they have access to
- No sensitive data (passwords, tokens) is exposed in the response

## Notes

- All timestamps are in ISO 8601 format
- Statistics are filtered based on user's event memberships
- Time ranges are calculated based on server timezone
- The `recentLimit` parameter applies to all "recent" lists in the response
- Setting `includeBreakdowns=false` will return empty arrays for breakdown fields
- Setting `includeActivity=false` will return zero values for activity stats
