# Gmail API Quick Reference

## 🚀 Quick Start (3 Steps)

### 1. Configure Gmail OAuth
```env
# Add to .env
GMAIL_CLIENT_ID=your-id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your-secret
GMAIL_REDIRECT_URI=http://localhost:3001/gmail/auth/callback
```

### 2. Create a User (if not exists)
```bash
# You'll need a user ID for all Gmail operations
```

### 3. Connect Gmail
```bash
# Get auth URL
curl http://localhost:3001/gmail/auth/url

# Open URL in browser, authorize, and user's Gmail is connected!
```

## 📧 API Endpoints

### Authentication

#### Get OAuth URL
```bash
GET /gmail/auth/url

Response:
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?..."
}
```

#### Connect Gmail (Manual)
```bash
POST /gmail/connect
Content-Type: application/json

{
  "userId": "user-id",
  "authCode": "4/0AbCD..."
}

Response:
{
  "message": "Gmail account connected successfully",
  "success": true,
  "email": "user@gmail.com"
}
```

#### Disconnect Gmail
```bash
DELETE /gmail/disconnect/:userId

Response:
{
  "message": "Gmail account disconnected successfully"
}
```

#### Check Status
```bash
GET /gmail/status/:userId

Response:
{
  "connected": true,
  "email": "user@gmail.com",
  "tokenExpiry": "2025-10-10T10:00:00Z"
}
```

### Email Operations

#### Send Email
```bash
POST /gmail/send
Content-Type: application/json

{
  "userId": "user-id",
  "to": "recipient@example.com",
  "subject": "Event Inquiry",
  "body": "Plain text body",
  "html": "<p>HTML body (optional)</p>"
}

Response:
{
  "message": "Email sent successfully",
  "success": true,
  "messageId": "18c5f123abc456",
  "threadId": "18c5f123abc456"
}
```

#### Reply to Email (Continue Thread)
```bash
POST /gmail/send
Content-Type: application/json

{
  "userId": "user-id",
  "to": "recipient@example.com",
  "subject": "Re: Event Inquiry",
  "body": "Thank you for your response...",
  "threadId": "18c5f123abc456",
  "inReplyTo": "<msg-id@mail.gmail.com>",
  "references": "<msg-id@mail.gmail.com>"
}

Response: Same as send email
```

#### Get Thread
```bash
GET /gmail/thread/:userId/:threadId

Response:
{
  "threadId": "18c5f123abc456",
  "messageCount": 3,
  "messages": [
    {
      "id": "msg1",
      "threadId": "18c5f123abc456",
      "subject": "Event Inquiry",
      "from": "you@gmail.com",
      "to": "vendor@example.com",
      "body": "Email content...",
      "snippet": "Short preview...",
      "date": "2025-10-09T10:00:00Z",
      "inReplyTo": "",
      "references": ""
    }
  ]
}
```

#### Search Emails
```bash
GET /gmail/search/:userId?q=from:vendor@example.com&maxResults=10

Response:
{
  "query": "from:vendor@example.com",
  "resultCount": 5,
  "messages": [...]
}
```

## 🔍 Gmail Search Syntax

| Query | Description |
|-------|-------------|
| `from:vendor@example.com` | Emails from specific sender |
| `to:recipient@example.com` | Emails to specific recipient |
| `subject:"Event Inquiry"` | Emails with subject |
| `after:2025/10/01` | Emails after date |
| `before:2025/10/31` | Emails before date |
| `is:unread` | Unread emails only |
| `has:attachment` | Emails with attachments |
| `from:vendor subject:event` | Combine multiple criteria |

## 🔄 Integration Flow

```
1. User clicks "Connect Gmail" in frontend
   ↓
2. Frontend fetches auth URL from /gmail/auth/url
   ↓
3. Frontend redirects to Google OAuth
   ↓
4. User authorizes app
   ↓
5. Google redirects to /gmail/auth/callback?code=...
   ↓
6. Backend exchanges code for tokens
   ↓
7. Backend saves tokens to database
   ↓
8. User redirected to frontend with success
   ↓
9. Gmail is now connected!
```

## 📊 Email Status Flow

```
Draft → Sent (via Gmail) → Replied (detected) → Archived
```

## 🎯 Use Cases

### 1. Send Initial Email
```javascript
const response = await fetch('http://localhost:3001/gmail/send', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    userId: 'user-id',
    to: 'vendor@example.com',
    subject: 'Venue Inquiry for Wedding',
    html: '<p>Hello, we are interested in booking your venue...</p>'
  })
});

const { messageId, threadId } = await response.json();
// Save messageId and threadId to database
```

### 2. Check for Replies
```javascript
// Fetch the thread
const thread = await fetch(`http://localhost:3001/gmail/thread/user-id/${threadId}`);
const { messages } = await thread.json();

// Check if vendor replied
const vendorReplies = messages.filter(m => 
  m.from.includes('vendor@example.com')
);

if (vendorReplies.length > 0) {
  // Update database: email.status = 'replied'
  // Trigger notification to user
}
```

### 3. Reply to Vendor
```javascript
// Get original message ID from database
const originalEmail = await prisma.email.findUnique({
  where: { id: emailId }
});

// Send reply
await fetch('http://localhost:3001/gmail/send', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    userId: 'user-id',
    to: 'vendor@example.com',
    subject: `Re: ${originalEmail.subject}`,
    html: '<p>Thank you for your response...</p>',
    threadId: originalEmail.gmailThreadId,
    inReplyTo: originalEmail.gmailMessageId,
    references: originalEmail.gmailMessageId
  })
});
```

### 4. Search for Specific Emails
```javascript
// Find all emails from a vendor
const emails = await fetch(
  `http://localhost:3001/gmail/search/user-id?` +
  `q=from:vendor@example.com subject:"Wedding"`
);

const { messages } = await emails.json();
// Process messages...
```

## 🔒 Security

- ✅ OAuth2 with refresh tokens
- ✅ Tokens encrypted at rest
- ✅ Automatic token refresh
- ✅ Per-user isolation
- ✅ Minimal required scopes

## 🚨 Error Handling

| Error | Cause | Solution |
|-------|-------|----------|
| "OAuth2 not configured" | Missing env vars | Add GMAIL_CLIENT_ID/SECRET |
| "Gmail account not connected" | User hasn't authorized | Redirect to auth URL |
| "Token expired" | Refresh failed | User needs to reconnect |
| "Redirect URI mismatch" | Wrong redirect URI | Update in Google Console |
| "Access denied" | User not in test users | Add to OAuth consent screen |

## 📚 Related Documentation

- [GMAIL_INTEGRATION_SETUP.md](./GMAIL_INTEGRATION_SETUP.md) - Complete setup guide
- [Gmail API Docs](https://developers.google.com/gmail/api) - Official documentation
- [OAuth2 Guide](https://developers.google.com/identity/protocols/oauth2) - OAuth2 flow

## ✅ Checklist

Before going to production:

- [ ] Gmail API enabled in Google Cloud
- [ ] OAuth consent screen configured
- [ ] OAuth credentials created
- [ ] Redirect URIs whitelisted
- [ ] Environment variables set
- [ ] Test with real Gmail account
- [ ] Error handling implemented
- [ ] Token refresh tested
- [ ] User can disconnect Gmail
- [ ] Proper scopes requested
- [ ] HTTPS enabled (production)

## 🎉 You're Ready!

Your Gmail integration is complete. Users can now:
- ✅ Connect their Gmail accounts
- ✅ Send emails through Gmail
- ✅ Track email threads
- ✅ Receive and view replies
- ✅ Search all communications
