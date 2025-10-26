# Dashboard API - Quick Reference

## Endpoint
```
GET /dashboard/stats
```

## Authentication
```
Authorization: Bearer <JWT_TOKEN>
```

## Query Parameters (All Optional)

| Parameter | Type | Default | Options |
|-----------|------|---------|---------|
| `timeRange` | string | `all_time` | `today`, `this_week`, `this_month`, `this_year`, `all_time` |
| `recentLimit` | number | `5` | Any positive integer |
| `includeBreakdowns` | boolean | `true` | `true`, `false` |
| `includeActivity` | boolean | `true` | `true`, `false` |

## Quick Examples

### Get all stats (default)
```bash
GET /dashboard/stats
```

### Get stats for this month only
```bash
GET /dashboard/stats?timeRange=this_month
```

### Get stats with more recent items
```bash
GET /dashboard/stats?recentLimit=10
```

### Get minimal stats (no breakdowns/activity)
```bash
GET /dashboard/stats?includeBreakdowns=false&includeActivity=false
```

## Response Overview

The response includes 9 main sections:

1. **events** - Event statistics (total, upcoming, past, recent)
2. **tasks** - Task statistics (total, by status, by workflow, recent)
3. **emails** - Email statistics (total, by status, by stage, reply rates, recent)
4. **contacts** - Contact statistics (total, by category/type, top rated, recent)
5. **attendees** - Attendee statistics (total, by event, recent)
6. **workflows** - Workflow statistics (total, active/inactive, usage)
7. **notifications** - Notification statistics (total, unread/read, by type)
8. **activity** - Activity statistics (weekly counts, recent timeline)
9. **gmailIntegration** - Gmail integration health and sync status

## Key Metrics At A Glance

### Events
- Total, upcoming, past, this month, this week

### Tasks
- Total, in progress, completed, not started, cancelled, overdue, due this week

### Emails
- Total, drafts, sent, replied, failed
- Sent today/week/month
- Reply rate %, average response time

### Contacts
- Total, by category, by type, top rated

### Workflows
- Total, active, inactive, usage per workflow

### Notifications
- Total, unread, read, by type

### Activity
- Events/tasks/emails/contacts created this week
- Recent activity timeline

### Gmail
- Connection status, email/thread counts, watch status

## Integration Example (React)

```typescript
import { useEffect, useState } from 'react';

interface DashboardStats {
  events: any;
  tasks: any;
  emails: any;
  // ... other fields
}

function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const response = await fetch('/dashboard/stats?timeRange=this_month', {
          headers: {
            'Authorization': `Bearer ${getToken()}`
          }
        });
        const data = await response.json();
        setStats(data);
      } catch (error) {
        console.error('Failed to fetch dashboard stats:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, []);

  if (loading) return <div>Loading...</div>;
  if (!stats) return <div>Error loading stats</div>;

  return (
    <div>
      <h1>Dashboard</h1>
      
      {/* Event Stats */}
      <div className="stat-card">
        <h2>Events</h2>
        <p>Total: {stats.events.total}</p>
        <p>Upcoming: {stats.events.upcoming}</p>
        <p>This Month: {stats.events.thisMonth}</p>
      </div>

      {/* Task Stats */}
      <div className="stat-card">
        <h2>Tasks</h2>
        <p>Total: {stats.tasks.total}</p>
        <p>In Progress: {stats.tasks.inProgress}</p>
        <p>Completed: {stats.tasks.completed}</p>
        <p>Overdue: {stats.tasks.overdue}</p>
      </div>

      {/* Email Stats */}
      <div className="stat-card">
        <h2>Emails</h2>
        <p>Total: {stats.emails.total}</p>
        <p>Sent This Week: {stats.emails.sentThisWeek}</p>
        <p>Reply Rate: {stats.emails.replyRate}%</p>
        <p>Avg Response Time: {stats.emails.avgResponseTime}h</p>
      </div>

      {/* Activity Timeline */}
      <div className="activity-timeline">
        <h2>Recent Activity</h2>
        {stats.activity.recentActivity.map((item, index) => (
          <div key={index} className="activity-item">
            <span>{item.type}</span>
            <span>{item.action}</span>
            <span>{item.entityName}</span>
            <span>{new Date(item.timestamp).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

## Performance Tips

1. **Use timeRange filters** to reduce data processing:
   ```
   ?timeRange=this_month
   ```

2. **Limit recent items** if you don't need many:
   ```
   ?recentLimit=3
   ```

3. **Disable breakdowns** if not needed:
   ```
   ?includeBreakdowns=false
   ```

4. **Disable activity** for faster responses:
   ```
   ?includeActivity=false
   ```

5. **Cache results** on frontend (e.g., 5-minute cache)

6. **Combine optimizations** for minimal payload:
   ```
   ?timeRange=this_week&recentLimit=3&includeBreakdowns=false&includeActivity=false
   ```

## Common Use Cases

### Homepage Dashboard
```
GET /dashboard/stats?recentLimit=5&includeActivity=true
```

### Analytics Page
```
GET /dashboard/stats?timeRange=this_month&includeBreakdowns=true
```

### Quick Overview Widget
```
GET /dashboard/stats?recentLimit=3&includeBreakdowns=false&includeActivity=false
```

### Weekly Report
```
GET /dashboard/stats?timeRange=this_week&includeActivity=true
```

### Monthly Report
```
GET /dashboard/stats?timeRange=this_month&recentLimit=10
```
