#!/bin/bash

# Test Notification Endpoints
# This script demonstrates how to use the notification API endpoints

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}  Email Notifications API - Testing Guide${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Check if jq is installed
if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}⚠️  'jq' is not installed. Output will not be formatted.${NC}"
    echo -e "${YELLOW}   Install with: brew install jq${NC}"
    echo ""
    JQ_CMD="cat"
else
    JQ_CMD="jq"
fi

# Base URL
API_URL="http://localhost:3000"

echo -e "${YELLOW}📝 Note: You need to set your JWT token first!${NC}"
echo ""
echo "To get your JWT token:"
echo "1. Login via POST /auth/login"
echo "2. Copy the access token"
echo "3. Run: export JWT_TOKEN='your-token-here'"
echo ""

# Check if JWT_TOKEN is set
if [ -z "$JWT_TOKEN" ]; then
    echo -e "${YELLOW}⚠️  JWT_TOKEN environment variable is not set${NC}"
    echo ""
    echo "Example login command:"
    echo "curl -X POST \"$API_URL/auth/login\" \\"
    echo "  -H \"Content-Type: application/json\" \\"
    echo "  -d '{\"email\":\"smkumaill@gmail.com\",\"password\":\"your-password\"}'"
    echo ""
    exit 1
fi

echo -e "${GREEN}✅ JWT_TOKEN is set${NC}"
echo ""

# Function to make API calls
function api_call() {
    local method=$1
    local endpoint=$2
    local description=$3
    
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}$description${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo "Request: $method $endpoint"
    echo ""
    
    response=$(curl -s -X $method "$API_URL$endpoint" \
        -H "Authorization: Bearer $JWT_TOKEN" \
        -H "Content-Type: application/json")
    
    echo "Response:"
    echo "$response" | $JQ_CMD
    echo ""
    
    # Store first notification ID for later use
    if [ "$method" == "GET" ] && [ "$endpoint" == "/notifications/email?status=unread" ]; then
        NOTIFICATION_ID=$(echo "$response" | jq -r '.[0].id // empty')
    fi
}

# Test 1: Get all unread notifications
api_call "GET" "/notifications/email?status=unread" "1. Get All Unread Notifications"

# Test 2: Get all notifications (both read and unread)
api_call "GET" "/notifications/email" "2. Get All Notifications"

# Test 3: Mark a specific notification as read (if we found one)
if [ ! -z "$NOTIFICATION_ID" ]; then
    api_call "PATCH" "/notifications/email/$NOTIFICATION_ID/read" "3. Mark Specific Notification as Read"
else
    echo -e "${YELLOW}⚠️  No unread notifications found, skipping mark as read test${NC}"
    echo ""
fi

# Test 4: Mark all notifications as read
api_call "PATCH" "/notifications/email/read-all" "4. Mark All Notifications as Read"

# Test 5: Verify all are marked as read
api_call "GET" "/notifications/email?status=unread" "5. Verify - Get Unread Notifications (should be empty)"

# Test 6: Get read notifications
api_call "GET" "/notifications/email?status=read" "6. Get Read Notifications"

echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✅ Testing Complete!${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "Summary of Endpoints:"
echo "  • GET  /notifications/email?status=unread - Get unread notifications"
echo "  • GET  /notifications/email?status=read   - Get read notifications"
echo "  • GET  /notifications/email               - Get all notifications"
echo "  • PATCH /notifications/email/:id/read     - Mark single as read"
echo "  • PATCH /notifications/email/read-all     - Mark all as read"
echo ""
