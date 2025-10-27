# Gmail Webhooks - Automatic Setup

## Overview
Gmail webhooks (push notifications) are now **automatically configured** when a user connects their Gmail account. No manual script execution is required for hosting/production environments.

## Previous vs New Approach

### ❌ Old Approach (Manual Script)
```bash
# Had to run manually for each deployment
./test_files/setup-gmail-webhooks.sh
```

**Problems**:
- Required manual intervention
- Error-prone for hosting environments
- Difficult to manage for multiple users
- Not suitable for production

### ✅ New Approach (Automatic)
```typescript
// Webhooks automatically configured when user connects Gmail
POST /gmail/me/connect
// ↓
// 1. Exchanges OAuth code for tokens
// 2. Saves tokens to database
// 3. Automatically sets up Gmail webhooks ✨
// 4. Returns success with webhook status
```

**Benefits**:
- Zero manual intervention
- Production-ready
- Automatic renewal
- Per-user configuration
- Graceful error handling

## How It Works

### 1. Initial Connection Flow

```mermaid
sequenceDiagram
    Frontend->>+Backend: POST /gmail/me/auth/url
    Backend->>-Frontend: { authUrl: "https://accounts.google.com/..." }
    Frontend->>Google: Redirect user to authUrl
    Google->>Backend: GET /gmail/auth/callback?code=xxx&state=userId
    Backend->>Google: Exchange code for tokens
    Google->>Backend: { access_token, refresh_token, ... }
    Backend->>Database: Save tokens + gmailConnected=true
    Backend->>Backend: setupWebhooksForUser(userId)
    Backend->>Google: gmail.users.watch({ topicName, ... })
    Google->>Backend: { historyId, expiration }
    Backend->>Database: Save historyId + watchExpiration
    Backend->>Frontend: Redirect to /gmail/success
```

### 2. Automatic Renewal

Webhooks are automatically renewed in two scenarios:

#### A. During Regular API Calls
```typescript
// Every time an email is sent or Gmail API is accessed:
async getGmailClient(userId: string) {
  // 1. Get user tokens
  // 2. Refresh token if expired
  // 3. Check webhook expiration
  await checkAndRenewWebhooks(userId);  // ← Automatic check
  // 4. Return Gmail client
}
```

#### B. Proactive Renewal (24h threshold)
```typescript
// Checks if webhooks expire within 24 hours
if (hoursUntilExpiration < 24) {
  logger.log('🔄 Webhook expires soon, renewing...');
  await setupWebhooksForUser(userId);
}
```

## Configuration

### Required Environment Variables

```env
# Google Cloud Project (REQUIRED for webhooks)
GOOGLE_CLOUD_PROJECT_ID=your-project-id

# Gmail OAuth (already required)
GMAIL_CLIENT_ID=your-client-id
GMAIL_CLIENT_SECRET=your-client-secret
GMAIL_REDIRECT_URI=http://localhost:3000/gmail/auth/callback

# Pub/Sub Topic (optional, defaults to 'gmail-notifications')
GMAIL_PUBSUB_TOPIC=gmail-notifications
```

### Google Cloud Setup (One-Time)

**Prerequisites**: 
1. Enable Gmail API in Google Cloud Console
2. Enable Cloud Pub/Sub API
3. Create Pub/Sub topic: `gmail-notifications`
4. Grant Gmail permission to publish:
   ```bash
   gcloud pubsub topics add-iam-policy-binding gmail-notifications \
     --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
     --role=roles/pubsub.publisher
   ```

**Note**: These steps only need to be done ONCE per Google Cloud project, not per user.

## API Endpoints

### User Endpoints (Protected with JWT)

#### 1. Get Auth URL
```http
GET /gmail/me/auth/url
Authorization: Bearer <jwt-token>

Response:
{
  "authUrl": "https://accounts.google.com/o/oauth2/auth?..."
}
```

#### 2. Connect Gmail (Callback)
```http
GET /gmail/auth/callback?code=xxx&state=userId

# Automatically:
# - Exchanges code for tokens
# - Saves to database
# - Sets up webhooks ✅
# - Redirects to frontend
```

#### 3. Check Webhook Status
```http
GET /gmail/me/webhooks/status
Authorization: Bearer <jwt-token>

Response:
{
  "enabled": true,
  "historyId": "12345",
  "expiration": "2025-11-02T10:30:00.000Z",
  "hoursUntilExpiration": 156.5,
  "needsRenewal": false,
  "message": "Webhook watch is active"
}
```

#### 4. Manually Setup/Renew Webhooks
```http
POST /gmail/me/webhooks/setup
Authorization: Bearer <jwt-token>

Response:
{
  "success": true,
  "message": "Gmail webhooks configured successfully"
}
```

#### 5. Get Gmail Status
```http
GET /gmail/me/status
Authorization: Bearer <jwt-token>

Response:
{
  "connected": true,
  "email": "user@gmail.com",
  "tokenExpiry": "2025-11-01T10:00:00.000Z",
  "webhooksEnabled": true,
  "webhooksExpiry": "2025-11-08T10:00:00.000Z"
}
```

## Database Schema

### User Table (Extended)
```prisma
model User {
  // ... existing fields ...
  
  // Gmail OAuth
  gmailConnected     Boolean?  @default(false)
  gmailAccessToken   String?
  gmailRefreshToken  String?
  gmailTokenExpiry   DateTime?
  gmailEmail         String?
  
  // Webhook Configuration
  gmailHistoryId        String?   // Last processed history ID
  gmailWatchExpiration  DateTime? // When webhook expires
}
```

## Error Handling

### Graceful Degradation

If webhook setup fails, **Gmail connection still succeeds**:

```typescript
try {
  await setupWebhooksForUser(userId);
  return { success: true, email, webhooksEnabled: true };
} catch (error) {
  logger.error('Failed to set up webhooks (continuing anyway)');
  return { success: true, email, webhooksEnabled: false };
}
```

**Result**: User can still send emails, but won't receive push notifications for replies.

### Common Issues & Solutions

#### Issue: `GOOGLE_CLOUD_PROJECT_ID not configured`
```
⚠️  GOOGLE_CLOUD_PROJECT_ID not configured - skipping webhook setup
   Add GOOGLE_CLOUD_PROJECT_ID to .env to enable push notifications
```
**Solution**: Add `GOOGLE_CLOUD_PROJECT_ID=your-project-id` to `.env`

#### Issue: `Permission denied on Pub/Sub topic`
```
❌ Failed to set up webhooks: Permission 'pubsub.topics.publish' denied
```
**Solution**: Grant Gmail permission to publish:
```bash
gcloud pubsub topics add-iam-policy-binding gmail-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher
```

#### Issue: `Topic not found`
```
❌ Failed to set up webhooks: Topic not found
```
**Solution**: Create the Pub/Sub topic:
```bash
gcloud pubsub topics create gmail-notifications
```

## Monitoring & Maintenance

### Check All Users' Webhook Status

You can create an admin endpoint or cron job:

```typescript
// Example: Check all users and renew if needed
async function checkAllWebhooks() {
  const users = await prisma.user.findMany({
    where: { gmailConnected: true },
    select: { id: true, gmailWatchExpiration: true },
  });

  for (const user of users) {
    if (!user.gmailWatchExpiration) {
      await gmailService.renewWebhooks(user.id);
      continue;
    }

    const hoursLeft = (user.gmailWatchExpiration.getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursLeft < 24) {
      await gmailService.renewWebhooks(user.id);
    }
  }
}
```

### Webhook Expiration Timeline

```
Day 0:    User connects Gmail → Webhooks enabled
          └─ Expiration: 7 days from now

Day 6.5:  Automatic check detects expiration < 24h
          └─ Webhooks automatically renewed
          └─ New expiration: 7 days from renewal

Day 13.5: Automatic check detects expiration < 24h
          └─ Webhooks automatically renewed
          └─ Continues indefinitely...
```

### Logs to Monitor

```
✅ Gmail webhooks enabled successfully
   History ID: 12345
   Expires: 2025-11-08T10:00:00.000Z
   Topic: projects/your-project/topics/gmail-notifications

🔄 Webhook expires in 23.5 hours, renewing...
✅ Gmail webhooks enabled successfully

⚠️  No webhook watch found for user xxx, setting up now...
✅ Gmail webhooks enabled successfully
```

## Testing

### 1. Test Connection Flow
```bash
# 1. Get auth URL
curl -X GET "http://localhost:3000/gmail/me/auth/url" \
  -H "Authorization: Bearer <jwt-token>"

# 2. Open authUrl in browser and authorize

# 3. Check status
curl -X GET "http://localhost:3000/gmail/me/webhooks/status" \
  -H "Authorization: Bearer <jwt-token>"
```

### 2. Test Webhook Renewal
```bash
# Manually trigger renewal
curl -X POST "http://localhost:3000/gmail/me/webhooks/setup" \
  -H "Authorization: Bearer <jwt-token>"
```

### 3. Test Email Reception
```bash
# 1. Send test email to your connected Gmail
# 2. Wait for webhook notification (< 10 seconds)
# 3. Check logs for:
#    "📧 Processing new email notification..."
#    "✅ Email processed successfully"
```

## Migration from Manual Script

If you're upgrading from the manual script approach:

### Step 1: Update Environment
Add to `.env`:
```env
GOOGLE_CLOUD_PROJECT_ID=your-project-id
```

### Step 2: Existing Users
For users who already connected Gmail:

**Option A: Automatic (Recommended)**
- Do nothing! Webhooks will be set up automatically on next Gmail API call

**Option B: Force Setup**
```bash
# Call setup endpoint for each user
curl -X POST "http://localhost:3000/gmail/me/webhooks/setup" \
  -H "Authorization: Bearer <user-jwt>"
```

### Step 3: Remove Old Script
The setup script is no longer needed:
```bash
# Optional: Archive for reference
mv test_files/setup-gmail-webhooks.sh test_files/archive/
```

## Production Deployment

### Hosting Checklist

- [ ] Set `GOOGLE_CLOUD_PROJECT_ID` in environment variables
- [ ] Ensure `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` are set
- [ ] Update `GMAIL_REDIRECT_URI` to production URL
- [ ] Verify Pub/Sub topic exists in Google Cloud
- [ ] Verify Gmail API has publish permission
- [ ] Test connection flow in production
- [ ] Monitor logs for webhook setup messages
- [ ] Set up optional cron job for webhook monitoring

### Recommended Monitoring

```typescript
// Create a cron job to check webhook health
@Cron('0 */6 * * *') // Every 6 hours
async monitorWebhooks() {
  const users = await this.prisma.user.findMany({
    where: { gmailConnected: true },
  });

  for (const user of users) {
    const status = await this.checkWebhookStatus(user.id);
    
    if (!status.enabled) {
      this.logger.warn(`User ${user.id} webhooks disabled, attempting setup...`);
      await this.gmailService.renewWebhooks(user.id);
    } else if (status.needsRenewal) {
      this.logger.log(`User ${user.id} webhooks expiring soon, renewing...`);
      await this.gmailService.renewWebhooks(user.id);
    }
  }
}
```

## Security Considerations

### 1. Webhook Endpoint Security
The webhook endpoint (`/gmail/webhook`) should:
- Validate requests come from Google
- Check message signatures if possible
- Rate limit incoming requests
- Log all webhook activities

### 2. Token Storage
- Access tokens stored encrypted in database
- Refresh tokens stored encrypted
- Never expose tokens in API responses
- Automatic token rotation on refresh

### 3. User Privacy
- Each user has isolated webhook configuration
- History IDs prevent message duplication
- Users can disconnect anytime
- Webhooks automatically disabled on disconnect

## Troubleshooting

### Webhooks Not Working?

1. **Check Status**:
   ```bash
   curl -X GET "http://localhost:3000/gmail/me/webhooks/status" \
     -H "Authorization: Bearer <jwt>"
   ```

2. **Check Logs**:
   ```
   ✅ Gmail webhooks enabled successfully  # Good
   ⚠️  GOOGLE_CLOUD_PROJECT_ID not configured  # Missing config
   ❌ Failed to set up webhooks  # Check error message
   ```

3. **Manual Setup**:
   ```bash
   curl -X POST "http://localhost:3000/gmail/me/webhooks/setup" \
     -H "Authorization: Bearer <jwt>"
   ```

4. **Verify Google Cloud**:
   - Pub/Sub API enabled?
   - Topic exists?
   - Gmail has publish permission?

### Still Having Issues?

Check these endpoints return expected results:
- `/gmail/me/status` - Gmail connected?
- `/gmail/me/webhooks/status` - Webhooks enabled?
- Server logs - Any error messages?

## Summary

✅ **Automatic Setup**: Webhooks configured on Gmail connection
✅ **Automatic Renewal**: Checks every API call, renews if < 24h
✅ **Production Ready**: No manual scripts needed
✅ **Graceful Errors**: Connection works even if webhooks fail
✅ **Per-User**: Each user has isolated webhook configuration
✅ **Monitoring**: Built-in status checks and renewal logic

**Result**: Zero-maintenance webhook configuration for production hosting! 🚀
