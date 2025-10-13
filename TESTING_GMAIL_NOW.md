# 🧪 Gmail Integration - Live Testing Guide

## ✅ Server Status: RUNNING

Your server is live at: **http://localhost:3001**
Swagger docs: **http://localhost:3001/api**

### Current Status:
```
[Nest] LOG [GmailService] ⚠️  Gmail OAuth2 not configured
[Nest] WARN [GmailService]    Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .env
```

**This is expected!** We need to configure Google OAuth credentials first.

---

## 🎯 Testing Steps

### Step 1: Configure Google OAuth (5 minutes)

#### A. Create Google Cloud Project

1. Go to: https://console.cloud.google.com/
2. Click "Select a project" → "New Project"
3. Name: "EMS Gmail Integration"
4. Click "Create"

#### B. Enable Gmail API

1. In the project, go to "APIs & Services" → "Library"
2. Search for "Gmail API"
3. Click on it and press "Enable"
4. Wait for it to activate (~30 seconds)

#### C. Configure OAuth Consent Screen

1. Go to "APIs & Services" → "OAuth consent screen"
2. Select **"External"** user type
3. Click "Create"
4. Fill in required fields:
   - **App name**: EMS - Event Management System
   - **User support email**: Your email
   - **Developer contact**: Your email
5. Click "Save and Continue"
6. **Scopes** page: Click "Add or Remove Scopes"
   - Search and add these 3 scopes:
     - ✅ `https://www.googleapis.com/auth/gmail.send`
     - ✅ `https://www.googleapis.com/auth/gmail.readonly`
     - ✅ `https://www.googleapis.com/auth/gmail.modify`
   - Click "Update" then "Save and Continue"
7. **Test users** page: Click "Add Users"
   - Add your Gmail address (the one you'll test with)
   - Click "Add" then "Save and Continue"
8. Click "Back to Dashboard"

#### D. Create OAuth Credentials

1. Go to "APIs & Services" → "Credentials"
2. Click "Create Credentials" → "OAuth client ID"
3. Application type: **"Web application"**
4. Name: "EMS Backend"
5. **Authorized redirect URIs**: Click "Add URI"
   - Add: `http://localhost:3001/gmail/auth/callback`
6. Click "Create"
7. **IMPORTANT:** A popup shows your credentials:
   - **Copy the Client ID** (ends with `.apps.googleusercontent.com`)
   - **Copy the Client Secret** (starts with `GOCSPX-`)
   - Click "OK"

#### E. Add to .env File

```bash
# Add these lines to your .env file:
GMAIL_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=GOCSPX-your-client-secret-here
GMAIL_REDIRECT_URI=http://localhost:3001/gmail/auth/callback
FRONTEND_URL=http://localhost:3000
```

**Example:**
```env
GMAIL_CLIENT_ID=123456789-abc123xyz456.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=GOCSPX-a1b2c3d4e5f6g7h8i9j0
GMAIL_REDIRECT_URI=http://localhost:3001/gmail/auth/callback
FRONTEND_URL=http://localhost:3000
```

#### F. Restart the Server

In your terminal, press `Ctrl+C` to stop the server, then:
```bash
npm run start:dev
```

You should now see:
```
✅ Gmail OAuth2 client initialized
```

---

### Step 2: Test Basic API (1 minute)

#### A. Check Server Health
```bash
curl http://localhost:3001
```
**Expected:** `Hello World!`

#### B. Create a Test User
```bash
curl -X POST http://localhost:3001/users \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "name": "Test User"
  }'
```

**Expected Response:**
```json
{
  "id": "some-uuid",
  "email": "test@example.com",
  "name": "Test User",
  "gmailConnected": false,
  "gmailEmail": null,
  "createdAt": "2025-10-09T..."
}
```

**Save the `id` value - you'll need it!**

#### C. List All Users
```bash
curl http://localhost:3001/users
```

---

### Step 3: Connect Gmail Account (2 minutes)

#### A. Get OAuth URL
```bash
curl http://localhost:3001/gmail/auth/url
```

**Expected Response:**
```json
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?client_id=..."
}
```

#### B. Authorize in Browser

1. **Copy the `authUrl` from the response**
2. **Add your user ID to the URL:**
   ```
   PASTE_THE_URL_HERE&state=YOUR_USER_ID
   ```
3. **Open in browser**
4. **Sign in with your Gmail account**
5. **Review permissions and click "Continue"**
6. **Click "Allow"**

You'll be redirected to `http://localhost:3000/gmail/success`

If that page doesn't exist, check your server logs - you should see:
```
✅ Gmail tokens obtained successfully
✅ Gmail account connected successfully
```

#### C. Verify Connection
```bash
curl http://localhost:3001/gmail/status/YOUR_USER_ID
```

**Expected Response:**
```json
{
  "connected": true,
  "email": "youremail@gmail.com",
  "tokenExpiry": "2025-10-09T20:00:00.000Z"
}
```

**🎉 If you see `"connected": true`, Gmail is connected!**

---

### Step 4: Send Test Email (1 minute)

#### A. Send Email to Yourself
```bash
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "YOUR_USER_ID",
    "to": "youremail@gmail.com",
    "subject": "Test from EMS Gmail Integration",
    "body": "This is a plain text test email.",
    "html": "<h1>Success! 🎉</h1><p>Gmail integration is working!</p><p>This email was sent through the Gmail API from your EMS backend.</p>"
  }'
```

**Expected Response:**
```json
{
  "message": "Email sent successfully",
  "success": true,
  "messageId": "18c5f123abc456",
  "threadId": "18c5f123abc456"
}
```

#### B. Check Your Gmail Inbox

1. Open Gmail: https://mail.google.com
2. Look for the email (might be in Sent folder since you're sending to yourself)
3. **You should see your test email!** 📧

**Save the `threadId` for the next test**

---

### Step 5: Test Thread Retrieval (1 minute)

#### A. Get Email Thread
```bash
curl http://localhost:3001/gmail/thread/YOUR_USER_ID/YOUR_THREAD_ID
```

**Expected Response:**
```json
{
  "threadId": "18c5f123abc456",
  "messageCount": 1,
  "messages": [
    {
      "id": "msg123",
      "threadId": "18c5f123abc456",
      "subject": "Test from EMS Gmail Integration",
      "from": "Your Name <youremail@gmail.com>",
      "to": "youremail@gmail.com",
      "body": "Success! 🎉\n\nGmail integration is working!...",
      "snippet": "Success! Gmail integration is working!",
      "date": "2025-10-09T19:15:00.000Z"
    }
  ]
}
```

---

### Step 6: Test Gmail Search (1 minute)

#### A. Search for Recent Emails
```bash
curl "http://localhost:3001/gmail/search/YOUR_USER_ID?q=from:me&maxResults=5"
```

**Expected:** List of your recent sent emails

#### B. Search by Subject
```bash
curl "http://localhost:3001/gmail/search/YOUR_USER_ID?q=subject:Test&maxResults=10"
```

**Expected:** Emails with "Test" in subject

---

### Step 7: Test Reply to Email (Optional)

If you want to test replying to an email:

```bash
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "YOUR_USER_ID",
    "to": "youremail@gmail.com",
    "subject": "Re: Test from EMS Gmail Integration",
    "body": "This is a reply to the test email.",
    "threadId": "YOUR_THREAD_ID"
  }'
```

Then fetch the thread again to see both messages:
```bash
curl http://localhost:3001/gmail/thread/YOUR_USER_ID/YOUR_THREAD_ID
```

**Expected:** 2 messages in the thread

---

## 🎯 Complete Test Checklist

- [ ] Google Cloud project created
- [ ] Gmail API enabled
- [ ] OAuth consent screen configured
- [ ] Test user added
- [ ] OAuth credentials created
- [ ] Credentials added to .env
- [ ] Server restarted with Gmail configured
- [ ] User created via API
- [ ] Gmail OAuth URL obtained
- [ ] Gmail account connected in browser
- [ ] Connection verified via status endpoint
- [ ] Test email sent successfully
- [ ] Email received in Gmail
- [ ] Thread retrieved via API
- [ ] Gmail search working

---

## 🚨 Troubleshooting

### Issue: "OAuth2 not configured" after adding to .env

**Solution:**
```bash
# Stop server (Ctrl+C)
# Restart server
npm run start:dev

# Verify it loaded
# You should see: ✅ Gmail OAuth2 client initialized
```

### Issue: "Redirect URI mismatch"

**Solution:**
1. Go to Google Cloud Console
2. APIs & Services → Credentials
3. Click on your OAuth client
4. Under "Authorized redirect URIs", verify you have:
   `http://localhost:3001/gmail/auth/callback`
5. Save and try again

### Issue: "Access denied" or "Access blocked"

**Solution:**
1. Make sure your email is added to Test Users
2. Go to OAuth consent screen
3. Add your email under "Test users"
4. Try authorization again

### Issue: "Gmail account not connected" when sending email

**Solution:**
```bash
# Check connection status
curl http://localhost:3001/gmail/status/YOUR_USER_ID

# If not connected, go through OAuth flow again
curl http://localhost:3001/gmail/auth/url
# Then open the URL in browser
```

### Issue: Email not received

**Check:**
1. Spam/Junk folder
2. Sent folder (if sending to yourself)
3. Check server logs for errors
4. Verify `"success": true` in API response

---

## 🎉 Success Criteria

If all these work, your Gmail integration is **100% functional**:

- ✅ Server starts with "Gmail OAuth2 client initialized"
- ✅ Can create users
- ✅ OAuth URL is generated
- ✅ Browser authorization succeeds
- ✅ Status shows "connected": true
- ✅ Email sends successfully (returns messageId and threadId)
- ✅ Email appears in Gmail
- ✅ Thread retrieval works
- ✅ Search returns results

---

## 📖 Next Steps

Once testing is complete:

1. **Frontend Integration**
   - Add "Connect Gmail" button
   - Display connection status
   - Show email threads in UI

2. **Production Deployment**
   - Publish OAuth consent screen
   - Add production redirect URIs
   - Enable HTTPS
   - Update environment variables

3. **Advanced Features**
   - Automatic reply detection
   - Email templates
   - Bulk sending with rate limiting
   - Analytics and tracking

---

## 📞 Quick Commands Reference

```bash
# Create user
curl -X POST http://localhost:3001/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test"}'

# Get OAuth URL
curl http://localhost:3001/gmail/auth/url

# Check status
curl http://localhost:3001/gmail/status/USER_ID

# Send email
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{"userId":"USER_ID","to":"email@example.com","subject":"Test","body":"Hello"}'

# Get thread
curl http://localhost:3001/gmail/thread/USER_ID/THREAD_ID

# Search
curl "http://localhost:3001/gmail/search/USER_ID?q=from:me&maxResults=5"

# Disconnect
curl -X DELETE http://localhost:3001/gmail/disconnect/USER_ID
```

---

**Ready to test!** Start with Step 1 to configure Google OAuth credentials. 🚀
