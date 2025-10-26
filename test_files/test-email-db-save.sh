#!/bin/bash

# Quick test to verify email is saved to database

set -e

GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

API_URL="http://localhost:3001"

# Read user ID from file
if [ -f .test-user-id ]; then
    USER_ID=$(cat .test-user-id | tr -d '\n\r')
    echo -e "${GREEN}Using test user ID: $USER_ID${NC}\n"
else
    echo -e "${RED}No test user ID found. Please run test-gmail-interactive.sh first.${NC}"
    exit 1
fi

# Check Gmail connection
echo -e "${CYAN}Checking Gmail connection...${NC}"
STATUS=$(curl -s "$API_URL/gmail/status/$USER_ID")
IS_CONNECTED=$(echo "$STATUS" | grep -o '"connected":[^,}]*' | cut -d':' -f2 | tr -d ' ')

if [ "$IS_CONNECTED" != "true" ]; then
    echo -e "${RED}Gmail is not connected for this user!${NC}"
    echo -e "${YELLOW}Please run test-gmail-interactive.sh to connect Gmail first.${NC}"
    exit 1
fi

GMAIL_EMAIL=$(echo "$STATUS" | grep -o '"email":"[^"]*"' | cut -d'"' -f4)
echo -e "${GREEN}✅ Gmail connected: $GMAIL_EMAIL${NC}\n"

# Send test email
echo -e "${CYAN}Sending test email to yourself...${NC}"
SEND_RESPONSE=$(curl -s -X POST "$API_URL/gmail/send" \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"$USER_ID\",
    \"to\": \"$GMAIL_EMAIL\",
    \"subject\": \"Test Email - Database Save Verification\",
    \"body\": \"Testing email database save functionality.\",
    \"html\": \"<div style='font-family: Arial;'><h2>Database Save Test</h2><p>This email should be saved to the database with auto-created workflow.</p></div>\"
  }")

echo -e "${YELLOW}Response:${NC}"
echo "$SEND_RESPONSE" | jq '.' 2>/dev/null || echo "$SEND_RESPONSE"

SUCCESS=$(echo "$SEND_RESPONSE" | grep -o '"success":[^,}]*' | cut -d':' -f2 | tr -d ' ')
EMAIL_ID=$(echo "$SEND_RESPONSE" | grep -o '"emailId":"[^"]*"' | cut -d'"' -f4)

if [ "$SUCCESS" = "true" ]; then
    echo -e "\n${GREEN}✅ Email sent successfully!${NC}"
    
    if [ -n "$EMAIL_ID" ] && [ "$EMAIL_ID" != "null" ]; then
        echo -e "${GREEN}✅ Email ID returned: $EMAIL_ID${NC}"
        echo -e "${CYAN}This means the email was saved to the database!${NC}\n"
        
        # Check database to verify
        echo -e "${YELLOW}Checking database for the saved email...${NC}"
        echo "SELECT id, recipientEmail, subject, status, gmailMessageId, gmailThreadId, sentAt FROM emails WHERE id = '$EMAIL_ID';" | psql $DATABASE_URL
    else
        echo -e "${YELLOW}⚠️  No email ID returned - email may not have been saved to database${NC}"
    fi
else
    echo -e "${RED}❌ Failed to send email${NC}"
    exit 1
fi

# Show all emails in database
echo -e "\n${CYAN}All emails in database:${NC}"
echo "SELECT id, recipientEmail, subject, status, sentAt FROM emails ORDER BY createdAt DESC LIMIT 5;" | psql $DATABASE_URL

echo -e "\n${GREEN}✅ Test complete!${NC}"
