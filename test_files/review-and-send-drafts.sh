#!/bin/bash

# Colors for better readability
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color
BOLD='\033[1m'

# API Base URL
API_URL="http://localhost:3001"

echo -e "${BOLD}${BLUE}╔════════════════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}${BLUE}║     📧 Draft Email Review & Approval System 📧        ║${NC}"
echo -e "${BOLD}${BLUE}╚════════════════════════════════════════════════════════╝${NC}"
echo ""

# Load test user ID
if [ -f ".test-user-id" ]; then
    USER_ID=$(cat .test-user-id)
    echo -e "${GREEN}✓${NC} Loaded User ID: ${CYAN}$USER_ID${NC}"
else
    echo -e "${RED}✗${NC} No user ID found. Please run test-gmail-interactive.sh first."
    exit 1
fi

echo ""
echo -e "${YELLOW}Fetching draft emails...${NC}"
echo ""

# Fetch all draft emails with AI generation flag
DRAFTS=$(curl -s "${API_URL}/api/emails/drafts?userId=${USER_ID}" 2>/dev/null)

if [ -z "$DRAFTS" ] || [ "$DRAFTS" = "[]" ]; then
    echo -e "${YELLOW}No draft emails found.${NC}"
    echo ""
    echo "Draft emails are created when:"
    echo "  1. You send an email to someone"
    echo "  2. They reply to your email"
    echo "  3. The system automatically generates a draft response"
    echo ""
    exit 0
fi

# Count drafts
DRAFT_COUNT=$(echo "$DRAFTS" | jq '. | length')
echo -e "${GREEN}Found ${DRAFT_COUNT} draft email(s) pending review${NC}"
echo ""

# Process each draft
CURRENT=1
echo "$DRAFTS" | jq -c '.[]' | while read -r draft; do
    DRAFT_ID=$(echo "$draft" | jq -r '.id')
    SUBJECT=$(echo "$draft" | jq -r '.subject')
    RECIPIENT=$(echo "$draft" | jq -r '.recipientEmail')
    BODY=$(echo "$draft" | jq -r '.body')
    THREAD_ID=$(echo "$draft" | jq -r '.gmailThreadId')
    PARENT_EMAIL_ID=$(echo "$draft" | jq -r '.parentEmailId')
    IS_AI=$(echo "$draft" | jq -r '.metadata.isAiGenerated // false')
    TONE=$(echo "$draft" | jq -r '.metadata.tone // "professional"')
    CREATED_AT=$(echo "$draft" | jq -r '.createdAt')
    
    echo -e "${BOLD}${MAGENTA}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BOLD}${CYAN}Draft Email #${CURRENT} of ${DRAFT_COUNT}${NC}"
    echo -e "${BOLD}${MAGENTA}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "${BOLD}Draft ID:${NC}     ${DRAFT_ID}"
    echo -e "${BOLD}To:${NC}           ${GREEN}${RECIPIENT}${NC}"
    echo -e "${BOLD}Subject:${NC}      ${SUBJECT}"
    echo -e "${BOLD}AI Generated:${NC} $([ "$IS_AI" = "true" ] && echo "${GREEN}Yes${NC}" || echo "${YELLOW}No${NC}")"
    [ "$IS_AI" = "true" ] && echo -e "${BOLD}Tone:${NC}         ${CYAN}${TONE}${NC}"
    echo -e "${BOLD}Created:${NC}      ${CREATED_AT}"
    echo ""
    
    # Fetch thread context if available
    if [ "$THREAD_ID" != "null" ] && [ -n "$THREAD_ID" ]; then
        echo -e "${BOLD}${YELLOW}📧 Email Thread Context:${NC}"
        echo -e "${YELLOW}─────────────────────────────────────────────────────${NC}"
        
        THREAD_EMAILS=$(curl -s "${API_URL}/api/emails/thread/${THREAD_ID}?userId=${USER_ID}" 2>/dev/null)
        
        if [ -n "$THREAD_EMAILS" ] && [ "$THREAD_EMAILS" != "[]" ]; then
            echo "$THREAD_EMAILS" | jq -r '.[] | 
                "\n[\(.status | ascii_upcase)] \(.sentAt // .createdAt | split("T")[0])\n" +
                "From: \(.recipientEmail)\n" +
                "Subject: \(.subject)\n" +
                "─────────────────────────\n" +
                "\(.body | .[0:200])" + 
                (if (.body | length) > 200 then "..." else "" end) +
                "\n"'
        fi
        echo ""
    fi
    
    # Show draft email body
    echo -e "${BOLD}${GREEN}📝 Draft Email Body:${NC}"
    echo -e "${GREEN}─────────────────────────────────────────────────────${NC}"
    echo "$BODY"
    echo -e "${GREEN}─────────────────────────────────────────────────────${NC}"
    echo ""
    
    # Show AI suggestions if available
    if [ "$IS_AI" = "true" ]; then
        SUGGESTIONS=$(echo "$draft" | jq -r '.metadata.suggestions // [] | @json')
        if [ "$SUGGESTIONS" != "[]" ] && [ "$SUGGESTIONS" != "null" ]; then
            echo -e "${BOLD}${CYAN}💡 AI Suggestions:${NC}"
            echo "$SUGGESTIONS" | jq -r '.[] | "  • \(.)"'
            echo ""
        fi
    fi
    
    # Action menu
    echo -e "${BOLD}What would you like to do?${NC}"
    echo -e "  ${GREEN}1)${NC} Approve & Send"
    echo -e "  ${YELLOW}2)${NC} Edit & Send"
    echo -e "  ${RED}3)${NC} Delete Draft"
    echo -e "  ${BLUE}4)${NC} Skip (Review Later)"
    echo -e "  ${RED}5)${NC} Exit"
    echo ""
    
    read -p "Enter your choice (1-5): " choice < /dev/tty
    echo ""
    
    case $choice in
        1)
            echo -e "${YELLOW}Sending email...${NC}"
            
            # Send the email using the draft content
            SEND_RESPONSE=$(curl -s -X POST "${API_URL}/api/emails/send-draft/${DRAFT_ID}" \
                -H "Content-Type: application/json" \
                -d "{\"userId\": \"${USER_ID}\"}" 2>/dev/null)
            
            if echo "$SEND_RESPONSE" | jq -e '.success' > /dev/null 2>&1; then
                MESSAGE_ID=$(echo "$SEND_RESPONSE" | jq -r '.messageId')
                echo -e "${GREEN}✓ Email sent successfully!${NC}"
                echo -e "  Message ID: ${MESSAGE_ID}"
                echo ""
            else
                ERROR=$(echo "$SEND_RESPONSE" | jq -r '.message // "Unknown error"')
                echo -e "${RED}✗ Failed to send email: ${ERROR}${NC}"
                echo ""
            fi
            ;;
        2)
            echo -e "${YELLOW}Opening email for editing...${NC}"
            echo ""
            echo -e "Current subject: ${CYAN}${SUBJECT}${NC}"
            read -p "New subject (press Enter to keep current): " new_subject < /dev/tty
            [ -z "$new_subject" ] && new_subject="$SUBJECT"
            
            echo ""
            echo -e "${YELLOW}Current body:${NC}"
            echo "$BODY"
            echo ""
            echo -e "${YELLOW}Enter new body (type 'END' on a new line when done):${NC}"
            
            new_body=""
            while IFS= read -r line < /dev/tty; do
                [ "$line" = "END" ] && break
                new_body="${new_body}${line}\n"
            done
            
            if [ -z "$new_body" ]; then
                new_body="$BODY"
            fi
            
            echo ""
            echo -e "${YELLOW}Updating and sending email...${NC}"
            
            # Update and send
            UPDATE_RESPONSE=$(curl -s -X POST "${API_URL}/api/emails/send-draft/${DRAFT_ID}" \
                -H "Content-Type: application/json" \
                -d "{
                    \"userId\": \"${USER_ID}\",
                    \"subject\": \"${new_subject}\",
                    \"body\": \"${new_body}\"
                }" 2>/dev/null)
            
            if echo "$UPDATE_RESPONSE" | jq -e '.success' > /dev/null 2>&1; then
                echo -e "${GREEN}✓ Email updated and sent successfully!${NC}"
                echo ""
            else
                ERROR=$(echo "$UPDATE_RESPONSE" | jq -r '.message // "Unknown error"')
                echo -e "${RED}✗ Failed to send email: ${ERROR}${NC}"
                echo ""
            fi
            ;;
        3)
            echo -e "${RED}Deleting draft...${NC}"
            
            DELETE_RESPONSE=$(curl -s -X DELETE "${API_URL}/api/emails/${DRAFT_ID}" \
                -H "Content-Type: application/json" 2>/dev/null)
            
            echo -e "${GREEN}✓ Draft deleted${NC}"
            echo ""
            ;;
        4)
            echo -e "${BLUE}Skipping to next draft...${NC}"
            echo ""
            ;;
        5)
            echo -e "${YELLOW}Exiting...${NC}"
            exit 0
            ;;
        *)
            echo -e "${RED}Invalid choice. Skipping...${NC}"
            echo ""
            ;;
    esac
    
    CURRENT=$((CURRENT + 1))
    
    # Add a separator between drafts
    [ $CURRENT -le $DRAFT_COUNT ] && echo -e "\n${BOLD}${BLUE}Press Enter to continue to next draft...${NC}" && read < /dev/tty
done

echo ""
echo -e "${BOLD}${GREEN}✓ Finished reviewing all drafts!${NC}"
echo ""
