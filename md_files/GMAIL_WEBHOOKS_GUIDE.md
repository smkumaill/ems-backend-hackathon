# 📧 Gmail Webhooks - Receive Email Notifications

## Overview

Gmail webhooks allow your backend to **automatically receive notifications** when emails arrive in a user's inbox - including **replies on threads**. This uses Google Cloud Pub/Sub to push notifications to your server in real-time.

---

## How It Works

```
┌─────────────┐         ┌──────────────┐         ┌──────────────┐
│   Gmail     │         │ Google Pub   │         │  Your EMS    │
│   Inbox     │────────>│   /Sub       │────────>│   Backend    │
└─────────────┘         └──────────────┘         └──────────────┘
   New email              Push notification        Execute handler
   arrives                                        function
```

When someone sends/replies to an email:
1. Gmail detects the new message
2. Gmail sends notification to Google Pub/Sub topic
3. Pub/Sub pushes notification to your webhook endpoint
4. Your backend executes custom handler function
5. You can update database, send alerts, trigger workflows, etc.

---

## Setup Steps

### Step 1: Enable Required Google Cloud APIs

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project (same one with Gmail API enabled)
3. Enable these APIs:
   - **Cloud Pub/Sub API**
   - **Gmail API** (already enabled)

### Step 2: Create Pub/Sub Topic

```bash
# Install gcloud CLI if not already installed
# macOS: brew install google-cloud-sdk

# Authenticate
gcloud auth login

# Set your project
gcloud config set project YOUR_PROJECT_ID

# Create a Pub/Sub topic for Gmail notifications
gcloud pubsub topics create gmail-notifications

# Grant Gmail permission to publish to your topic
gcloud pubsub topics add-iam-policy-binding gmail-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher
```

### Step 3: Create Pub/Sub Subscription (Push)

```bash
# Replace YOUR_DOMAIN with your actual domain or ngrok URL
# For local development, use ngrok (see below)
gcloud pubsub subscriptions create gmail-webhook-sub \
  --topic=gmail-notifications \
  --push-endpoint=https://YOUR_DOMAIN/gmail/webhook \
  --push-auth-service-account=YOUR_SERVICE_ACCOUNT_EMAIL
```

**For Local Development with ngrok:**

```bash
# Install ngrok: brew install ngrok

# Start your backend server
npm run start:dev

# In another terminal, start ngrok
ngrok http 3001

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)
# Use it in the push-endpoint:
gcloud pubsub subscriptions create gmail-webhook-sub \
  --topic=gmail-notifications \
  --push-endpoint=https://abc123.ngrok.io/gmail/webhook
```

### Step 4: Add Environment Variables

```env
# .env
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GMAIL_PUBSUB_TOPIC=gmail-notifications
```

### Step 5: Enable Webhooks for a User

Once a user connects their Gmail account, enable push notifications:

```bash
# Enable webhooks for user
curl -X POST http://localhost:3001/gmail/webhook/enable/USER_ID
```

**Response:**
```json
{
  "success": true,
  "historyId": "12345",
  "expiration": "2025-10-16T..."
}
```

---

## API Endpoints

### 1. Enable Webhooks

```http
POST /gmail/webhook/enable/:userId
```

Starts receiving push notifications for this user's Gmail.

**Response:**
```json
{
  "success": true,
  "historyId": "12345",
  "expiration": "2025-10-16T12:00:00Z"
}
```

### 2. Disable Webhooks

```http
POST /gmail/webhook/disable/:userId
```

Stops receiving push notifications for this user.

### 3. Webhook Receiver (Internal)

```http
POST /gmail/webhook
```

This endpoint receives push notifications from Google Pub/Sub.
**Do not call this manually** - Google calls it automatically.

### 4. Renew Watch

```http
POST /gmail/webhook/renew/:userId
```

Gmail watches expire after 7 days. Renew before expiration.

---

## Custom Handler Functions

The webhook service calls `executeCustomHandler()` whenever an email is received. Here's where you add your business logic:

```typescript
// src/gmail/gmail-webhook.service.ts

private async executeCustomHandler(userId: string, message: any): Promise<void> {
  // Example 1: Check if it's a reply
  if (message.inReplyTo) {
    await this.handleEmailReply(userId, message);
  }

  // Example 2: Check if from vendor
  const vendor = await this.prisma.vendor.findFirst({
    where: { email: message.from },
  });
  if (vendor) {
    await this.handleVendorEmail(userId, vendor.id, message);
  }

  // Example 3: Update email status
  await this.updateEmailStatus(message.threadId, message.id);

  // ADD YOUR CUSTOM LOGIC HERE:
  // - Send Slack notification
  // - Trigger workflow
  // - Update task status
  // - Parse email for data
  // - Send alerts
}
```

---

## Example Use Cases

### 1. Vendor Reply Detection

```typescript
private async handleEmailReply(userId: string, message: any): Promise<void> {
  // Find original email in database
  const originalEmail = await this.prisma.email.findFirst({
    where: { gmailThreadId: message.threadId },
    include: { task: true },
  });

  if (originalEmail) {
    // Update email status to 'replied'
    await this.prisma.email.update({
      where: { id: originalEmail.id },
      data: { 
        status: 'replied',
        repliedAt: new Date(),
      },
    });

    // Update task if needed
    if (originalEmail.task) {
      // Mark task as responded
      // Send notification to event planner
      // Log communication
    }
  }
}
```

### 2. Automatic Response Parsing

```typescript
private async parseVendorResponse(message: any): Promise<void> {
  // Use AI to extract information from reply
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [{
      role: 'user',
      content: `Extract pricing and availability from this email: ${message.body}`
    }]
  });

  // Save extracted data
  // Update vendor quote in database
}
```

### 3. Real-time Notifications

```typescript
private async sendNotification(message: any): Promise<void> {
  // Send push notification to mobile app
  // Send Slack message
  // Send webhook to frontend
  // Update dashboard in real-time
}
```

---

## Testing Webhooks Locally

### Option 1: ngrok (Recommended for Local Dev)

```bash
# Terminal 1: Start backend
npm run start:dev

# Terminal 2: Start ngrok
ngrok http 3001

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)

# Update Pub/Sub subscription to use ngrok URL
gcloud pubsub subscriptions update gmail-webhook-sub \
  --push-endpoint=https://abc123.ngrok.io/gmail/webhook

# Enable webhooks for test user
curl -X POST http://localhost:3001/gmail/webhook/enable/USER_ID

# Send test email to user's Gmail
# Watch your backend logs - you should see the webhook notification!
```

### Option 2: Manual Pub/Sub Message

```bash
# Publish a test message to your Pub/Sub topic
gcloud pubsub topics publish gmail-notifications \
  --message='{"emailAddress":"test@gmail.com","historyId":"12345"}'
```

---

## Watch Renewal

Gmail watches expire after **7 days** maximum. You need to renew them:

### Manual Renewal

```bash
curl -X POST http://localhost:3001/gmail/webhook/renew/USER_ID
```

### Automatic Renewal (Recommended)

Set up a cron job to check and renew watches daily:

```typescript
// In your app
import { Cron } from '@nestjs/schedule';

@Cron('0 0 * * *') // Every day at midnight
async renewAllWatches() {
  const users = await this.prisma.user.findMany({
    where: { gmailConnected: true },
  });

  for (const user of users) {
    await this.gmailWebhookService.renewWatchIfNeeded(user.id);
  }
}
```

---

## Debugging

### Check Webhook Endpoint is Reachable

```bash
# Test your webhook endpoint
curl -X POST https://YOUR_DOMAIN/gmail/webhook \
  -H "Content-Type: application/json" \
  -d '{"message":{"data":"eyJlbWFpbEFkZHJlc3MiOiJ0ZXN0QGdtYWlsLmNvbSIsImhpc3RvcnlJZCI6IjEyMzQ1In0="}}'
```

### Check Server Logs

When webhook is received, you should see:
```
[GmailWebhookService] 📧 Webhook received for: user@gmail.com
[GmailWebhookService]    History ID: 12345
[GmailWebhookService] 📨 New message received!
[GmailWebhookService]    Message ID: abc123
[GmailWebhookService]    Thread ID: xyz789
[GmailWebhookService]    From: sender@example.com
[GmailWebhookService]    Subject: Re: Your inquiry
[GmailWebhookService] 🎯 Executing custom handler for new email
```

### Check Pub/Sub Subscription

```bash
# List subscriptions
gcloud pubsub subscriptions list

# Describe subscription
gcloud pubsub subscriptions describe gmail-webhook-sub

# Check for errors
gcloud pubsub subscriptions pull gmail-webhook-sub --limit=10
```

---

## Production Considerations

### 1. Security

- Verify Pub/Sub requests using JWT tokens
- Use HTTPS only
- Validate webhook payload

```typescript
// Add verification middleware
async verifyPubSubRequest(req: Request): Promise<boolean> {
  const token = req.headers['authorization'];
  // Verify JWT token from Google
  // Return true if valid
}
```

### 2. Rate Limiting

High-volume accounts may trigger many webhooks:

```typescript
// Add queue for processing
import { Queue } from 'bull';

async handleWebhook(notification) {
  await this.emailQueue.add('process-email', notification);
}
```

### 3. Error Handling

```typescript
try {
  await this.processHistoryChanges(userId, historyId);
} catch (error) {
  this.logger.error('Webhook processing failed:', error);
  // Don't throw - return 200 to Pub/Sub to acknowledge receipt
}
```

### 4. Monitoring

- Log all webhook receipts
- Track processing time
- Alert on failures
- Monitor watch expirations

---

## Complete Example

```bash
# 1. Setup (one-time)
gcloud pubsub topics create gmail-notifications
gcloud pubsub topics add-iam-policy-binding gmail-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher

# 2. Create subscription (local dev)
ngrok http 3001  # Copy the HTTPS URL
gcloud pubsub subscriptions create gmail-webhook-sub \
  --topic=gmail-notifications \
  --push-endpoint=https://YOUR_NGROK_URL/gmail/webhook

# 3. Add to .env
echo "GOOGLE_CLOUD_PROJECT_ID=your-project-id" >> .env
echo "GMAIL_PUBSUB_TOPIC=gmail-notifications" >> .env

# 4. Start server
npm run start:dev

# 5. Connect Gmail account
curl -X POST http://localhost:3001/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test"}'
# Copy USER_ID from response

curl "http://localhost:3001/gmail/auth/url?userId=USER_ID"
# Open URL in browser and authorize

# 6. Enable webhooks
curl -X POST http://localhost:3001/gmail/webhook/enable/USER_ID

# 7. Test: Send email to the connected Gmail account
# Watch backend logs - you'll see webhook notification!

# 8. Check status
curl http://localhost:3001/gmail/status/USER_ID
```

---

## Summary

✅ **What we built:**
- Gmail webhook receiver endpoint
- Push notification handler
- Automatic reply detection
- Custom handler execution
- Watch renewal system

✅ **What you can do:**
- Automatically detect email replies
- Update task status when vendor responds
- Trigger workflows on email receipt
- Send real-time notifications
- Parse email content with AI
- Track email conversations

✅ **Next steps:**
- Add your custom business logic in `executeCustomHandler()`
- Set up automatic watch renewal
- Add monitoring and alerts
- Deploy to production with proper security

🎯 **Key Point:** Every time an email arrives (especially replies on threads you sent), your `executeCustomHandler()` function runs automatically!
