# Notifications - Quick Reference

## ✅ The notification system is already implemented and ready to use!

### Available Endpoints

#### 1. **Get Unread Notifications** (Most Common)
```bash
GET /notifications/email?status=unread
```
Use this on page load to show unread notification count and list.

#### 2. **Mark Single Notification as Read**
```bash
PATCH /notifications/email/:notificationId/read
```
Call this when user clicks a notification.

#### 3. **Mark All as Read**
```bash
PATCH /notifications/email/read-all
```
Call this when user clicks "Clear all" or "Mark all as read".

---

## Quick Integration Example

### React Component
```tsx
import { useEffect, useState } from 'react';
import axios from 'axios';

function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    // Fetch on mount
    fetchUnreadNotifications();
    
    // Optional: Poll every 30 seconds
    const interval = setInterval(fetchUnreadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  async function fetchUnreadNotifications() {
    const { data } = await axios.get(
      '/notifications/email?status=unread',
      { headers: { Authorization: `Bearer ${token}` } }
    );
    setNotifications(data);
    setUnreadCount(data.length);
  }

  async function handleMarkAsRead(notificationId: string) {
    await axios.patch(
      `/notifications/email/${notificationId}/read`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    // Refresh list
    fetchUnreadNotifications();
  }

  return (
    <div>
      <BellIcon />
      {unreadCount > 0 && <Badge>{unreadCount}</Badge>}
      
      <NotificationDropdown>
        {notifications.map(n => (
          <NotificationItem
            key={n.id}
            notification={n}
            onClick={() => handleMarkAsRead(n.id)}
          />
        ))}
      </NotificationDropdown>
    </div>
  );
}
```

---

## Response Format

### Notification Object
```typescript
{
  id: string;              // Notification ID (use this to mark as read)
  status: "unread" | "read";
  createdAt: string;       // ISO timestamp
  readAt: string | null;   // ISO timestamp or null if unread
  payload: {
    type: "email.reply.received" | "email.draft.generated";
    emailId: string;       // ID of the related email
    subject: string;       // Email subject
    senderEmail: string;   // Who sent it (for replies)
    recipientEmail: string; // Who it's for (for drafts)
    snippet?: string;      // Preview text
    taskId?: string;       // Related task
    contactId?: string;    // Related contact
    eventId?: string;      // Related event
    // ... more fields depending on type
  }
}
```

---

## Testing

### 1. Start the server
```bash
npm run start:dev
```

### 2. Login and get JWT token
```bash
curl -X POST "http://localhost:3000/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"smkumaill@gmail.com","password":"your-password"}'
```

### 3. Export the token
```bash
export JWT_TOKEN="your-access-token-here"
```

### 4. Run the test script
```bash
./test-notifications.sh
```

Or test manually:

```bash
# Get unread notifications
curl -X GET "http://localhost:3000/notifications/email?status=unread" \
  -H "Authorization: Bearer $JWT_TOKEN"

# Mark as read (replace notification-id)
curl -X PATCH "http://localhost:3000/notifications/email/notification-id/read" \
  -H "Authorization: Bearer $JWT_TOKEN"

# Mark all as read
curl -X PATCH "http://localhost:3000/notifications/email/read-all" \
  -H "Authorization: Bearer $JWT_TOKEN"
```

---

## Key Features

✅ **Persists across page refresh** - Notifications are stored in the database  
✅ **Mark as read** - Individual or bulk operations  
✅ **Filter by status** - Get only unread, only read, or all  
✅ **Real-time updates** - WebSocket support for instant notifications  
✅ **Secure** - JWT authentication, user-scoped data  
✅ **Timestamps** - Track when created and when read  

---

## Common Use Cases

### 1. Notification Bell with Badge
```tsx
// Show unread count in badge
<BellIcon />
{unreadCount > 0 && <Badge>{unreadCount}</Badge>}
```

### 2. Dropdown List
```tsx
// Show recent unread notifications in dropdown
GET /notifications/email?status=unread
```

### 3. Mark as Read on Click
```tsx
// When user clicks notification
async function handleClick(notification) {
  // Navigate to email
  navigate(`/emails/${notification.payload.emailId}`);
  
  // Mark as read
  if (notification.status === 'unread') {
    await markAsRead(notification.id);
  }
}
```

### 4. Clear All Button
```tsx
// Mark all as read
<Button onClick={markAllAsRead}>
  Clear All
</Button>
```

### 5. Notification Center Page
```tsx
// Show all notifications (with tabs for unread/read)
GET /notifications/email           // All
GET /notifications/email?status=unread  // Unread tab
GET /notifications/email?status=read    // Read tab
```

---

## Documentation

📚 **Full API Documentation:**  
`md_files/NOTIFICATIONS_API.md`

📝 **Code Location:**
- Controller: `src/notifications/notifications.controller.ts`
- Service: `src/notifications/notifications.service.ts`
- DTOs: `src/notifications/dto/`
- Gateway: `src/notifications/notifications.gateway.ts`

🔗 **Swagger UI:**  
`http://localhost:3000/docs` (look for "notifications" tag)

---

## Summary

The notification system is **fully implemented and production-ready**! You can:

1. ✅ Get unread notifications (for badge count)
2. ✅ Mark individual notifications as read (on click)
3. ✅ Mark all as read (clear all button)
4. ✅ Filter by status (unread/read/all)
5. ✅ Notifications persist across page refresh
6. ✅ Real-time WebSocket updates

Just integrate the frontend using the endpoints and you're good to go! 🎉
