# 🎯 Gmail Webhook Implementation - Complete

## What Was Built

✅ **Gmail Webhook System** for receiving real-time email notifications

### Files Created

1. **`src/gmail/gmail-webhook.service.ts`** (415 lines)
   - Core webhook processing service
   - Handles push notifications from Google Pub/Sub
   - Processes email history changes
   - Executes custom handlers when emails arrive
   - Auto-renews expired watches

2. **`src/gmail/gmail-webhook.controller.ts`** (205 lines)
   - REST API endpoints for webhook management
   - Enable/disable webhooks per user
   - Receive Pub/Sub notifications
   - Test webhook functionality

3. **`GMAIL_WEBHOOKS_GUIDE.md`** (500+ lines)
   - Complete setup guide
   - Google Cloud Pub/Sub configuration
   - Local development with ngrok
   - Production deployment
   - Code examples and use cases

4. **`setup-gmail-webhooks.sh`**
   - Automated setup script
   - Creates Pub/Sub topic and subscription
   - Configures ngrok for local dev
   - Generates environment variables

### Database Changes

Added to `User` model in Prisma schema:
```prisma
gmailHistoryId      String?   // Last known history ID
gmailWatchExpiration DateTime? // When watch expires
```

Migration created: `20251009160822_add_gmail_webhook_fields`

---

## How It Works

```
📧 Email arrives in Gmail
    ↓
🔔 Gmail notifies Google Pub/Sub
    ↓
📨 Pub/Sub pushes to your webhook endpoint
    ↓
⚡ Your backend processes the notification
    ↓
🎯 Custom handler executes (YOUR CODE)
```

---

## API Endpoints

### New Endpoints (Webhooks)

```http
POST /gmail/webhook/enable/:userId
```
Enable push notifications for user. Gmail will send webhooks when emails arrive.

```http
POST /gmail/webhook/disable/:userId
```
Disable push notifications for user.

```http
POST /gmail/webhook/renew/:userId
```
Renew watch before expiration (watches expire after 7 days).

```http
POST /gmail/webhook
```
**Internal endpoint** - receives push notifications from Google Pub/Sub.

```http
POST /gmail/webhook/test/:userId
```
Test webhook processing (development only).

---

## Quick Start

### 1. Setup Google Cloud Pub/Sub

**Option A: Automated Script**
```bash
./setup-gmail-webhooks.sh
```

**Option B: Manual Setup**
```bash
# Install gcloud CLI
brew install google-cloud-sdk

# Authenticate
gcloud auth login

# Set project
gcloud config set project YOUR_PROJECT_ID

# Create topic
gcloud pubsub topics create gmail-notifications

# Grant Gmail permission
gcloud pubsub topics add-iam-policy-binding gmail-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher

# For local dev with ngrok
ngrok http 3001
# Copy the HTTPS URL

# Create subscription
gcloud pubsub subscriptions create gmail-webhook-sub \
  --topic=gmail-notifications \
  --push-endpoint=https://YOUR_NGROK_URL/gmail/webhook
```

### 2. Update .env

```env
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GMAIL_PUBSUB_TOPIC=gmail-notifications
```

### 3. Restart Server

```bash
npm run start:dev
```

### 4. Enable Webhooks for User

```bash
# Get auth URL with userId
curl "http://localhost:3001/gmail/auth/url?userId=USER_ID"

# Open URL in browser and authorize

# Enable webhooks
curl -X POST http://localhost:3001/gmail/webhook/enable/USER_ID
```

### 5. Test

Send an email to the user's connected Gmail account. Watch your backend logs:

```
[GmailWebhookService] 📧 Webhook received for: user@gmail.com
[GmailWebhookService]    History ID: 12345
[GmailWebhookService] 📨 New message received!
[GmailWebhookService]    Message ID: abc123
[GmailWebhookService]    Thread ID: xyz789
[GmailWebhookService]    From: sender@example.com
[GmailWebhookService]    Subject: Test Email
[GmailWebhookService] 🎯 Executing custom handler for new email
```

---

## Custom Handler Logic

### Where to Add Your Code

File: `src/gmail/gmail-webhook.service.ts`

Method: `executeCustomHandler()`

```typescript
private async executeCustomHandler(userId: string, message: any): Promise<void> {
  this.logger.log('🎯 Executing custom handler for new email');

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

  // ADD YOUR CUSTOM LOGIC HERE:
  // - Send Slack notification
  // - Trigger workflow
  // - Update task status
  // - Parse email with AI
  // - Send alerts
  // - Update dashboard
}
```

### Built-in Handlers

**1. Email Reply Handler**
```typescript
handleEmailReply(userId, message)
```
- Detects when someone replies to your sent email
- Updates email status to 'replied'
- Updates related task if applicable
- Logs reply timestamp

**2. Vendor Email Handler**
```typescript
handleVendorEmail(userId, vendorId, message)
```
- Detects emails from known vendors
- Logs vendor communication
- Ready for custom processing

**3. Task Email Reply Handler**
```typescript
handleTaskEmailReply(taskId, message)
```
- Handles replies to task-related emails
- Updates task status
- Creates notifications

---

## Use Cases

### 1. Automatic Reply Detection

When a vendor replies to your inquiry:
- ✅ Email status automatically changes to "replied"
- ✅ Task status can be updated
- ✅ Event planner gets notified
- ✅ Reply stored in conversation thread

### 2. Real-time Notifications

When important email arrives:
- 📱 Send push notification to mobile app
- 💬 Post to Slack channel
- 📊 Update dashboard in real-time
- 🔔 Trigger in-app notification

### 3. AI-Powered Response Parsing

Extract information from vendor replies:
```typescript
// Use OpenAI to parse email
const response = await openai.chat.completions.create({
  model: 'gpt-4',
  messages: [{
    role: 'user',
    content: `Extract pricing and availability: ${message.body}`
  }]
});

// Save extracted data to database
```

### 4. Workflow Automation

Trigger workflows based on email content:
- Price quote received → Update vendor comparison
- Booking confirmed → Update event status
- Invoice received → Create payment task
- Question asked → Assign to team member

---

## Watch Management

Gmail watches **expire after 7 days**. You need to renew them.

### Manual Renewal

```bash
curl -X POST http://localhost:3001/gmail/webhook/renew/USER_ID
```

### Automatic Renewal (Recommended)

Add a cron job to your app:

```typescript
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class WebhookCronService {
  constructor(
    private prisma: PrismaService,
    private webhookService: GmailWebhookService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async renewAllWatches() {
    const users = await this.prisma.user.findMany({
      where: { gmailConnected: true },
    });

    for (const user of users) {
      try {
        await this.webhookService.renewWatchIfNeeded(user.id);
      } catch (error) {
        console.error(`Failed to renew watch for ${user.id}:`, error);
      }
    }
  }
}
```

---

## Testing

### Test with Real Email

1. Enable webhooks for a user
2. Send email to that user's Gmail
3. Watch backend logs for webhook notification

### Test with Manual Trigger

```bash
# Trigger webhook processing manually
curl -X POST http://localhost:3001/gmail/webhook/test/USER_ID
```

### Test with Pub/Sub Simulator

```bash
# Publish test message to Pub/Sub
gcloud pubsub topics publish gmail-notifications \
  --message='{"emailAddress":"test@gmail.com","historyId":"12345"}'
```

---

## Production Checklist

### Security

- [ ] Verify Pub/Sub requests with JWT tokens
- [ ] Use HTTPS only (required by Pub/Sub)
- [ ] Validate webhook payloads
- [ ] Implement rate limiting

### Monitoring

- [ ] Log all webhook receipts
- [ ] Track processing time
- [ ] Alert on failures
- [ ] Monitor watch expirations

### Performance

- [ ] Use queue for high-volume processing (Bull/BullMQ)
- [ ] Implement retry logic for failures
- [ ] Cache frequently accessed data
- [ ] Optimize database queries

### Reliability

- [ ] Always return 200 to Pub/Sub (even on errors)
- [ ] Handle duplicate notifications (idempotency)
- [ ] Implement graceful error handling
- [ ] Set up automatic watch renewal

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Gmail Account                          │
│                                                             │
│  📧 New email arrives (including replies on threads)        │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              Google Cloud Pub/Sub Topic                     │
│                 gmail-notifications                         │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│            Pub/Sub Subscription (Push)                      │
│              gmail-webhook-sub                              │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│          POST /gmail/webhook (Your Backend)                 │
│         GmailWebhookController.receiveWebhook()             │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│         GmailWebhookService.handleWebhookNotification()     │
│                                                             │
│  1. Decode Pub/Sub message                                 │
│  2. Find user by Gmail address                             │
│  3. Get history changes since last historyId               │
│  4. Process new messages                                   │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│         GmailWebhookService.handleNewMessage()              │
│                                                             │
│  1. Get full message details from Gmail API                │
│  2. Parse message (subject, from, to, body, etc.)          │
│  3. Call executeCustomHandler()                            │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│       GmailWebhookService.executeCustomHandler()            │
│                                                             │
│  YOUR CUSTOM BUSINESS LOGIC:                               │
│  ✓ Detect replies                                          │
│  ✓ Update email/task status                               │
│  ✓ Send notifications                                      │
│  ✓ Trigger workflows                                       │
│  ✓ Parse with AI                                           │
│  ✓ Update dashboard                                        │
└─────────────────────────────────────────────────────────────┘
```

---

## Summary

✅ **What you have:**
- Real-time email notifications via webhooks
- Automatic reply detection
- Custom handler execution
- Watch management and renewal
- Complete documentation and setup scripts

✅ **What you can do:**
- Run any function when email arrives
- Detect when vendors reply to your emails
- Update task status automatically
- Send real-time notifications
- Trigger workflows
- Parse email content with AI
- Track all email conversations

✅ **Next steps:**
1. Run setup script: `./setup-gmail-webhooks.sh`
2. Add your custom logic to `executeCustomHandler()`
3. Enable webhooks for users
4. Test with real emails
5. Deploy to production

🎯 **Key Point:** Every time an email arrives (especially replies on threads you sent), your custom handler function runs automatically - you can do anything you want with that email!
