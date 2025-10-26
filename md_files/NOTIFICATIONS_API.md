# Email Notifications API Documentation

## Overview
The Email Notifications API allows users to view and manage email-related notifications (email replies, draft generations, etc.). Notifications persist across page refreshes and can be marked as read individually or in bulk.

## Base URL
```
/notifications/email
```

## Authentication
All endpoints require JWT Bearer token authentication.

```
Authorization: Bearer <JWT_TOKEN>
```

---

## Endpoints

### 1. **List Email Notifications**

Get all email notifications for the authenticated user.

**Endpoint:** `GET /notifications/email`

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `status` | string | No | Filter by status: `unread` or `read`. If omitted, returns all notifications. |

**Example Requests:**

```bash
# Get all notifications
GET /notifications/email

# Get only unread notifications
GET /notifications/email?status=unread

# Get only read notifications
GET /notifications/email?status=read
```

**Response (200 OK):**
```json
[
  {
    "id": "notification-uuid-1",
    "status": "unread",
    "createdAt": "2025-10-26T10:30:00.000Z",
    "readAt": null,
    "payload": {
      "type": "email.reply.received",
      "emailId": "email-uuid-1",
      "subject": "Re: Venue Inquiry",
      "senderEmail": "vendor@example.com",
      "senderName": "Venue Manager",
      "receivedAt": "2025-10-26T10:30:00.000Z",
      "snippet": "Thank you for your inquiry. We have availability...",
      "taskId": "task-uuid-1",
      "contactId": "contact-uuid-1",
      "eventId": "event-uuid-1"
    }
  },
  {
    "id": "notification-uuid-2",
    "status": "read",
    "createdAt": "2025-10-25T14:20:00.000Z",
    "readAt": "2025-10-25T15:00:00.000Z",
    "payload": {
      "type": "email.draft.generated",
      "emailId": "email-uuid-2",
      "subject": "Initial Inquiry - Catering Services",
      "recipientEmail": "catering@example.com",
      "recipientName": "Catering Manager",
      "generatedAt": "2025-10-25T14:20:00.000Z",
      "taskId": "task-uuid-2",
      "contactId": "contact-uuid-2",
      "eventId": "event-uuid-1"
    }
  }
]
```

---

### 2. **Mark Notification as Read**

Mark a specific notification as read.

**Endpoint:** `PATCH /notifications/email/:id/read`

**URL Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | The notification ID to mark as read |

**Example Request:**

```bash
PATCH /notifications/email/notification-uuid-1/read
```

**Response (200 OK):**
```json
{
  "id": "notification-uuid-1",
  "status": "read",
  "createdAt": "2025-10-26T10:30:00.000Z",
  "readAt": "2025-10-26T11:00:00.000Z",
  "payload": {
    "type": "email.reply.received",
    "emailId": "email-uuid-1",
    "subject": "Re: Venue Inquiry",
    "senderEmail": "vendor@example.com",
    "senderName": "Venue Manager",
    "receivedAt": "2025-10-26T10:30:00.000Z",
    "snippet": "Thank you for your inquiry. We have availability...",
    "taskId": "task-uuid-1",
    "contactId": "contact-uuid-1",
    "eventId": "event-uuid-1"
  }
}
```

**Error Response (404 Not Found):**
```json
{
  "statusCode": 404,
  "message": "Notification not found",
  "error": "Not Found"
}
```

**Notes:**
- If the notification is already marked as read, the endpoint returns the notification without modification
- Only the notification owner can mark it as read
- The `readAt` timestamp is set to the current time when marked as read

---

### 3. **Mark All Notifications as Read**

Mark all unread notifications for the authenticated user as read.

**Endpoint:** `PATCH /notifications/email/read-all`

**Example Request:**

```bash
PATCH /notifications/email/read-all
```

**Response (200 OK):**
```json
{
  "updated": 5
}
```

**Response Fields:**
| Field | Type | Description |
|-------|------|-------------|
| `updated` | number | The number of notifications that were marked as read |

**Notes:**
- Only affects notifications with `status: "unread"`
- Returns `0` if there are no unread notifications
- All updated notifications will have their `readAt` timestamp set to the current time

---

## Notification Types

The API supports the following notification types:

### 1. `email.reply.received`
Triggered when someone replies to an email you sent.

**Payload Fields:**
```typescript
{
  type: "email.reply.received";
  emailId: string;
  subject: string;
  senderEmail: string;
  senderName?: string;
  receivedAt: string;
  snippet?: string;
  taskId?: string;
  contactId?: string;
  eventId?: string;
}
```

### 2. `email.draft.generated`
Triggered when an AI-generated email draft is created.

**Payload Fields:**
```typescript
{
  type: "email.draft.generated";
  emailId: string;
  subject: string;
  recipientEmail: string;
  recipientName?: string;
  generatedAt: string;
  taskId?: string;
  contactId?: string;
  eventId?: string;
}
```

---

## Frontend Integration Examples

### React + TypeScript

```typescript
import { useState, useEffect } from 'react';
import axios from 'axios';

interface Notification {
  id: string;
  status: 'unread' | 'read';
  createdAt: string;
  readAt: string | null;
  payload: any;
}

function NotificationsList() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch notifications on mount
  useEffect(() => {
    fetchNotifications();
  }, []);

  async function fetchNotifications() {
    try {
      const response = await axios.get('/notifications/email?status=unread', {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      setNotifications(response.data);
      setUnreadCount(response.data.length);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  }

  async function markAsRead(notificationId: string) {
    try {
      await axios.patch(
        `/notifications/email/${notificationId}/read`,
        {},
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      
      // Update local state
      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId
            ? { ...n, status: 'read', readAt: new Date().toISOString() }
            : n
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  }

  async function markAllAsRead() {
    try {
      const response = await axios.patch(
        '/notifications/email/read-all',
        {},
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      
      console.log(`Marked ${response.data.updated} notifications as read`);
      
      // Refresh notifications
      await fetchNotifications();
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  }

  return (
    <div className="notifications-container">
      <div className="notifications-header">
        <h2>Notifications</h2>
        <span className="badge">{unreadCount} unread</span>
        {unreadCount > 0 && (
          <button onClick={markAllAsRead}>Mark all as read</button>
        )}
      </div>

      <div className="notifications-list">
        {notifications.map(notification => (
          <div
            key={notification.id}
            className={`notification ${notification.status}`}
            onClick={() => markAsRead(notification.id)}
          >
            <h3>{notification.payload.subject}</h3>
            <p>{notification.payload.snippet}</p>
            <span className="time">
              {new Date(notification.createdAt).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Vue 3 + Composition API

```typescript
import { ref, onMounted } from 'vue';
import axios from 'axios';

interface Notification {
  id: string;
  status: 'unread' | 'read';
  createdAt: string;
  readAt: string | null;
  payload: any;
}

export function useNotifications() {
  const notifications = ref<Notification[]>([]);
  const unreadCount = ref(0);

  async function fetchNotifications() {
    try {
      const { data } = await axios.get('/notifications/email?status=unread', {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      notifications.value = data;
      unreadCount.value = data.length;
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  }

  async function markAsRead(notificationId: string) {
    try {
      await axios.patch(
        `/notifications/email/${notificationId}/read`,
        {},
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      
      // Update local state
      const index = notifications.value.findIndex(n => n.id === notificationId);
      if (index !== -1) {
        notifications.value[index].status = 'read';
        notifications.value[index].readAt = new Date().toISOString();
        unreadCount.value = Math.max(0, unreadCount.value - 1);
      }
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  }

  async function markAllAsRead() {
    try {
      const { data } = await axios.patch(
        '/notifications/email/read-all',
        {},
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      
      console.log(`Marked ${data.updated} notifications as read`);
      await fetchNotifications();
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  }

  onMounted(() => {
    fetchNotifications();
  });

  return {
    notifications,
    unreadCount,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  };
}
```

---

## Use Cases

### 1. **Notification Badge**
Display unread count in a badge that updates when notifications are read.

```typescript
// Fetch only unread notifications
GET /notifications/email?status=unread

// Display count
<Badge count={notifications.length} />
```

### 2. **Mark as Read on Click**
When a user clicks a notification, mark it as read.

```typescript
async function handleNotificationClick(notification) {
  // Navigate to the related email/task
  router.push(`/emails/${notification.payload.emailId}`);
  
  // Mark as read
  if (notification.status === 'unread') {
    await markAsRead(notification.id);
  }
}
```

### 3. **Persist Across Page Refresh**
Notifications are stored in the database, so they persist across sessions.

```typescript
// On app mount or page refresh
useEffect(() => {
  fetchNotifications();
}, []);
```

### 4. **Mark All as Read**
Provide a "Clear all" or "Mark all as read" button.

```typescript
async function handleClearAll() {
  const { updated } = await markAllAsRead();
  toast.success(`Marked ${updated} notifications as read`);
}
```

---

## Best Practices

1. **Polling vs WebSockets:**
   - For real-time updates, use WebSocket connection (already implemented in `NotificationsGateway`)
   - For periodic updates, poll the endpoint every 30-60 seconds
   - Fetch on user interaction (page navigation, button click)

2. **Optimistic UI Updates:**
   - Update UI immediately when marking as read
   - Revert if API call fails

3. **Notification Bell:**
   - Show unread count in a badge
   - Highlight new notifications
   - Clear badge when all marked as read

4. **Performance:**
   - Only fetch unread notifications for the bell icon
   - Fetch all notifications when viewing notification center
   - Use pagination for large notification lists

5. **Error Handling:**
   - Handle 404 errors (notification not found or already deleted)
   - Show user-friendly error messages
   - Retry failed requests

---

## Notification Lifecycle

```
┌─────────────────────────────────────────────────────────┐
│  Email Reply Received / Draft Generated                 │
└───────────────────┬─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│  Notification Created (status: "unread")                │
│  - Stored in database                                   │
│  - Emitted via WebSocket                                │
└───────────────────┬─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│  User Views Notification                                │
│  - Fetched via GET /notifications/email?status=unread  │
│  - Displayed in UI                                      │
└───────────────────┬─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│  User Clicks Notification                               │
│  - Mark as read via PATCH /notifications/email/:id/read│
│  - status: "read", readAt: timestamp                    │
└───────────────────┬─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│  Notification Persists as Read                          │
│  - No longer appears in unread list                     │
│  - Available in history (all notifications view)        │
└─────────────────────────────────────────────────────────┘
```

---

## Testing with cURL

```bash
# Set your JWT token
TOKEN="your-jwt-token-here"

# Get all notifications
curl -X GET "http://localhost:3000/notifications/email" \
  -H "Authorization: Bearer $TOKEN"

# Get only unread notifications
curl -X GET "http://localhost:3000/notifications/email?status=unread" \
  -H "Authorization: Bearer $TOKEN"

# Mark a specific notification as read
curl -X PATCH "http://localhost:3000/notifications/email/notification-id-here/read" \
  -H "Authorization: Bearer $TOKEN"

# Mark all notifications as read
curl -X PATCH "http://localhost:3000/notifications/email/read-all" \
  -H "Authorization: Bearer $TOKEN"
```

---

## Swagger Documentation

The API is fully documented in Swagger UI at `/docs`:

```
http://localhost:3000/docs
```

Look for the **"notifications"** tag to see all available endpoints with interactive testing.

---

## Summary

✅ **Endpoints Available:**
- `GET /notifications/email` - List notifications (with optional status filter)
- `PATCH /notifications/email/:id/read` - Mark single notification as read
- `PATCH /notifications/email/read-all` - Mark all notifications as read

✅ **Features:**
- Notifications persist in database (survive page refresh)
- Mark individual notifications as read
- Bulk mark all as read
- Filter by status (unread/read)
- Real-time WebSocket updates
- Proper timestamps (createdAt, readAt)

✅ **Security:**
- JWT authentication required
- Users can only access their own notifications
- Notifications scoped to user ID

---

For more information, see:
- Notification DTOs: `src/notifications/dto/email-notification.dto.ts`
- Service implementation: `src/notifications/notifications.service.ts`
- Controller: `src/notifications/notifications.controller.ts`
- WebSocket gateway: `src/notifications/notifications.gateway.ts`
