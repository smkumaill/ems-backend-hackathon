#!/bin/bash

# Quick Gmail Webhooks Setup
# Assumes ngrok is already running
# Simplified version for easy setup

set -e

echo "🚀 Quick Gmail Webhooks Setup"
echo "=============================="
echo ""

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "❌ gcloud CLI not found!"
    echo "Install: brew install google-cloud-sdk"
    exit 1
fi

# Get project ID
echo "Enter your Google Cloud Project ID:"
read -p "> " PROJECT_ID

if [ -z "$PROJECT_ID" ]; then
    echo "❌ Project ID required!"
    exit 1
fi

gcloud config set project $PROJECT_ID

echo ""
echo "1️⃣  Enabling Cloud Pub/Sub API..."
gcloud services enable pubsub.googleapis.com || true

echo ""
echo "2️⃣  Creating Pub/Sub topic..."
gcloud pubsub topics create gmail-notifications 2>/dev/null || echo "   ✅ Topic already exists"

echo ""
echo "3️⃣  Granting Gmail permission..."
gcloud pubsub topics add-iam-policy-binding gmail-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher 2>/dev/null || echo "   ✅ Permission already granted"

echo ""
echo "4️⃣  Getting ngrok URL..."
echo ""
echo "Is ngrok running on port 3001?"
echo "  1) Yes, ngrok is already running"
echo "  2) No, I'll start it now"
read -p "> " NGROK_CHOICE

if [ "$NGROK_CHOICE" = "2" ]; then
    echo ""
    echo "Start ngrok in another terminal:"
    echo "  ngrok http 3001"
    echo ""
    echo "Then press Enter here..."
    read
fi

echo ""
echo "Checking for ngrok..."

# Try multiple times to get ngrok URL
for i in {1..10}; do
    # Try new ngrok format first
    NGROK_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | grep -o 'https://[^"]*\.ngrok-free\.app' | head -1)
    
    # Fallback to old format
    if [ -z "$NGROK_URL" ]; then
        NGROK_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | grep -o 'https://[^"]*\.ngrok\.io' | head -1)
    fi
    
    if [ -n "$NGROK_URL" ]; then
        break
    fi
    
    echo "Attempt $i/10..."
    sleep 1
done

if [ -z "$NGROK_URL" ]; then
    echo ""
    echo "❌ Could not find ngrok URL"
    echo ""
    echo "Manual steps:"
    echo "  1. Check ngrok web UI: http://localhost:4040"
    echo "  2. Copy your ngrok HTTPS URL"
    echo "  3. Run this command manually:"
    echo ""
    echo "gcloud pubsub subscriptions create gmail-webhook-sub \\"
    echo "  --topic=gmail-notifications \\"
    echo "  --push-endpoint=YOUR_NGROK_URL/gmail/webhook"
    echo ""
    exit 1
fi

echo "✅ Found ngrok URL: $NGROK_URL"

echo ""
echo "5️⃣  Creating Pub/Sub subscription..."
WEBHOOK_URL="$NGROK_URL/gmail/webhook"

# Delete existing subscription if it exists
gcloud pubsub subscriptions delete gmail-webhook-sub 2>/dev/null || true

# Create new subscription
gcloud pubsub subscriptions create gmail-webhook-sub \
  --topic=gmail-notifications \
  --push-endpoint="$WEBHOOK_URL"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Setup Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📝 Add these to your .env file:"
echo ""
echo "GOOGLE_CLOUD_PROJECT_ID=$PROJECT_ID"
echo "GMAIL_PUBSUB_TOPIC=gmail-notifications"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🧪 Test it:"
echo "  1. Restart your backend: npm run start:dev"
echo "  2. Enable webhooks:"
echo "     curl -X POST http://localhost:3001/gmail/webhook/enable/USER_ID"
echo "  3. Send test email to that user's Gmail"
echo "  4. Watch backend logs for notifications! 📧"
echo ""
echo "⚠️  Keep ngrok running in the other terminal!"
echo ""
