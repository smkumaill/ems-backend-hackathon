# Gmail Webhooks - Quick Reference

## 🚀 Quick Start (Updated - Now Automatic!)

### For Development
```env
# Add to .env
GOOGLE_CLOUD_PROJECT_ID=your-project-id
```

### For Production
```env
# Add to hosting environment variables
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GMAIL_CLIENT_ID=your-client-id
GMAIL_CLIENT_SECRET=your-client-secret
GMAIL_REDIRECT_URI=https://yourdomain.com/gmail/auth/callback
```

## 📡 Key Endpoints

### Check Webhook Status (NEW)
```http
GET /gmail/me/webhooks/status
Authorization: Bearer <jwt-token>
```

### Force Webhook Setup (NEW)
```http
POST /gmail/me/webhooks/setup
Authorization: Bearer <jwt-token>
```

### Connect Gmail (Auto-setups webhooks!)
```http
GET /gmail/me/auth/url
→ Redirect user to authUrl
→ User authorizes
→ Webhooks auto-configured ✨
```

## 🔄 How It Works Now

```
User connects Gmail
        ↓
Webhooks auto-setup ✨
        ↓
Expires in ~7 days
        ↓
Auto-renewal at 24h ✨
        ↓
Zero maintenance! 🎉
```

## ✅ What's Automated (NEW)

- ✅ Webhook setup on Gmail connection
- ✅ Webhook renewal (< 24h expiration)
- ✅ Token refresh
- ✅ Error handling
- ✅ Status monitoring

## ⚠️ Troubleshooting

### Webhooks Not Enabled?

1. Check environment variable:
   ```bash
   echo $GOOGLE_CLOUD_PROJECT_ID
   ```

2. Check status:
   ```http
   GET /gmail/me/webhooks/status
   ```

3. Manual setup:
   ```http
   POST /gmail/me/webhooks/setup
   ```

### Common Issues

**Issue**: `GOOGLE_CLOUD_PROJECT_ID not configured`
**Fix**: Add to .env file

**Issue**: `Topic not found`
**Fix**: `gcloud pubsub topics create gmail-notifications`

**Issue**: `Permission denied`
**Fix**: Grant Gmail publish permission (see full docs)

## � Response Examples

### Webhook Status (Healthy)
```json
{
  "enabled": true,
  "historyId": "12345",
  "expiration": "2025-11-02T10:30:00.000Z",
  "hoursUntilExpiration": 156.5,
  "needsRenewal": false,
  "message": "Webhook watch is active"
}
```

### Webhook Status (Needs Setup)
```json
{
  "enabled": false,
  "message": "Webhooks not configured",
  "recommendation": "Call POST /gmail/me/webhooks/setup"
}
```

## 🔗 Related Docs

- **Full Auto-Setup Guide**: `md_files/GMAIL_WEBHOOKS_AUTO_SETUP.md` ← NEW!
- Gmail Integration: `md_files/GMAIL_IMPLEMENTATION_COMPLETE.md`
- Email Placeholder Fix: `md_files/EMAIL_PLACEHOLDER_FIX.md`

## 💡 Pro Tips

1. **One-time Setup**: Google Cloud Pub/Sub config only needed once per project
2. **Automatic**: Webhooks renew automatically, no cron jobs needed ← NEW!
3. **Monitoring**: Check status endpoint for webhook health ← NEW!
4. **Graceful**: Gmail works even if webhooks fail
5. **Per-User**: Each user has isolated webhook configuration

## 🎯 Production Checklist

- [ ] `GOOGLE_CLOUD_PROJECT_ID` set in environment
- [ ] Pub/Sub topic created
- [ ] Gmail API publish permission granted
- [ ] Test connection flow
- [ ] Monitor logs for webhook setup messages
- [ ] Verify email reception works

---

**Status**: ✅ Production Ready (Fully Automated)
**Maintenance**: Zero (fully automated)
**Scalability**: Unlimited users
**Manual Scripts**: No longer needed!

## 🚀 Setup (5 minutes)

```bash
# 1. Run automated setup
./setup-gmail-webhooks.sh

# 2. Add to .env (script will show these)
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GMAIL_PUBSUB_TOPIC=gmail-notifications

# 3. Restart server
npm run start:dev
```

---

## 🎯 Enable Webhooks for User

```bash
# Step 1: Create user
curl -X POST http://localhost:3001/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test"}'
# → Copy USER_ID from response

# Step 2: Connect Gmail
curl "http://localhost:3001/gmail/auth/url?userId=USER_ID"
# → Open URL in browser and authorize

# Step 3: Enable webhooks
curl -X POST http://localhost:3001/gmail/webhook/enable/USER_ID
```

**Done!** Now when emails arrive, your handler runs automatically.

---

## 🔧 Custom Handler

**File:** `src/gmail/gmail-webhook.service.ts`  
**Method:** `executeCustomHandler()`

```typescript
private async executeCustomHandler(userId: string, message: any): Promise<void> {
  // message contains:
  // - id: Gmail message ID
  // - threadId: Gmail thread ID
  // - subject: Email subject
  // - from: Sender email
  // - to: Recipient email
  // - body: Email body
  // - date: When sent
  // - inReplyTo: If it's a reply
  
  // YOUR CODE HERE:
  if (message.inReplyTo) {
    // It's a reply! Do something
    await this.handleReply(message);
  }
  
  // Check if from vendor
  const vendor = await this.prisma.vendor.findFirst({
    where: { email: message.from }
  });
  
  if (vendor) {
    // Email from vendor! Do something
    await this.notifyEventPlanner(vendor, message);
  }
}
```

---

## 📊 What Happens Automatically

When email arrives:
1. ✅ Gmail notifies Google Pub/Sub
2. ✅ Pub/Sub posts to `/gmail/webhook`
3. ✅ Your backend processes notification
4. ✅ Finds new messages in history
5. ✅ Calls `executeCustomHandler()` **← YOUR CODE RUNS HERE**

---

## 🧪 Testing

### Test with Real Email
```bash
# Send email to user's connected Gmail
# Watch backend logs - you'll see:
[GmailWebhookService] 📧 Webhook received for: user@gmail.com
[GmailWebhookService] 📨 New message received!
[GmailWebhookService] 🎯 Executing custom handler
```

### Test Manually
```bash
curl -X POST http://localhost:3001/gmail/webhook/test/USER_ID
```

---

## 🔄 Watch Management

Watches expire after 7 days. Renew them:

```bash
# Manual renewal
curl -X POST http://localhost:3001/gmail/webhook/renew/USER_ID

# Or add auto-renewal cron job (recommended)
```

---

## 💡 Use Cases

**Reply Detection:**
```typescript
if (message.inReplyTo) {
  // Mark email as replied
  // Update task status
  // Notify event planner
}
```

**Vendor Email:**
```typescript
if (vendor) {
  // Log vendor communication
  // Extract pricing with AI
  // Update vendor comparison
}
```

**Urgent Keywords:**
```typescript
if (message.subject.includes('URGENT')) {
  // Send immediate notification
  // Escalate to manager
}
```

---

## 📚 Documentation

- **Full Guide:** `GMAIL_WEBHOOKS_GUIDE.md` (500+ lines)
- **Summary:** `GMAIL_WEBHOOKS_SUMMARY.md`
- **This File:** Quick reference

---

## ⚡ Key Endpoints

| Endpoint | Purpose |
|----------|---------|
| `POST /gmail/webhook/enable/:userId` | Enable webhooks |
| `POST /gmail/webhook/disable/:userId` | Disable webhooks |
| `POST /gmail/webhook/renew/:userId` | Renew watch |
| `POST /gmail/webhook` | Receive notifications (internal) |
| `POST /gmail/webhook/test/:userId` | Test handler (dev) |

---

## 🎯 Remember

**Every time an email arrives (especially replies), your `executeCustomHandler()` function runs automatically!**

Add your custom logic there to:
- Update database
- Send notifications  
- Trigger workflows
- Parse with AI
- Do anything you want!
