#!/bin/bash

# Gmail Integration Test Script
# This script tests the complete Gmail integration flow

set -e  # Exit on error

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

API_URL="http://localhost:3001"

echo -e "${BLUE}=== Gmail Integration Test Suite ===${NC}\n"

# Check if server is running
echo -e "${YELLOW}Checking if server is running...${NC}"
if ! curl -s "$API_URL" > /dev/null; then
    echo -e "${RED}❌ Server is not running at $API_URL${NC}"
    echo -e "${YELLOW}Start the server with: npm run start:dev${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Server is running${NC}\n"

# Test 1: Create a test user
echo -e "${BLUE}Test 1: Creating test user${NC}"
USER_RESPONSE=$(curl -s -X POST "$API_URL/users" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test-user@example.com",
    "name": "Test User"
  }')

USER_ID=$(echo $USER_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$USER_ID" ]; then
    echo -e "${YELLOW}⚠️  User might already exist, fetching existing users...${NC}"
    USERS=$(curl -s "$API_URL/users")
    USER_ID=$(echo $USERS | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
fi

if [ -z "$USER_ID" ]; then
    echo -e "${RED}❌ Failed to create or find user${NC}"
    exit 1
fi

echo -e "${GREEN}✅ User ID: $USER_ID${NC}\n"

# Test 2: Check Gmail status (should be disconnected)
echo -e "${BLUE}Test 2: Checking initial Gmail status${NC}"
STATUS=$(curl -s "$API_URL/gmail/status/$USER_ID")
echo -e "${YELLOW}Response:${NC}"
echo "$STATUS" | jq '.'
echo ""

# Test 3: Get Gmail OAuth URL
echo -e "${BLUE}Test 3: Getting Gmail OAuth URL${NC}"
AUTH_RESPONSE=$(curl -s "$API_URL/gmail/auth/url")
AUTH_URL=$(echo $AUTH_RESPONSE | jq -r '.authUrl')

if [ -z "$AUTH_URL" ] || [ "$AUTH_URL" == "null" ]; then
    echo -e "${RED}❌ Failed to get OAuth URL${NC}"
    echo -e "${YELLOW}Make sure GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET are set in .env${NC}"
    exit 1
fi

echo -e "${GREEN}✅ OAuth URL obtained${NC}"
echo -e "${YELLOW}URL (first 100 chars): ${AUTH_URL:0:100}...${NC}\n"

# Manual step instruction
echo -e "${BLUE}=== Manual Step Required ===${NC}"
echo -e "${YELLOW}To complete Gmail connection:${NC}"
echo ""
echo -e "1. Open this URL in your browser:"
echo -e "${GREEN}$AUTH_URL&state=$USER_ID${NC}"
echo ""
echo -e "2. Sign in with your Gmail account"
echo -e "3. Grant the requested permissions"
echo -e "4. You'll be redirected back to the app"
echo ""
echo -e "${YELLOW}After completing the OAuth flow, run these tests:${NC}"
echo ""

# Test 4: Check Gmail status after connection
echo -e "${BLUE}Test 4: Check Gmail status after connection${NC}"
echo -e "${YELLOW}Command:${NC}"
echo "curl $API_URL/gmail/status/$USER_ID"
echo ""

# Test 5: Send a test email
echo -e "${BLUE}Test 5: Send test email through Gmail${NC}"
echo -e "${YELLOW}Command:${NC}"
cat << EOF
curl -X POST $API_URL/gmail/send \\
  -H "Content-Type: application/json" \\
  -d '{
    "userId": "$USER_ID",
    "to": "recipient@example.com",
    "subject": "Test Email from EMS",
    "body": "This is a test email sent through Gmail API",
    "html": "<h1>Test Email</h1><p>This is a test email sent through Gmail API</p>"
  }'
EOF
echo -e "\n"

# Test 6: Search Gmail
echo -e "${BLUE}Test 6: Search Gmail emails${NC}"
echo -e "${YELLOW}Command:${NC}"
echo "curl '$API_URL/gmail/search/$USER_ID?q=from:someone@example.com&maxResults=5'"
echo ""

# Test 7: Get email thread
echo -e "${BLUE}Test 7: Get email thread${NC}"
echo -e "${YELLOW}Command (replace THREAD_ID with actual thread ID):${NC}"
echo "curl $API_URL/gmail/thread/$USER_ID/THREAD_ID"
echo ""

# Test 8: Disconnect Gmail
echo -e "${BLUE}Test 8: Disconnect Gmail account${NC}"
echo -e "${YELLOW}Command:${NC}"
echo "curl -X DELETE $API_URL/gmail/disconnect/$USER_ID"
echo ""

# Summary
echo -e "${BLUE}=== Test Summary ===${NC}"
echo -e "${GREEN}✅ User created/retrieved: $USER_ID${NC}"
echo -e "${GREEN}✅ OAuth URL generation: Working${NC}"
echo -e "${YELLOW}⏳ Manual OAuth flow: Pending (requires user action)${NC}"
echo -e "${YELLOW}⏳ Email sending: Pending (requires Gmail connection)${NC}"
echo ""

echo -e "${BLUE}=== Quick Test Commands ===${NC}"
echo ""
echo -e "${YELLOW}# Check Gmail status${NC}"
echo "curl $API_URL/gmail/status/$USER_ID | jq"
echo ""
echo -e "${YELLOW}# Send email (after connecting Gmail)${NC}"
echo "curl -X POST $API_URL/gmail/send \\"
echo "  -H 'Content-Type: application/json' \\"
echo "  -d '{\"userId\":\"$USER_ID\",\"to\":\"test@example.com\",\"subject\":\"Test\",\"body\":\"Hello\"}' | jq"
echo ""
echo -e "${YELLOW}# Search emails${NC}"
echo "curl '$API_URL/gmail/search/$USER_ID?q=is:unread&maxResults=5' | jq"
echo ""
echo -e "${YELLOW}# List all users${NC}"
echo "curl $API_URL/users | jq"
echo ""

echo -e "${GREEN}=== All automatic tests passed! ===${NC}"
echo -e "${YELLOW}Complete the OAuth flow in your browser to enable email sending.${NC}"
echo ""

# Save user ID for later use
echo "$USER_ID" > .test-user-id
echo -e "${GREEN}User ID saved to .test-user-id for future reference${NC}"
