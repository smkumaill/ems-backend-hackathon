#!/bin/bash

# Quick Gmail OAuth Test Script
# Tests the fixed OAuth flow with userId parameter

set -e

API_URL="http://localhost:3001"

echo "🚀 Quick Gmail OAuth Test"
echo "=========================="
echo ""

# Check if server is running
echo "1️⃣  Checking server..."
if curl -s "$API_URL" > /dev/null 2>&1; then
    echo "   ✅ Server is running"
else
    echo "   ❌ Server is not running!"
    echo "   Run: npm run start:dev"
    exit 1
fi

# Create test user
echo ""
echo "2️⃣  Creating test user..."
USER_RESPONSE=$(curl -s -X POST "$API_URL/users" \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test User"}')

USER_ID=$(echo $USER_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$USER_ID" ]; then
    echo "   ❌ Failed to create user"
    echo "   Response: $USER_RESPONSE"
    exit 1
fi

echo "   ✅ User created"
echo "   📧 User ID: $USER_ID"

# Get OAuth URL WITH userId parameter
echo ""
echo "3️⃣  Getting OAuth URL (with userId parameter)..."
AUTH_RESPONSE=$(curl -s "$API_URL/gmail/auth/url?userId=$USER_ID")
AUTH_URL=$(echo $AUTH_RESPONSE | grep -o '"authUrl":"[^"]*"' | cut -d'"' -f4)

if [ "$AUTH_URL" = "null" ] || [ -z "$AUTH_URL" ]; then
    echo "   ❌ Failed to get OAuth URL"
    echo "   Response: $AUTH_RESPONSE"
    exit 1
fi

# Check if state parameter is in the URL
if echo "$AUTH_URL" | grep -q "state=$USER_ID"; then
    echo "   ✅ OAuth URL generated with state parameter!"
else
    echo "   ⚠️  WARNING: OAuth URL might not have state parameter"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔗 OPEN THIS URL IN YOUR BROWSER:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "$AUTH_URL"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "After authorizing in your browser, the callback URL should include:"
echo "  - code=... (authorization code)"
echo "  - state=$USER_ID (your user ID)"
echo ""
echo "Then check connection status:"
echo "  curl http://localhost:3001/gmail/status/$USER_ID"
echo ""
echo "User ID saved to .test-user-id for future use"
echo "$USER_ID" > .test-user-id
