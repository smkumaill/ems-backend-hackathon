# 🚀 Gmail Webhooks - Quick Setup (Fixed)

## The Issue

The original setup script tried to start ngrok automatically, but it's better to run ngrok manually in a separate terminal so you can see its output.

---

## ✅ Correct Setup Steps

### Step 1: Start ngrok (Separate Terminal)

```bash
# Terminal 1: Start ngrok
ngrok http 3001
```

**Keep this terminal open!** You'll see output like:

```
Forwarding  https://abc123.ngrok-free.app -> http://localhost:3001
```

### Step 2: Run Quick Setup Script

```bash
# Terminal 2: Run setup script
./quick-setup-webhooks.sh
```

The script will:
- ✅ Detect your running ngrok automatically
- ✅ Create Pub/Sub topic and subscription
- ✅ Configure everything for you

### Step 3: Add to .env

```env
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GMAIL_PUBSUB_TOPIC=gmail-notifications
```

### Step 4: Test

```bash
# Restart backend
npm run start:dev

# Enable webhooks for a user
curl -X POST http://localhost:3001/gmail/webhook/enable/USER_ID

# Send test email to that user's Gmail
# Watch backend logs! 📧
```

---

## 🔧 Alternative: Manual Setup

If the script still fails, here's the manual approach:

### 1. Start ngrok

```bash
ngrok http 3001
```

Copy the HTTPS URL (e.g., `https://abc123.ngrok-free.app`)

### 2. Run gcloud commands

```bash
# Set project
gcloud config set project YOUR_PROJECT_ID

# Enable API
gcloud services enable pubsub.googleapis.com

# Create topic
gcloud pubsub topics create gmail-notifications

# Grant permission
gcloud pubsub topics add-iam-policy-binding gmail-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher

# Create subscription (replace YOUR_NGROK_URL)
gcloud pubsub subscriptions create gmail-webhook-sub \
  --topic=gmail-notifications \
  --push-endpoint=https://YOUR_NGROK_URL/gmail/webhook
```

Replace `YOUR_NGROK_URL` with your actual ngrok URL (without the `http://localhost:3001` part).

### 3. Update .env

```env
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GMAIL_PUBSUB_TOPIC=gmail-notifications
```

---

## 🐛 Troubleshooting

### Error: "Failed to get ngrok URL"

**Cause:** ngrok not running or not accessible

**Fix:**
1. Make sure ngrok is running: `ngrok http 3001`
2. Check ngrok web UI: http://localhost:4040
3. Use the manual setup approach above

### Error: "ngrok not found"

**Fix:** Install ngrok

```bash
brew install ngrok
```

### ngrok URL changes on restart

**Free ngrok URLs change every time you restart.** Update the subscription:

```bash
# Get new ngrok URL from http://localhost:4040

# Update subscription
gcloud pubsub subscriptions update gmail-webhook-sub \
  --push-endpoint=https://NEW_NGROK_URL/gmail/webhook
```

**Tip:** Get a static ngrok domain (paid) or use a production server.

---

## 📝 What Changed in the Fix

**Before (Broken):**
- Script tried to start ngrok automatically in background
- Couldn't reliably detect when ngrok was ready
- 3-second wait wasn't enough

**After (Fixed):**
- You start ngrok manually in a separate terminal
- Script detects already-running ngrok
- Waits up to 10 seconds and tries multiple times
- Shows helpful error messages if it fails

---

## 🎯 Quick Reference

**Two terminals needed:**

```bash
# Terminal 1: ngrok
ngrok http 3001

# Terminal 2: setup
./quick-setup-webhooks.sh
```

**Or use the original script** (now fixed):

```bash
# Terminal 1: ngrok  
ngrok http 3001

# Terminal 2: setup
./setup-gmail-webhooks.sh
# Choose option 1 (Local development)
# Script will detect running ngrok
```

---

## ✅ Verification

After setup, verify it works:

```bash
# 1. Check subscription exists
gcloud pubsub subscriptions list

# 2. Check webhook endpoint
curl http://localhost:4040/api/tunnels | grep public_url

# 3. Test webhook (after enabling for user)
curl -X POST http://localhost:3001/gmail/webhook/test/USER_ID
```

---

## 🚀 Next Steps

Once webhooks are set up:

1. **Connect Gmail:** Get OAuth URL with userId
2. **Enable webhooks:** `POST /gmail/webhook/enable/:userId`
3. **Send test email:** Email the connected Gmail account
4. **Watch logs:** You'll see real-time notifications!

The webhook will call your custom handler in `gmail-webhook.service.ts` → `executeCustomHandler()` method.
