# 🔧 Gmail OAuth Fix - User ID State Parameter

## ✅ Issue Fixed

**Problem:** Getting error `{"message":"Missing code or userId (state parameter)","error":"Bad Request","statusCode":400}` during Gmail OAuth

**Root Cause:** The OAuth callback wasn't receiving the `userId` because:
1. The `state` parameter wasn't being passed through OAuth flow properly
2. The OAuth URL was being generated **without** the userId parameter

**Solution:** 
1. Updated code to use OAuth `state` parameter to pass userId through Google's OAuth flow
2. Made `userId` **REQUIRED** when getting OAuth URL to prevent missing state parameter

**IMPORTANT:** You **MUST** include `?userId=YOUR_USER_ID` when calling `/gmail/auth/url` endpoint!

---

## 🚨 Common Mistake

**If you see this error:**
```json
{"message":"Missing code or userId (state parameter)","error":"Bad Request","statusCode":400}
```

**And your callback URL looks like this:**
```
http://localhost:3001/gmail/auth/callback?code=...&scope=...
```

**Notice: NO `state=` parameter!**

**Cause:** You called `/gmail/auth/url` **WITHOUT** the `userId` parameter.

**Solution:** You MUST call it like this:
```bash
curl "http://localhost:3001/gmail/auth/url?userId=YOUR_USER_ID"
```

NOT like this:
```bash
curl "http://localhost:3001/gmail/auth/url"  # ❌ WRONG! Will fail!
```

---

## 🔄 Changes Made

### 1. Updated `gmail.service.ts`
- `getAuthUrl()` now accepts optional `userId` parameter
- Passes `userId` as `state` in OAuth URL
- Google will return this `state` parameter in the callback

### 2. Updated `gmail.controller.ts`
- `/gmail/auth/url` now accepts optional `userId` query parameter
- `/gmail/auth/callback` now reads `state` parameter instead of `userId`
- Added logging to help debug OAuth flow

---

## 🚀 How to Test Now

### Step 1: Restart Server (IMPORTANT)
```bash
npm run start:dev
```

Wait for: `✅ Gmail OAuth2 client initialized`

### Step 2: Create a Test User
```bash
curl -X POST http://localhost:3001/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test User"}'
```

**Save the user ID from the response!**

### Step 3: Get OAuth URL with User ID ⚠️ REQUIRED
```bash
# YOU MUST INCLUDE userId PARAMETER!
# Replace YOUR_USER_ID with the actual user ID from Step 2
curl "http://localhost:3001/gmail/auth/url?userId=YOUR_USER_ID"
```

**⚠️ CRITICAL:** Do NOT call `/gmail/auth/url` without the `userId` parameter! It will fail.

**Example:**
```bash
curl "http://localhost:3001/gmail/auth/url?userId=123e4567-e89b-12d3-a456-426614174000"
```

**Response:**
```json
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?...&state=123e4567-e89b-12d3-a456-426614174000"
}
```

Notice the `state=YOUR_USER_ID` at the end!

### Step 4: Open URL in Browser
1. **Copy the entire `authUrl` from the response**
2. **Paste it in your browser**
3. **Sign in with Gmail**
4. **Grant permissions**
5. **Click "Allow"**

### Step 5: Callback Should Work Now! ✅

Google will redirect to:
```
http://localhost:3001/gmail/auth/callback?code=...&state=YOUR_USER_ID
```

The server will:
1. Read the `code` parameter
2. Read the `state` parameter (which contains your userId)
3. Exchange code for tokens
4. Save tokens to database
5. Redirect to frontend success page

---

## 📊 What Changed in the Flow

### Before (Broken):
```
1. GET /gmail/auth/url
   → Returns OAuth URL without state
   
2. User authorizes in browser
   
3. Google redirects: /gmail/auth/callback?code=ABC
   ❌ Missing userId → Error!
```

### After (Fixed):
```
1. GET /gmail/auth/url?userId=123
   → Returns OAuth URL with state=123
   
2. User authorizes in browser
   
3. Google redirects: /gmail/auth/callback?code=ABC&state=123
   ✅ Has userId in state parameter → Success!
```

---

## 🧪 Complete Test Script

```bash
# 1. Start server
npm run start:dev

# 2. Create user
USER_RESPONSE=$(curl -s -X POST http://localhost:3001/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test User"}')

# 3. Extract user ID
USER_ID=$(echo $USER_RESPONSE | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
echo "User ID: $USER_ID"

# 4. Get OAuth URL with user ID
AUTH_RESPONSE=$(curl -s "http://localhost:3001/gmail/auth/url?userId=$USER_ID")
AUTH_URL=$(echo $AUTH_RESPONSE | grep -o '"authUrl":"[^"]*"' | cut -d'"' -f4)

# 5. Print URL to open
echo ""
echo "Open this URL in your browser:"
echo "$AUTH_URL"
echo ""

# 6. After authorization, check status
echo "After completing OAuth in browser, run:"
echo "curl http://localhost:3001/gmail/status/$USER_ID"
```

---

## 🔍 Debugging

### Check Server Logs

When OAuth callback is triggered, you should see:
```
[Nest] LOG [GmailController] OAuth callback received - code: present, state (userId): 123e4567...
```

If you see `state (userId): missing`, the state parameter wasn't passed correctly.

### Verify OAuth URL Format

The OAuth URL should look like:
```
https://accounts.google.com/o/oauth2/v2/auth?
  access_type=offline&
  scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fgmail.send...&
  response_type=code&
  client_id=...&
  redirect_uri=http%3A%2F%2Flocalhost%3A3001%2Fgmail%2Fauth%2Fcallback&
  state=YOUR_USER_ID_HERE  ← This should be present!
```

---

## ✅ Success Indicators

After authorization, you should see:

1. **In server logs:**
   ```
   [Nest] LOG [GmailController] OAuth callback received - code: present, state (userId): present
   [Nest] LOG [GmailService] ✅ Gmail tokens obtained successfully
   [Nest] LOG [GmailService] ✅ Gmail account connected successfully
   ```

2. **Browser redirects to:**
   ```
   http://localhost:3000/gmail/success
   ```

3. **Status check shows:**
   ```bash
   curl http://localhost:3001/gmail/status/USER_ID
   ```
   ```json
   {
     "connected": true,
     "email": "youremail@gmail.com",
     "tokenExpiry": "2025-10-09T..."
   }
   ```

---

## 🎯 Alternative: Manual Connect Endpoint

If you prefer not to use the callback flow, you can also use the manual connect endpoint:

```bash
# 1. Get OAuth URL WITHOUT userId
curl http://localhost:3001/gmail/auth/url

# 2. Open URL in browser, authorize, and copy the code from the redirect URL

# 3. Manually connect with the code
curl -X POST http://localhost:3001/gmail/connect \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "YOUR_USER_ID",
    "authCode": "CODE_FROM_GOOGLE"
  }'
```

---

## 📝 Summary

**What was broken:** userId wasn't being passed through OAuth flow  
**What was fixed:** Using OAuth `state` parameter to pass userId  
**How to use now:** Include `userId` in the `/gmail/auth/url` request  

**Next step:** Restart server and test! 🚀
