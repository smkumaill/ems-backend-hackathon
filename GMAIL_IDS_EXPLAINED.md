# Gmail IDs Explained: Message ID, Thread ID, History ID

## Quick Comparison

| ID Type | What It Is | Use Case | Example |
|---------|-----------|----------|---------|
| **Message ID** | Unique identifier for a **single email** | Retrieve/reference a specific email | `18bc4f3a2e1d7890` |
| **Thread ID** | Unique identifier for an **email conversation** | Track entire conversation/replies | `18bc4e2a1f9c3210` |
| **History ID** | Snapshot marker of **mailbox state** | Track changes since last check | `3189904` |

---

## 1. Message ID (`gmailMessageId`)

**What it is:**
- Unique identifier for a **single email message**
- Every individual email has its own message ID
- Stays the same forever for that specific email

**Example:**
```
Message ID: 18bc4f3a2e1d7890
```

**Use cases:**
- Retrieve a specific email: `GET /gmail/messages/{messageId}`
- Check if an email was read
- Delete a specific email
- Get email content

**In your database:**
```typescript
// Email table
{
  id: "uuid-in-your-db",
  gmailMessageId: "18bc4f3a2e1d7890",  // ← Gmail's message ID
  subject: "Catering quote",
  status: "sent"
}
```

**Analogy:** Like a tracking number for a single package

---

## 2. Thread ID (`gmailThreadId`)

**What it is:**
- Unique identifier for an **email conversation** (thread)
- Groups together all related emails (original + replies)
- All emails in the same conversation share the same thread ID

**Example:**
```
Thread ID: 18bc4e2a1f9c3210

Messages in this thread:
- Message 1 (original):  "Can you cater for 100 people?"
- Message 2 (reply):     "Re: Yes, we can! Here's a quote..."
- Message 3 (reply):     "Re: Great! When can we meet?"

All 3 messages have DIFFERENT message IDs but SAME thread ID
```

**Use cases:**
- Get entire conversation: `GET /gmail/thread/{threadId}`
- Track all replies to your email
- See the full context of communication
- Detect when someone replies

**In your database:**
```typescript
// Multiple emails, same thread
{
  id: "uuid-1",
  gmailMessageId: "18bc4f3a2e1d7890",
  gmailThreadId: "18bc4e2a1f9c3210",  // ← Same thread
  subject: "Catering quote",
  from: "you@example.com",
  to: "vendor@catering.com"
},
{
  id: "uuid-2",
  gmailMessageId: "18bc4f5b3a2e1234",  // Different message
  gmailThreadId: "18bc4e2a1f9c3210",  // ← Same thread (reply!)
  subject: "Re: Catering quote",
  from: "vendor@catering.com",
  to: "you@example.com"
}
```

**Analogy:** Like a conversation topic - many messages, one conversation

---

## 3. History ID (`gmailHistoryId`)

**What it is:**
- A **snapshot marker** of your mailbox state at a specific point in time
- Represents a version number of your mailbox
- Changes every time something happens in your mailbox
- Used for **incremental sync** (only get changes since last check)

**Example:**
```
Current History ID: 3189904

What happened since History ID 3189800:
- New message received (ID: 18bc4f3a2e1d7890)
- Message marked as read (ID: 18bc4e2a1f9c3210)
- Message deleted (ID: 18bc4d1a2e3f4567)
```

**Use cases:**
- **Webhooks:** Gmail sends you the current history ID
- **Incremental sync:** Get only new changes since last history ID
- **Efficiency:** Don't re-fetch entire mailbox, just changes
- **Track mailbox state:** Know what's changed

**In your database:**
```typescript
// User table
{
  id: "user-uuid",
  gmailEmail: "user@gmail.com",
  gmailHistoryId: "3189904",  // ← Last known state of mailbox
  gmailWatchExpiration: "2025-10-16T..."
}
```

**How webhooks use it:**
```typescript
// 1. You enable webhooks, Gmail gives you current history ID
await enablePushNotifications(userId);
// Gmail says: "Current history ID is 3189904"
// Save to database: user.gmailHistoryId = "3189904"

// 2. User receives new email
// Gmail webhook says: "New history ID is 3189920"

// 3. You fetch changes between 3189904 and 3189920
const changes = await gmail.users.history.list({
  userId: 'me',
  startHistoryId: '3189904',  // Last known
  historyTypes: ['messageAdded']
});

// 4. Process new messages, update history ID
user.gmailHistoryId = "3189920";  // Now caught up
```

**Analogy:** Like a version number - each change increments it

---

## Real-World Example: Vendor Email Flow

### Scenario: You send inquiry, vendor replies

**Step 1: You send email**
```typescript
const sentEmail = await gmailService.sendEmail(userId, {
  to: 'vendor@catering.com',
  subject: 'Catering for 100 people',
  body: 'Can you help?'
});

// Gmail creates:
messageId: "18bc4f3a2e1d7890"  // This specific email
threadId: "18bc4e2a1f9c3210"   // New conversation

// Save to database:
{
  gmailMessageId: "18bc4f3a2e1d7890",
  gmailThreadId: "18bc4e2a1f9c3210",
  status: "sent"
}
```

**Step 2: Vendor replies**
```
Vendor sends reply → Gmail receives it → Gmail updates history ID
                                       → Gmail sends webhook
```

**Step 3: Webhook received**
```typescript
// Webhook notification:
{
  emailAddress: "you@gmail.com",
  historyId: "3189920"  // ← New history ID
}

// Your code:
// 1. Get changes since last history ID (3189904)
const history = await gmail.users.history.list({
  startHistoryId: user.gmailHistoryId,  // 3189904
});

// 2. Find new message in history
const newMessage = history.messagesAdded[0];
newMessage.id = "18bc4f5b3a2e1234"  // ← New message ID
newMessage.threadId = "18bc4e2a1f9c3210"  // ← Same thread!

// 3. Fetch full message details
const fullMessage = await gmail.users.messages.get({
  id: "18bc4f5b3a2e1234"
});

// 4. Check if it's a reply to your email
if (fullMessage.threadId === "18bc4e2a1f9c3210") {
  // YES! Vendor replied!
  
  // Update original email status
  await prisma.email.update({
    where: { gmailMessageId: "18bc4f3a2e1d7890" },
    data: { 
      status: "replied",
      repliedAt: new Date()
    }
  });
  
  // Notify user: "Vendor replied to your inquiry!"
}

// 5. Update history ID
user.gmailHistoryId = "3189920";
```

---

## Why You Need All Three

### Message ID
✅ Identify **specific** emails  
✅ Update status of individual messages  
✅ Link replies to original emails  

### Thread ID
✅ Track **entire conversations**  
✅ Detect when someone replies (same thread ID)  
✅ Get all emails in a discussion  

### History ID
✅ **Efficient** - only fetch changes  
✅ **Webhooks** - Gmail tells you what changed  
✅ **Incremental sync** - don't re-fetch everything  

---

## Database Schema

```prisma
model User {
  id                   String    @id @default(uuid())
  gmailEmail           String?
  gmailHistoryId       String?   // ← For incremental sync
  gmailWatchExpiration DateTime? // ← When webhook expires
}

model Email {
  id              String   @id @default(uuid())
  gmailMessageId  String?  // ← Specific email
  gmailThreadId   String?  // ← Entire conversation
  subject         String
  status          String   // sent, replied, failed
  repliedAt       DateTime?
}
```

---

## Common Operations

### Get a specific email
```typescript
// Use Message ID
const email = await gmail.users.messages.get({
  userId: 'me',
  id: messageId  // "18bc4f3a2e1d7890"
});
```

### Get entire conversation
```typescript
// Use Thread ID
const thread = await gmail.users.threads.get({
  userId: 'me',
  id: threadId  // "18bc4e2a1f9c3210"
});
// Returns ALL messages in the conversation
```

### Get changes since last check
```typescript
// Use History ID
const changes = await gmail.users.history.list({
  userId: 'me',
  startHistoryId: lastHistoryId  // "3189904"
});
// Returns only NEW changes
```

### Check if vendor replied
```typescript
// Compare Thread IDs
const originalEmail = await prisma.email.findFirst({
  where: { gmailMessageId: originalMessageId }
});

const newEmail = await gmail.users.messages.get({
  userId: 'me',
  id: newMessageId
});

if (newEmail.threadId === originalEmail.gmailThreadId) {
  // Same thread = it's a reply!
  console.log("Vendor replied!");
}
```

---

## Summary

**Message ID** = One email  
**Thread ID** = One conversation (many emails)  
**History ID** = Mailbox version (for tracking changes)

**In your EMS system:**
- **Message ID**: Store in `Email` table to reference specific emails
- **Thread ID**: Store in `Email` table to track conversations and detect replies
- **History ID**: Store in `User` table to efficiently check for new emails via webhooks

🎯 **Key insight:** When a vendor replies to your email, the reply will have:
- A **new** Message ID (different email)
- The **same** Thread ID (same conversation)
- A **higher** History ID (mailbox changed)

This is how you detect replies! 📧
