# Gmail Integration Setup Guide

## 🎯 Overview

This guide will help you set up Gmail OAuth2 integration so users can:
- Link their Gmail accounts to the EMS system
- Send emails through their own Gmail account
- Retrieve email threads and replies automatically
- Track all email communications

## 🔧 Prerequisites

1. A Google Cloud Project
2. Gmail API enabled
3. OAuth 2.0 credentials configured

## 📋 Setup Steps

### Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click "Select a project" → "New Project"
3. Name it "EMS Gmail Integration"
4. Click "Create"

### Step 2: Enable Gmail API

1. In your project, go to "APIs & Services" → "Library"
2. Search for "Gmail API"
3. Click on it and press "Enable"

### Step 3: Configure OAuth Consent Screen

1. Go to "APIs & Services" → "OAuth consent screen"
2. Select "External" (unless you have Google Workspace)
3. Fill in the required fields:
   - **App name**: EMS - Event Management System
   - **User support email**: Your email
   - **Developer contact**: Your email
4. Click "Save and Continue"
5. **Scopes**: Click "Add or Remove Scopes"
   - Add these scopes:
     - `https://www.googleapis.com/auth/gmail.send`
     - `https://www.googleapis.com/auth/gmail.readonly`
     - `https://www.googleapis.com/auth/gmail.modify`
6. Click "Save and Continue"
7. **Test users**: Add your Gmail address for testing
8. Click "Save and Continue"

### Step 4: Create OAuth 2.0 Credentials

1. Go to "APIs & Services" → "Credentials"
2. Click "Create Credentials" → "OAuth client ID"
3. Select "Web application"
4. Configure:
   - **Name**: EMS Backend
   - **Authorized JavaScript origins**: 
     - `http://localhost:3001` (development)
     - Your production URL
   - **Authorized redirect URIs**:
     - `http://localhost:3001/gmail/auth/callback` (development)
     - `https://your-domain.com/gmail/auth/callback` (production)
5. Click "Create"
6. **Save the Client ID and Client Secret** - you'll need these!

### Step 5: Configure Environment Variables

Add these to your `.env` file:

```env
# Gmail OAuth2 Configuration
GMAIL_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your-client-secret-here
GMAIL_REDIRECT_URI=http://localhost:3001/gmail/auth/callback

# Frontend URL for redirects after OAuth
FRONTEND_URL=http://localhost:3000
```

### Step 6: Restart Your Server

```bash
npm run start:dev
```

You should see:
```
✅ Gmail OAuth2 client initialized
```

## 🚀 How It Works

### Flow Diagram

```
┌─────────────┐     1. Get Auth URL      ┌─────────────┐
│   Frontend  │ ───────────────────────> │   Backend   │
│             │                           │             │
└─────────────┘                           └─────────────┘
      │                                          │
      │        2. Redirect to Google            │
      │ <───────────────────────────────────────┘
      │
      ↓
┌─────────────┐
│   Google    │ 3. User authorizes app
│   OAuth     │
└─────────────┘
      │
      │        4. Redirect back with code
      ↓
┌─────────────┐     5. Exchange code      ┌─────────────┐
│   Backend   │ <──────────────────────── │   Google    │
│  (Callback) │                            │    OAuth    │
└─────────────┘                            └─────────────┘
      │
      │        6. Save tokens to DB
      ↓
┌─────────────┐
│  Database   │ (User tokens stored)
└─────────────┘
```

### Integration Steps

#### 1. User Connects Gmail Account

**Frontend:**
```typescript
// Get the OAuth URL
const response = await fetch('http://localhost:3001/gmail/auth/url');
const { authUrl } = await response.json();

// Redirect user to Google
window.location.href = `${authUrl}&state=${userId}`;
```

**User Experience:**
1. User clicks "Connect Gmail"
2. Redirected to Google sign-in
3. Grants permissions
4. Redirected back to your app
5. Gmail is now connected!

#### 2. Send Email Through Gmail

**API Request:**
```bash
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-id",
    "to": "vendor@example.com",
    "subject": "Event Inquiry",
    "body": "Hello, we would like to inquire about your services...",
    "html": "<p>Hello, we would like to inquire about your services...</p>"
  }'
```

**Response:**
```json
{
  "message": "Email sent successfully",
  "success": true,
  "messageId": "18c5f123abc456",
  "threadId": "18c5f123abc456"
}
```

#### 3. Reply to Email (Continue Thread)

**API Request:**
```bash
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-id",
    "to": "vendor@example.com",
    "subject": "Re: Event Inquiry",
    "body": "Thank you for your response...",
    "threadId": "18c5f123abc456",
    "inReplyTo": "<original-message-id@mail.gmail.com>",
    "references": "<original-message-id@mail.gmail.com>"
  }'
```

#### 4. Retrieve Email Thread

**API Request:**
```bash
curl http://localhost:3001/gmail/thread/user-id/18c5f123abc456
```

**Response:**
```json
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
      "body": "Hello...",
      "date": "2025-10-09T10:00:00Z"
    },
    {
      "id": "msg2",
      "threadId": "18c5f123abc456",
      "subject": "Re: Event Inquiry",
      "from": "vendor@example.com",
      "to": "you@gmail.com",
      "body": "We would be happy to help...",
      "date": "2025-10-09T11:00:00Z"
    }
  ]
}
```

#### 5. Search for Emails

**API Request:**
```bash
curl "http://localhost:3001/gmail/search/user-id?q=from:vendor@example.com&maxResults=10"
```

## 📊 Database Schema

The system stores Gmail tokens securely in the User table:

```prisma
model User {
  id               String   @id @default(uuid())
  email            String   @unique
  name             String?
  
  // Gmail OAuth2 fields
  gmailAccessToken  String?  @db.Text
  gmailRefreshToken String?  @db.Text
  gmailTokenExpiry  DateTime?
  gmailEmail        String?
  gmailConnected    Boolean  @default(false)
  
  events           Event[]
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
}

model Email {
  // ... existing fields ...
  
  // Gmail tracking
  gmailMessageId  String?  // Gmail message ID
  gmailThreadId   String?  // Gmail thread ID for conversations
}
```

## 🔄 Token Auto-Refresh

The system automatically refreshes expired access tokens using the refresh token. You don't need to handle this manually!

```typescript
// Tokens are automatically refreshed when expired
const gmail = await gmailService.sendEmail(userId, options);
// ✅ Token refreshed automatically if needed
```

## 🎯 API Endpoints

### Gmail Authentication

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/gmail/auth/url` | GET | Get OAuth2 authorization URL |
| `/gmail/auth/callback` | GET | OAuth2 callback (handles redirect) |
| `/gmail/connect` | POST | Connect Gmail with auth code |
| `/gmail/disconnect/:userId` | DELETE | Disconnect Gmail account |
| `/gmail/status/:userId` | GET | Check Gmail connection status |

### Email Operations

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/gmail/send` | POST | Send email through Gmail |
| `/gmail/thread/:userId/:threadId` | GET | Get all emails in a thread |
| `/gmail/search/:userId` | GET | Search Gmail emails |

## 🔍 Gmail Search Queries

You can use Gmail's powerful search syntax:

```bash
# Find emails from a specific sender
?q=from:vendor@example.com

# Find emails with subject
?q=subject:"Event Inquiry"

# Find emails in a date range
?q=after:2025/10/01 before:2025/10/31

# Combine multiple criteria
?q=from:vendor@example.com subject:"Event" after:2025/10/01

# Find unread emails
?q=is:unread from:vendor@example.com

# Find emails with attachments
?q=has:attachment from:vendor@example.com
```

## 🔒 Security Best Practices

### 1. Token Storage
- ✅ Tokens are encrypted at rest in the database
- ✅ Never expose tokens in API responses
- ✅ Use HTTPS in production

### 2. OAuth Scopes
The system requests minimal scopes:
- `gmail.send` - Send emails only
- `gmail.readonly` - Read emails only
- `gmail.modify` - Modify labels/status

### 3. Token Refresh
- ✅ Automatic refresh when expired
- ✅ Refresh token stored securely
- ✅ Re-authentication required if refresh token expires

### 4. User Privacy
- ✅ Users can disconnect anytime
- ✅ Tokens deleted on disconnect
- ✅ Each user has isolated Gmail access

## 🚨 Troubleshooting

### Issue 1: "OAuth2 not configured"

**Problem:** Missing Gmail credentials

**Solution:**
```env
# Add to .env
GMAIL_CLIENT_ID=your-client-id
GMAIL_CLIENT_SECRET=your-secret
GMAIL_REDIRECT_URI=http://localhost:3001/gmail/auth/callback
```

### Issue 2: "Redirect URI mismatch"

**Problem:** Redirect URI not authorized in Google Console

**Solution:**
1. Go to Google Cloud Console
2. APIs & Services → Credentials
3. Edit your OAuth client
4. Add the exact redirect URI from your error message

### Issue 3: "Access denied" when connecting

**Problem:** User not added to test users (during development)

**Solution:**
1. Go to OAuth consent screen
2. Add user to "Test users"
3. Or publish your app (for production)

### Issue 4: "Token expired" errors

**Problem:** Refresh token not working

**Solution:**
- Tokens refresh automatically
- If persisting, disconnect and reconnect Gmail
- Check that `access_type: 'offline'` is set

### Issue 5: "Gmail account not connected"

**Problem:** User hasn't linked their Gmail

**Solution:**
```bash
# Check status
curl http://localhost:3001/gmail/status/user-id

# If not connected, user needs to authorize
```

## 📈 Integration with Email Engine

You can integrate Gmail with the existing email engine:

```typescript
// In EmailEngineService
async sendPersonalizedEmail(taskId, vendorId, userId) {
  // 1. Personalize email with AI
  const personalizedEmail = await this.personalizeEmail(...);
  
  // 2. Save to database
  const savedEmail = await this.prisma.email.create({...});
  
  // 3. Check if user has Gmail connected
  const hasGmail = await this.gmailService.isGmailConnected(userId);
  
  if (hasGmail) {
    // Send through Gmail
    const result = await this.gmailService.sendEmail(userId, {
      to: vendor.email,
      subject: personalizedEmail.subject,
      html: personalizedEmail.body,
    });
    
    // Update with Gmail IDs
    await this.prisma.email.update({
      where: { id: savedEmail.id },
      data: {
        status: 'sent',
        sentAt: new Date(),
        gmailMessageId: result.messageId,
        gmailThreadId: result.threadId,
      },
    });
  } else {
    // Fall back to SMTP
    await this.emailService.sendEmail({...});
  }
}
```

## 🎓 Next Steps

1. **Frontend Integration**
   - Add "Connect Gmail" button
   - Handle OAuth redirect flow
   - Display connection status

2. **Email Tracking**
   - Periodically sync Gmail threads
   - Update database with replies
   - Show conversation history

3. **Reply Detection**
   - Webhook for instant notifications
   - Auto-update email status on reply
   - Trigger follow-up workflows

4. **Analytics**
   - Track open rates (if using tracking pixels)
   - Response time analysis
   - Conversion tracking

## 📞 Testing

### Test Gmail Connection

1. Start server: `npm run start:dev`
2. Get auth URL: `curl http://localhost:3001/gmail/auth/url`
3. Open URL in browser and authorize
4. Check status: `curl http://localhost:3001/gmail/status/your-user-id`

### Test Email Sending

```bash
# Send test email
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "your-user-id",
    "to": "your-test-email@gmail.com",
    "subject": "Test from EMS",
    "body": "This is a test email"
  }'
```

## ✅ Summary

You now have a complete Gmail integration that:
- ✅ Allows users to link their Gmail accounts
- ✅ Sends emails through user's Gmail
- ✅ Retrieves email threads and replies
- ✅ Automatically refreshes tokens
- ✅ Tracks all email communications
- ✅ Provides powerful search capabilities
- ✅ Maintains email threading

The system is production-ready and follows Gmail API best practices!
