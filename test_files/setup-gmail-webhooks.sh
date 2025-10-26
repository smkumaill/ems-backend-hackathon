#!/bin/bash

# Gmail Webhooks Setup Script
# Sets up Google Cloud Pub/Sub for Gmail push notifications

set -e

echo "📧 Gmail Webhooks Setup"
echo "======================="
echo ""

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "❌ gcloud CLI not found!"
    echo ""
    echo "Please install it first:"
    echo "  macOS: brew install google-cloud-sdk"
    echo "  Linux: https://cloud.google.com/sdk/docs/install"
    echo ""
    exit 1
fi

echo "✅ gcloud CLI found"
echo ""

# Prompt for project ID
echo "Enter your Google Cloud Project ID:"
read -p "> " PROJECT_ID

if [ -z "$PROJECT_ID" ]; then
    echo "❌ Project ID required!"
    exit 1
fi

echo ""
echo "Setting project to: $PROJECT_ID"
gcloud config set project $PROJECT_ID

echo ""
echo "1️⃣  Enabling Cloud Pub/Sub API..."
gcloud services enable pubsub.googleapis.com

echo ""
echo "2️⃣  Creating Pub/Sub topic: gmail-notifications"
gcloud pubsub topics create gmail-notifications || echo "   (Topic already exists)"

echo ""
echo "3️⃣  Granting Gmail permission to publish..."
gcloud pubsub topics add-iam-policy-binding gmail-notifications \
  --member=serviceAccount:gmail-api-push@system.gserviceaccount.com \
  --role=roles/pubsub.publisher

echo ""
echo "4️⃣  Setting up webhook endpoint..."
echo ""
echo "Choose your environment:"
echo "  1) Local development (with ngrok)"
echo "  2) Production (with custom domain)"
read -p "> " ENV_CHOICE

if [ "$ENV_CHOICE" = "1" ]; then
    # Local development with ngrok
    echo ""
    
    if ! command -v ngrok &> /dev/null; then
        echo "❌ ngrok not found!"
        echo "Install it: brew install ngrok"
        exit 1
    fi
    
    # Check if ngrok is already running
    echo "Checking if ngrok is already running..."
    EXISTING_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | grep -o 'https://[^"]*\.ngrok-free\.app' | head -1)
    
    if [ -z "$EXISTING_URL" ]; then
        EXISTING_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | grep -o 'https://[^"]*\.ngrok\.io' | head -1)
    fi
    
    if [ -n "$EXISTING_URL" ]; then
        echo "✅ ngrok is already running!"
        echo "   URL: $EXISTING_URL"
        NGROK_URL=$EXISTING_URL
        NGROK_PID=""
    else
        echo ""
        echo "⚠️  ngrok is not running"
        echo ""
        echo "Please start ngrok manually in another terminal:"
        echo "   ngrok http 3001"
        echo ""
        echo "Then come back here and press Enter..."
        read
        
        echo ""
        echo "Checking for ngrok URL..."
        
        # Wait up to 30 seconds for ngrok to start
        for i in {1..30}; do
            NGROK_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | grep -o 'https://[^"]*\.ngrok-free\.app' | head -1)
            
            if [ -z "$NGROK_URL" ]; then
                NGROK_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | grep -o 'https://[^"]*\.ngrok\.io' | head -1)
            fi
            
            if [ -n "$NGROK_URL" ]; then
                break
            fi
            
            if [ $i -eq 1 ]; then
                echo -n "Waiting for ngrok"
            fi
            echo -n "."
            sleep 1
        done
        echo ""
        
        if [ -z "$NGROK_URL" ]; then
            echo ""
            echo "❌ Failed to get ngrok URL"
            echo ""
            echo "Troubleshooting:"
            echo "  1. Make sure ngrok is running: ngrok http 3001"
            echo "  2. Check if ngrok web interface is accessible: http://localhost:4040"
            echo "  3. Try running this command manually:"
            echo "     curl http://localhost:4040/api/tunnels"
            echo ""
            exit 1
        fi
    fi
    
    echo "✅ ngrok URL: $NGROK_URL"
    WEBHOOK_URL="$NGROK_URL/gmail/webhook"
    
else
    # Production
    echo ""
    echo "Enter your production domain (e.g., https://api.example.com):"
    read -p "> " DOMAIN
    
    if [ -z "$DOMAIN" ]; then
        echo "❌ Domain required!"
        exit 1
    fi
    
    WEBHOOK_URL="$DOMAIN/gmail/webhook"
fi

echo ""
echo "5️⃣  Creating Pub/Sub subscription..."
echo "    Webhook URL: $WEBHOOK_URL"

gcloud pubsub subscriptions create gmail-webhook-sub \
  --topic=gmail-notifications \
  --push-endpoint="$WEBHOOK_URL" || echo "   (Subscription already exists)"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Setup Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Add these to your .env file:"
echo ""
echo "GOOGLE_CLOUD_PROJECT_ID=$PROJECT_ID"
echo "GMAIL_PUBSUB_TOPIC=gmail-notifications"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Next steps:"
echo "  1. Restart your backend server"
echo "  2. Enable webhooks for a user:"
echo "     curl -X POST http://localhost:3001/gmail/webhook/enable/USER_ID"
echo "  3. Send a test email to that user's Gmail"
echo "  4. Watch your backend logs for webhook notifications!"
echo ""

if [ "$ENV_CHOICE" = "1" ]; then
    echo "⚠️  IMPORTANT: Keep ngrok running"
    echo "   Don't close the terminal where ngrok is running"
    echo "   To stop ngrok: Press Ctrl+C in the ngrok terminal"
    echo ""
    echo "   If ngrok URL changes (free tier resets), update subscription:"
    echo "   gcloud pubsub subscriptions update gmail-webhook-sub \\"
    echo "     --push-endpoint=https://NEW_NGROK_URL/gmail/webhook"
    echo ""
fi
