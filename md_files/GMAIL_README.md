# 📧 Gmail Integration - Start Here

## 🎯 What You Have

Your EMS system now supports **Gmail OAuth2 integration** so users can:
- ✅ Link their Gmail accounts
- ✅ Send emails through their own Gmail
- ✅ Retrieve email threads and replies
- ✅ Track all email communications

## 🚀 Quick Start (3 Steps)

### Step 1: Get Google Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create project → Enable Gmail API → Create OAuth credentials
3. Add redirect URI: `http://localhost:3001/gmail/auth/callback`
4. Copy Client ID and Client Secret

**Detailed instructions:** [GMAIL_INTEGRATION_SETUP.md](./GMAIL_INTEGRATION_SETUP.md)

### Step 2: Configure .env

```bash
# Add to your .env file
GMAIL_CLIENT_ID=your-id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your-secret
GMAIL_REDIRECT_URI=http://localhost:3001/gmail/auth/callback
FRONTEND_URL=http://localhost:3000
```

See: [.env.gmail.example](./.env.gmail.example)

### Step 3: Start & Test

```bash
# Start server
npm run start:dev

# Run tests
./test-gmail-integration.sh
```

## 📖 Documentation

| Document | Purpose |
|----------|---------|
| **[GMAIL_IMPLEMENTATION_COMPLETE.md](./GMAIL_IMPLEMENTATION_COMPLETE.md)** | 📋 Complete implementation summary |
| **[GMAIL_INTEGRATION_SETUP.md](./GMAIL_INTEGRATION_SETUP.md)** | 🔧 Detailed setup guide (700+ lines) |
| **[GMAIL_API_QUICKREF.md](./GMAIL_API_QUICKREF.md)** | ⚡ Quick API reference |
| **[.env.gmail.example](./.env.gmail.example)** | 🔑 Configuration template |

## 🎯 API Endpoints

### Connect Gmail
```bash
GET /gmail/auth/url          # Get OAuth URL
GET /gmail/auth/callback     # OAuth callback (auto)
GET /gmail/status/:userId    # Check connection status
DELETE /gmail/disconnect/:userId  # Disconnect
```

### Send/Receive Emails
```bash
POST /gmail/send                        # Send email
GET /gmail/thread/:userId/:threadId     # Get thread
GET /gmail/search/:userId?q=query       # Search emails
```

### User Management
```bash
POST /users      # Create user
GET /users       # List users
GET /users/:id   # Get user
```

## 💻 Example Usage

### 1. Connect Gmail
```bash
# Get OAuth URL
curl http://localhost:3001/gmail/auth/url

# Open returned URL in browser and authorize
```

### 2. Send Email
```bash
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-id",
    "to": "vendor@example.com",
    "subject": "Event Inquiry",
    "body": "Hello, interested in your services..."
  }'
```

### 3. Get Thread
```bash
curl http://localhost:3001/gmail/thread/user-id/thread-id
```

## 🔍 Gmail Search Examples

```bash
# Emails from vendor
curl "http://localhost:3001/gmail/search/user-id?q=from:vendor@example.com"

# Unread emails
curl "http://localhost:3001/gmail/search/user-id?q=is:unread"

# Date range
curl "http://localhost:3001/gmail/search/user-id?q=after:2025/10/01"
```

## 🏗️ Architecture

```
User Gmail Account
       ↓
   OAuth2 Flow
       ↓
EMS Backend (Your App)
       ↓
Gmail API (Google)
       ↓
Send/Receive Emails
```

## 📊 Database

New tables and fields:
- `users` table with Gmail OAuth fields
- `emails.gmailMessageId` - Message tracking
- `emails.gmailThreadId` - Thread tracking

## 🔒 Security

- ✅ OAuth2 with refresh tokens
- ✅ Automatic token refresh
- ✅ Encrypted storage
- ✅ Per-user isolation
- ✅ Minimal scopes

## 🧪 Testing

```bash
# Automated test suite
./test-gmail-integration.sh

# Manual testing
npm run start:dev
# Then follow test commands
```

## 🚨 Common Issues

| Issue | Fix |
|-------|-----|
| "OAuth2 not configured" | Add credentials to .env |
| "Redirect URI mismatch" | Update in Google Console |
| "Access denied" | Add to test users |

Full troubleshooting: [GMAIL_INTEGRATION_SETUP.md](./GMAIL_INTEGRATION_SETUP.md#-troubleshooting)

## ✅ What's Included

- ✅ Complete Gmail service (500+ lines)
- ✅ RESTful API endpoints
- ✅ User management
- ✅ Automatic token refresh
- ✅ Email threading support
- ✅ Search functionality
- ✅ Comprehensive docs (1000+ lines)
- ✅ Test scripts
- ✅ Production-ready

## 🎓 Next Steps

1. **Setup** - Configure Google OAuth credentials
2. **Test** - Run test script and verify
3. **Frontend** - Add "Connect Gmail" button
4. **Deploy** - Add production redirect URIs

## 📞 Need Help?

1. Check [GMAIL_INTEGRATION_SETUP.md](./GMAIL_INTEGRATION_SETUP.md) for detailed setup
2. See [GMAIL_API_QUICKREF.md](./GMAIL_API_QUICKREF.md) for API examples
3. Read [GMAIL_IMPLEMENTATION_COMPLETE.md](./GMAIL_IMPLEMENTATION_COMPLETE.md) for full details

---

**Your Gmail integration is ready to use!** 🚀

Start with: `npm run start:dev` and `./test-gmail-integration.sh`
