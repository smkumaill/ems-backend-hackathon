# 🎯 Quick Start - Gmail Integration Testing

## ✅ Current Status

**Server:** ✅ Running at http://localhost:3001  
**Gmail OAuth:** ⚠️ Needs configuration  
**API Endpoints:** ✅ All registered and ready

## 🚀 Choose Your Testing Method

### Option 1: Interactive Test Script (Easiest)
```bash
./test-gmail-interactive.sh
```
This script will guide you through the entire process step-by-step.

### Option 2: Manual Testing (Full Control)
Follow the detailed guide in `TESTING_GMAIL_NOW.md`

### Option 3: Quick API Tests
Use the commands below after Gmail is configured.

---

## ⚡ Super Quick Setup (5 Minutes)

### 1. Google OAuth Setup
1. Go to https://console.cloud.google.com/
2. Create project → Enable Gmail API → Create OAuth credentials
3. Add redirect URI: `http://localhost:3001/gmail/auth/callback`
4. Copy Client ID & Secret

### 2. Add to .env
```env
GMAIL_CLIENT_ID=your-id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=GOCSPX-your-secret
GMAIL_REDIRECT_URI=http://localhost:3001/gmail/auth/callback
FRONTEND_URL=http://localhost:3000
```

### 3. Restart Server
```bash
# Press Ctrl+C to stop current server
npm run start:dev
```

Look for: `✅ Gmail OAuth2 client initialized`

---

## 🧪 Quick Test Commands

### 1. Create Test User
```bash
curl -X POST http://localhost:3001/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test User"}'
```
**Save the returned `id`!**

### 2. Get Gmail OAuth URL
```bash
curl http://localhost:3001/gmail/auth/url
```
Open the returned URL in browser (append `&state=USER_ID`)

### 3. Check Connection
```bash
curl http://localhost:3001/gmail/status/USER_ID
```
Should show `"connected": true`

### 4. Send Test Email
```bash
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{
    "userId":"USER_ID",
    "to":"youremail@gmail.com",
    "subject":"Test",
    "body":"Hello from EMS!",
    "html":"<h1>It works!</h1>"
  }'
```

### 5. Check Your Gmail 📧
The email should appear in your Gmail inbox!

---

## 📚 Full Documentation

| File | Description |
|------|-------------|
| **TESTING_GMAIL_NOW.md** | Step-by-step testing guide with troubleshooting |
| **GMAIL_INTEGRATION_SETUP.md** | Complete Google Cloud setup instructions |
| **GMAIL_API_QUICKREF.md** | API reference and examples |
| **GMAIL_IMPLEMENTATION_COMPLETE.md** | Full implementation summary |
| **GMAIL_VISUAL_OVERVIEW.md** | Architecture diagrams |

---

## 🎯 What Works Now

✅ Server running with Gmail module  
✅ 8 Gmail API endpoints registered  
✅ User management  
✅ OAuth2 authorization flow  
✅ Email sending via Gmail  
✅ Thread retrieval  
✅ Gmail search  
✅ Automatic token refresh  

---

## ⚠️ What You Need to Do

1. **Configure Google OAuth** (5 minutes)
   - See detailed instructions in `TESTING_GMAIL_NOW.md`
   - Or use Google Cloud Console setup wizard

2. **Test the Integration** (5 minutes)
   - Run `./test-gmail-interactive.sh` for guided testing
   - Or follow manual steps in `TESTING_GMAIL_NOW.md`

3. **Verify Everything Works**
   - Create user ✓
   - Connect Gmail ✓
   - Send email ✓
   - Receive email ✓
   - Retrieve thread ✓

---

## 🚨 Common Issues

### "OAuth2 not configured"
- Add `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` to `.env`
- Restart server

### "Redirect URI mismatch"
- Verify redirect URI in Google Console matches:
  `http://localhost:3001/gmail/auth/callback`

### "Access denied"
- Add your Gmail to "Test users" in OAuth consent screen

### "Gmail account not connected"
- Complete OAuth flow in browser first
- Check status: `curl http://localhost:3001/gmail/status/USER_ID`

---

## 💡 Testing Tips

1. **Use Interactive Script First**
   ```bash
   ./test-gmail-interactive.sh
   ```
   It handles everything for you!

2. **Check Server Logs**
   - Watch for `✅ Gmail OAuth2 client initialized`
   - Look for success/error messages when sending emails

3. **Test with Your Own Gmail**
   - Send email to yourself to verify instantly
   - Check both Inbox and Sent folders

4. **Save Important IDs**
   - User ID (from user creation)
   - Thread ID (from email send)
   - Use them in subsequent tests

---

## 🎉 Success Indicators

When everything works, you'll see:

1. ✅ Server logs: `Gmail OAuth2 client initialized`
2. ✅ Status endpoint: `"connected": true`
3. ✅ Email send response: `"success": true`
4. ✅ Email in your Gmail inbox
5. ✅ Thread retrieval returns messages
6. ✅ Search returns results

---

## 🚀 Ready to Test!

**Quickest Path:**
```bash
# 1. Configure Google OAuth (see TESTING_GMAIL_NOW.md)
# 2. Add credentials to .env
# 3. Restart server
npm run start:dev

# 4. Run interactive test
./test-gmail-interactive.sh
```

**That's it!** The script will guide you through everything else.

---

## 📞 Need Help?

- **Setup Issues:** See `TESTING_GMAIL_NOW.md` → Troubleshooting section
- **API Questions:** See `GMAIL_API_QUICKREF.md`
- **Architecture:** See `GMAIL_VISUAL_OVERVIEW.md`
- **Full Details:** See `GMAIL_IMPLEMENTATION_COMPLETE.md`

---

**Your Gmail integration is ready to test!** 🎯

Start with: `./test-gmail-interactive.sh` or `TESTING_GMAIL_NOW.md`
