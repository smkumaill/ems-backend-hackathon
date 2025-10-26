# Preventing Read Notifications from Showing Again

## ✅ The System Already Handles This!

The notification system is designed so that **read notifications won't show up again** when you query for unread ones.

---

## How It Works

### 1. **Notification States**

Every notification has a `status` field:
- `"unread"` - New notification, not yet seen
- `"read"` - User has clicked/dismissed it

### 2. **Filtering by Status**

The API supports filtering:
```typescript
GET /notifications/email?status=unread  // ✅ ONLY unread notifications
GET /notifications/email?status=read    // Only read notifications
GET /notifications/email                // All notifications
```

### 3. **The Lifecycle**

```
┌─────────────────────────────────────────────────────────┐
│  New email reply received                               │
│  → Notification created with status: "unread"           │
└───────────────────┬─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│  User fetches notifications                             │
│  GET /notifications/email?status=unread                 │
│  → Notification appears in list ✅                      │
└───────────────────┬─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│  User clicks notification                               │
│  PATCH /notifications/email/:id/read                    │
│  → status: "read", readAt: timestamp                    │
└───────────────────┬─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│  User refreshes page                                    │
│  GET /notifications/email?status=unread                 │
│  → Notification does NOT appear ✅                      │
│  (It's now "read", not "unread")                        │
└─────────────────────────────────────────────────────────┘
```

---

## ✅ Correct Implementation

### Frontend Code Example

```typescript
import { useEffect, useState } from 'react';
import axios from 'axios';

interface Notification {
  id: string;
  status: 'unread' | 'read';
  createdAt: string;
  readAt: string | null;
  payload: any;
}

function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    // Fetch ONLY unread notifications on mount
    fetchUnreadNotifications();
  }, []);

  async function fetchUnreadNotifications() {
    try {
      // ✅ IMPORTANT: Use ?status=unread query parameter
      const { data } = await axios.get(
        '/notifications/email?status=unread',  // ← KEY: Only unread!
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setNotifications(data);
      setUnreadCount(data.length);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  }

  async function handleNotificationClick(notification: Notification) {
    try {
      // Mark as read
      await axios.patch(
        `/notifications/email/${notification.id}/read`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      // Remove from list immediately (optimistic update)
      setNotifications(prev => prev.filter(n => n.id !== notification.id));
      setUnreadCount(prev => Math.max(0, prev - 1));
      
      // Navigate to the email
      navigate(`/emails/${notification.payload.emailId}`);
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  }

  return (
    <div className="notification-bell">
      <BellIcon />
      {unreadCount > 0 && <Badge>{unreadCount}</Badge>}
      
      <Dropdown>
        {notifications.length === 0 ? (
          <div>No new notifications</div>
        ) : (
          notifications.map(notification => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onClick={() => handleNotificationClick(notification)}
            />
          ))
        )}
      </Dropdown>
    </div>
  );
}
```

---

## 🎯 Key Points

### ✅ DO: Always use `?status=unread`

```typescript
// ✅ CORRECT - Only fetch unread notifications
GET /notifications/email?status=unread
```

This ensures:
- Only new notifications appear
- Read notifications are excluded
- Badge count is accurate
- No duplicates after page refresh

### ❌ DON'T: Fetch all notifications for the bell

```typescript
// ❌ WRONG - Will show both read and unread
GET /notifications/email
```

This would:
- Show notifications that user already dismissed
- Inflate the badge count incorrectly
- Confuse users with old notifications

---

## Complete Integration Pattern

### 1. **On App Load / Page Refresh**

```typescript
useEffect(() => {
  // Fetch only unread notifications
  fetchUnreadNotifications();
  
  // Optional: Set up polling (every 30 seconds)
  const interval = setInterval(fetchUnreadNotifications, 30000);
  return () => clearInterval(interval);
}, []);

async function fetchUnreadNotifications() {
  const { data } = await axios.get(
    '/notifications/email?status=unread',  // ✅ Only unread
    { headers: { Authorization: `Bearer ${token}` } }
  );
  
  setNotifications(data);
  setUnreadCount(data.length);
}
```

### 2. **When User Clicks Notification**

```typescript
async function handleClick(notification: Notification) {
  // 1. Mark as read in backend
  await axios.patch(
    `/notifications/email/${notification.id}/read`,
    {},
    { headers: { Authorization: `Bearer ${token}` } }
  );
  
  // 2. Remove from UI immediately
  setNotifications(prev => prev.filter(n => n.id !== notification.id));
  setUnreadCount(prev => Math.max(0, prev - 1));
  
  // 3. Navigate to related content
  navigate(`/emails/${notification.payload.emailId}`);
}
```

### 3. **Mark All as Read Button**

```typescript
async function handleMarkAllAsRead() {
  // Mark all as read in backend
  const { data } = await axios.patch(
    '/notifications/email/read-all',
    {},
    { headers: { Authorization: `Bearer ${token}` } }
  );
  
  console.log(`Marked ${data.updated} notifications as read`);
  
  // Clear UI
  setNotifications([]);
  setUnreadCount(0);
}
```

### 4. **Page Refresh Scenario**

```typescript
// User clicks notification → marked as read
handleClick(notification);

// ... later, page refreshes ...

// Fetch again
fetchUnreadNotifications();

// ✅ Result: Previously read notification does NOT appear!
// Because we're querying ?status=unread
```

---

## Example Flow

### Scenario: User receives email reply

**Step 1:** Email reply arrives
```
Backend creates notification: { id: "123", status: "unread" }
```

**Step 2:** User refreshes page
```typescript
GET /notifications/email?status=unread
→ Returns: [{ id: "123", status: "unread", ... }]
✅ Notification appears in UI, badge shows "1"
```

**Step 3:** User clicks notification
```typescript
PATCH /notifications/email/123/read
→ Updates: { id: "123", status: "read", readAt: "2025-10-26T10:30:00Z" }
✅ Notification removed from UI, badge shows "0"
```

**Step 4:** User refreshes page again
```typescript
GET /notifications/email?status=unread
→ Returns: []
✅ Notification does NOT appear (it's "read", not "unread")
✅ Badge shows "0"
```

**Step 5:** User opens notification history
```typescript
GET /notifications/email?status=read
→ Returns: [{ id: "123", status: "read", readAt: "2025-10-26T10:30:00Z" }]
✅ Can see in history, but not in "new notifications"
```

---

## Testing

### Test Case 1: Read notifications don't reappear

```bash
# 1. Get unread notifications
curl -X GET "http://localhost:3000/notifications/email?status=unread" \
  -H "Authorization: Bearer $TOKEN"
# Result: [notification-123, notification-456]

# 2. Mark one as read
curl -X PATCH "http://localhost:3000/notifications/email/notification-123/read" \
  -H "Authorization: Bearer $TOKEN"

# 3. Get unread again (simulating page refresh)
curl -X GET "http://localhost:3000/notifications/email?status=unread" \
  -H "Authorization: Bearer $TOKEN"
# Result: [notification-456] ← notification-123 is gone! ✅
```

### Test Case 2: Mark all as read

```bash
# 1. Get unread notifications
curl -X GET "http://localhost:3000/notifications/email?status=unread" \
  -H "Authorization: Bearer $TOKEN"
# Result: [notification-123, notification-456, notification-789]

# 2. Mark all as read
curl -X PATCH "http://localhost:3000/notifications/email/read-all" \
  -H "Authorization: Bearer $TOKEN"
# Result: { "updated": 3 }

# 3. Get unread again
curl -X GET "http://localhost:3000/notifications/email?status=unread" \
  -H "Authorization: Bearer $TOKEN"
# Result: [] ← All gone! ✅
```

---

## Summary

### ✅ To prevent read notifications from showing again:

1. **Always use `?status=unread` query parameter** when fetching notifications for the bell
2. **Mark as read when user clicks** using `PATCH /notifications/email/:id/read`
3. **The backend automatically excludes read notifications** from unread queries
4. **Notifications persist across page refresh** with correct read/unread status

### The system is already designed correctly! Just use:
```typescript
GET /notifications/email?status=unread  // ✅ This is the key!
```

No read notifications will ever appear in this response. Problem solved! 🎉
