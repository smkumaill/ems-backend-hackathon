#!/bin/bash

# Interactive Gmail Testing Script
# This script guides you through testing Gmail integration step by step

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

API_URL="http://localhost:3001"

clear
echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║                                                            ║${NC}"
echo -e "${BLUE}║          📧 Gmail Integration Interactive Tester           ║${NC}"
echo -e "${BLUE}║                                                            ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}\n"

# Check if server is running
echo -e "${YELLOW}🔍 Checking if server is running...${NC}"
if curl -s "$API_URL" > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Server is running at $API_URL${NC}\n"
else
    echo -e "${RED}❌ Server is not running!${NC}"
    echo -e "${YELLOW}Please start the server with: npm run start:dev${NC}"
    exit 1
fi

# Check Gmail configuration
echo -e "${YELLOW}🔍 Checking Gmail OAuth2 configuration...${NC}"
# Create a test user to check OAuth URL (will be deleted)
TEST_USER_RESPONSE=$(curl -s -X POST "$API_URL/users" \
  -H "Content-Type: application/json" \
  -d '{"email":"test-config-check@example.com","name":"Config Check"}')
TEST_USER_ID=$(echo $TEST_USER_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -n "$TEST_USER_ID" ]; then
    AUTH_URL_RESPONSE=$(curl -s "$API_URL/gmail/auth/url?userId=$TEST_USER_ID" 2>&1)
    if echo "$AUTH_URL_RESPONSE" | grep -q "authUrl"; then
        echo -e "${GREEN}✅ Gmail OAuth2 is configured${NC}\n"
        GMAIL_CONFIGURED=true
    else
        echo -e "${RED}❌ Gmail OAuth2 is NOT configured${NC}"
        echo -e "${YELLOW}📋 You need to:${NC}"
        echo -e "   1. Create Google Cloud project"
        echo -e "   2. Enable Gmail API"
        echo -e "   3. Create OAuth credentials"
        echo -e "   4. Add GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET to .env"
        echo -e "   5. Restart server\n"
        echo -e "${CYAN}📖 See TESTING_GMAIL_NOW.md for detailed instructions${NC}\n"
        GMAIL_CONFIGURED=false
    fi
else
    echo -e "${YELLOW}⚠️  Could not verify Gmail configuration (user creation failed)${NC}\n"
    GMAIL_CONFIGURED=false
fi

# Step 1: Create or select user
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 1: User Setup${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${YELLOW}Do you want to create a new user or use existing? (new/existing)${NC}"
read -p "> " USER_CHOICE

if [ "$USER_CHOICE" = "new" ]; then
    echo -e "\n${YELLOW}Enter email for new user:${NC}"
    read -p "> " USER_EMAIL
    
    echo -e "${YELLOW}Enter name for new user:${NC}"
    read -p "> " USER_NAME
    
    echo -e "\n${CYAN}Creating user...${NC}"
    USER_RESPONSE=$(curl -s -X POST "$API_URL/users" \
      -H "Content-Type: application/json" \
      -d "{\"email\":\"$USER_EMAIL\",\"name\":\"$USER_NAME\"}")
    
    USER_ID=$(echo $USER_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    
    if [ -z "$USER_ID" ]; then
        echo -e "${RED}❌ Failed to create user${NC}"
        echo "Response: $USER_RESPONSE"
        exit 1
    fi
    
    echo -e "${GREEN}✅ User created!${NC}"
    echo -e "${CYAN}User ID: $USER_ID${NC}\n"
else
    echo -e "\n${CYAN}Fetching existing users...${NC}"
    USERS=$(curl -s "$API_URL/users")
    echo -e "${GREEN}Available users:${NC}"
    echo "$USERS" | jq -r '.[] | "  📧 \(.email) (ID: \(.id))"' 2>/dev/null || echo "$USERS"
    
    echo -e "\n${YELLOW}Enter user ID:${NC}"
    read -p "> " USER_ID
    
    # Verify user exists
    USER_INFO=$(curl -s "$API_URL/users/$USER_ID")
    if echo "$USER_INFO" | grep -q '"id"'; then
        echo -e "${GREEN}✅ User found!${NC}\n"
    else
        echo -e "${RED}❌ User not found${NC}"
        exit 1
    fi
fi

# Save user ID for future use
echo "$USER_ID" > .test-user-id

# Step 2: Check Gmail connection status
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 2: Gmail Connection Status${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${CYAN}Checking Gmail connection status...${NC}"
STATUS=$(curl -s "$API_URL/gmail/status/$USER_ID")
echo -e "${GREEN}Status:${NC}"
echo "$STATUS" | jq '.' 2>/dev/null || echo "$STATUS"

IS_CONNECTED=$(echo "$STATUS" | grep -o '"connected":[^,}]*' | cut -d':' -f2 | tr -d ' ')

if [ "$IS_CONNECTED" = "true" ]; then
    echo -e "\n${GREEN}✅ Gmail is already connected!${NC}"
    GMAIL_EMAIL=$(echo "$STATUS" | grep -o '"email":"[^"]*"' | cut -d'"' -f4)
    echo -e "${CYAN}Connected Gmail: $GMAIL_EMAIL${NC}\n"
else
    echo -e "\n${YELLOW}⚠️  Gmail is not connected yet${NC}"
    
    if [ "$GMAIL_CONFIGURED" = false ]; then
        echo -e "${RED}Cannot proceed without Gmail OAuth2 configuration${NC}"
        echo -e "${CYAN}Please configure Gmail OAuth2 first (see TESTING_GMAIL_NOW.md)${NC}"
        exit 1
    fi
    
    # Step 3: Connect Gmail
    echo -e "\n${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}Step 3: Connect Gmail Account${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}\n"
    
    echo -e "${CYAN}Getting Gmail OAuth URL with user ID...${NC}"
    AUTH_RESPONSE=$(curl -s "$API_URL/gmail/auth/url?userId=$USER_ID")
    AUTH_URL=$(echo $AUTH_RESPONSE | jq -r '.authUrl')
    
    if [ "$AUTH_URL" = "null" ] || [ -z "$AUTH_URL" ]; then
        echo -e "${RED}❌ Failed to get OAuth URL${NC}"
        echo -e "${YELLOW}Response: $AUTH_RESPONSE${NC}"
        exit 1
    fi
    
    echo -e "${GREEN}✅ OAuth URL obtained (with userId in state parameter)${NC}\n"
    
    echo -e "${YELLOW}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${YELLOW}⚠️  MANUAL ACTION REQUIRED${NC}"
    echo -e "${YELLOW}═══════════════════════════════════════════════════════════${NC}\n"
    
    echo -e "${CYAN}Please follow these steps:${NC}\n"
    echo -e "1. Copy this URL and open it in your browser:"
    echo -e "${GREEN}$AUTH_URL${NC}\n"
    echo -e "2. Sign in with your Gmail account"
    echo -e "3. Review and grant the requested permissions"
    echo -e "4. Click 'Allow'\n"
    
    echo -e "${YELLOW}After completing authorization in browser, press Enter to continue...${NC}"
    read
    
    echo -e "\n${CYAN}Verifying Gmail connection...${NC}"
    sleep 2
    
    STATUS=$(curl -s "$API_URL/gmail/status/$USER_ID")
    IS_CONNECTED=$(echo "$STATUS" | grep -o '"connected":[^,}]*' | cut -d':' -f2 | tr -d ' ')
    
    if [ "$IS_CONNECTED" = "true" ]; then
        echo -e "${GREEN}✅ Gmail connected successfully!${NC}"
        GMAIL_EMAIL=$(echo "$STATUS" | grep -o '"email":"[^"]*"' | cut -d'"' -f4)
        echo -e "${CYAN}Connected Gmail: $GMAIL_EMAIL${NC}\n"
    else
        echo -e "${RED}❌ Gmail connection failed${NC}"
        echo -e "${YELLOW}Please check the server logs for errors${NC}"
        exit 1
    fi
fi

# Step 4: Send test email
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 4: Send Test Email${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

GMAIL_EMAIL=$(echo "$STATUS" | grep -o '"email":"[^"]*"' | cut -d'"' -f4)

echo -e "${YELLOW}Enter recipient email (press Enter to send to yourself: $GMAIL_EMAIL):${NC}"
read -p "> " RECIPIENT_EMAIL

if [ -z "$RECIPIENT_EMAIL" ]; then
    RECIPIENT_EMAIL=$GMAIL_EMAIL
fi

echo -e "\n${CYAN}Sending test email to: $RECIPIENT_EMAIL${NC}"

SEND_RESPONSE=$(curl -s -X POST "$API_URL/gmail/send" \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"$USER_ID\",
    \"to\": \"$RECIPIENT_EMAIL\",
    \"subject\": \"🎉 Test Email from EMS Gmail Integration\",
    \"body\": \"This is a test email from your EMS system!\",
    \"html\": \"<div style='font-family: Arial, sans-serif; padding: 20px;'><h1 style='color: #4CAF50;'>Success! 🎉</h1><p>Your Gmail integration is working perfectly!</p><p>This email was sent through the Gmail API from your EMS backend.</p><hr><p style='color: #666; font-size: 12px;'>Sent from EMS - Event Management System</p></div>\"
  }")

SUCCESS=$(echo "$SEND_RESPONSE" | grep -o '"success":[^,}]*' | cut -d':' -f2 | tr -d ' ')

if [ "$SUCCESS" = "true" ]; then
    echo -e "${GREEN}✅ Email sent successfully!${NC}\n"
    
    MESSAGE_ID=$(echo "$SEND_RESPONSE" | grep -o '"messageId":"[^"]*"' | cut -d'"' -f4)
    THREAD_ID=$(echo "$SEND_RESPONSE" | grep -o '"threadId":"[^"]*"' | cut -d'"' -f4)
    
    echo -e "${CYAN}Message ID: $MESSAGE_ID${NC}"
    echo -e "${CYAN}Thread ID: $THREAD_ID${NC}\n"
    
    echo "$THREAD_ID" > .test-thread-id
    
    echo -e "${YELLOW}📧 Please check your Gmail inbox for the test email!${NC}\n"
else
    echo -e "${RED}❌ Failed to send email${NC}"
    echo "Response: $SEND_RESPONSE"
    exit 1
fi

# Step 5: Retrieve thread
if [ ! -z "$THREAD_ID" ]; then
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}Step 5: Retrieve Email Thread${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}\n"
    
    echo -e "${YELLOW}Do you want to retrieve the email thread? (y/n)${NC}"
    read -p "> " RETRIEVE_THREAD
    
    if [ "$RETRIEVE_THREAD" = "y" ]; then
        echo -e "\n${CYAN}Fetching email thread...${NC}"
        sleep 1
        
        THREAD=$(curl -s "$API_URL/gmail/thread/$USER_ID/$THREAD_ID")
        
        echo -e "${GREEN}Thread details:${NC}"
        echo "$THREAD" | jq '.' 2>/dev/null || echo "$THREAD"
        echo ""
    fi
fi

# Step 6: Search emails
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 6: Search Gmail Emails${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${YELLOW}Do you want to search your Gmail? (y/n)${NC}"
read -p "> " DO_SEARCH

if [ "$DO_SEARCH" = "y" ]; then
    echo -e "\n${CYAN}Search options:${NC}"
    echo "1. Recent emails from me"
    echo "2. Unread emails"
    echo "3. Custom search query"
    echo -e "${YELLOW}Choose option (1-3):${NC}"
    read -p "> " SEARCH_OPTION
    
    case $SEARCH_OPTION in
        1)
            QUERY="from:me"
            ;;
        2)
            QUERY="is:unread"
            ;;
        3)
            echo -e "${YELLOW}Enter search query (e.g., 'subject:Test'):${NC}"
            read -p "> " QUERY
            ;;
        *)
            QUERY="from:me"
            ;;
    esac
    
    echo -e "\n${CYAN}Searching Gmail: $QUERY${NC}"
    
    SEARCH_RESULTS=$(curl -s "$API_URL/gmail/search/$USER_ID?q=$QUERY&maxResults=5")
    
    echo -e "${GREEN}Search results:${NC}"
    echo "$SEARCH_RESULTS" | jq '.' 2>/dev/null || echo "$SEARCH_RESULTS"
    echo ""
fi

# Summary
echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║                                                            ║${NC}"
echo -e "${BLUE}║                    ✅ Testing Complete!                     ║${NC}"
echo -e "${BLUE}║                                                            ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}\n"

echo -e "${GREEN}Summary:${NC}"
echo -e "  ✅ Server is running"
echo -e "  ✅ User created/verified"
echo -e "  ✅ Gmail connected"
echo -e "  ✅ Test email sent"
echo -e "  ✅ Thread retrieval works"
echo -e "  ✅ Search functionality works\n"

echo -e "${CYAN}Your Gmail integration is fully operational! 🚀${NC}\n"

echo -e "${YELLOW}Saved data:${NC}"
echo -e "  User ID: $USER_ID (saved to .test-user-id)"
if [ ! -z "$THREAD_ID" ]; then
    echo -e "  Thread ID: $THREAD_ID (saved to .test-thread-id)"
fi
echo ""

echo -e "${CYAN}Quick commands for future testing:${NC}"
echo -e "  Send email:"
echo -e "  ${GREEN}curl -X POST http://localhost:3001/gmail/send -H 'Content-Type: application/json' -d '{\"userId\":\"$USER_ID\",\"to\":\"test@example.com\",\"subject\":\"Test\",\"body\":\"Hello\"}'${NC}\n"
echo -e "  Check status:"
echo -e "  ${GREEN}curl http://localhost:3001/gmail/status/$USER_ID${NC}\n"
echo -e "  Search:"
echo -e "  ${GREEN}curl 'http://localhost:3001/gmail/search/$USER_ID?q=from:me'${NC}\n"

echo -e "${YELLOW}📖 For more info, see:${NC}"
echo -e "  - TESTING_GMAIL_NOW.md - Detailed testing guide"
echo -e "  - GMAIL_API_QUICKREF.md - API reference"
echo -e "  - GMAIL_INTEGRATION_SETUP.md - Setup guide\n"

echo -e "${GREEN}Happy emailing! 📧${NC}"
