#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
BL# Fetch all draft emails
echo -e "${YELLOW}🔍 Searching for draft emails...${NC}"
echo ""
DRAFTS=$(curl -s "$API_URL/api/emails/drafts?userId=$USER_ID")\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color
BOLD='\033[1m'

API_URL="http://localhost:3001"

# Function to clear screen
clear_screen() {
    clear
}

# Function to pause and wait for user
pause() {
    echo ""
    read -p "Press Enter to continue..."
}

# Function to print header
print_header() {
    clear_screen
    echo -e "${BOLD}${CYAN}╔════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BOLD}${CYAN}║                                                        ║${NC}"
    echo -e "${BOLD}${CYAN}║        📧  DRAFT EMAIL REVIEW TOOL  📧                ║${NC}"
    echo -e "${BOLD}${CYAN}║                                                        ║${NC}"
    echo -e "${BOLD}${CYAN}╚════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

# Function to print section divider
print_divider() {
    echo -e "${BOLD}${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

# Read user ID from .test-user-id file
if [ -f .test-user-id ]; then
  USER_ID=$(cat .test-user-id)
else
  echo -e "${RED}❌ Error: .test-user-id file not found${NC}"
  echo -e "${YELLOW}Please run the Gmail integration test first.${NC}"
  exit 1
fi

print_header
echo -e "${CYAN}👤 User ID:${NC} $USER_ID"
echo ""

# Fetch all draft emails
echo -e "${YELLOW}� Searching for draft emails...${NC}"
echo ""
DRAFTS=$(curl -s "$API_URL/emails/drafts?userId=$USER_ID")

# Check if there are any drafts
DRAFT_COUNT=$(echo $DRAFTS | jq '. | length')

if [ "$DRAFT_COUNT" -eq 0 ]; then
  echo -e "${YELLOW}📭 No draft emails found.${NC}"
  echo -e "${CYAN}💡 Draft emails are created automatically when you receive replies.${NC}"
  echo ""
  pause
  exit 0
fi

echo -e "${GREEN}✅ Found ${BOLD}$DRAFT_COUNT${NC}${GREEN} draft email(s) awaiting review${NC}"
echo ""
pause

# Process each draft
DRAFT_INDEX=0
for draft in $(echo "${DRAFTS}" | jq -r '.[] | @base64'); do
    DRAFT_INDEX=$((DRAFT_INDEX + 1))
    
    # Decode draft
    _jq() {
     echo ${draft} | base64 --decode | jq -r ${1}
    }
    
    DRAFT_ID=$(_jq '.id')
    RECIPIENT=$(_jq '.recipientEmail')
    SUBJECT=$(_jq '.subject')
    BODY=$(_jq '.body')
    THREAD_ID=$(_jq '.gmailThreadId')
    IS_AI=$(_jq '.metadata.isAiGenerated')
    TONE=$(_jq '.metadata.tone')
    CREATED_AT=$(_jq '.createdAt')
    
    # Show draft details
    clear_screen
    print_divider
    echo -e "${BOLD}${MAGENTA}                    📧 DRAFT #$DRAFT_INDEX of $DRAFT_COUNT${NC}"
    print_divider
    echo ""
    
    echo -e "${BOLD}${CYAN}📋 Draft Information:${NC}"
    echo -e "   ${BOLD}ID:${NC} $DRAFT_ID"
    echo -e "   ${BOLD}📤 To:${NC} ${GREEN}$RECIPIENT${NC}"
    echo -e "   ${BOLD}📝 Subject:${NC} $SUBJECT"
    echo -e "   ${BOLD}🤖 AI Generated:${NC} $IS_AI"
    if [ "$TONE" != "null" ]; then
      echo -e "   ${BOLD}🎭 Tone:${NC} $TONE"
    fi
    echo -e "   ${BOLD}📅 Created:${NC} $CREATED_AT"
    echo ""
    
    # Ask if user wants to see thread context
    echo -e "${YELLOW}Would you like to see the conversation history?${NC}"
    echo -e "  ${CYAN}[y]${NC} Yes, show me the thread"
    echo -e "  ${CYAN}[n]${NC} No, skip to draft"
    echo ""
    read -p "Choice: " show_thread
    
    if [[ $show_thread == "y" || $show_thread == "Y" ]]; then
        echo ""
        echo -e "${YELLOW}📜 Loading conversation history...${NC}"
        THREAD=$(curl -s "$API_URL/api/emails/thread/$THREAD_ID?userId=$USER_ID")
        
        echo ""
        print_divider
        echo -e "${BOLD}${CYAN}💬 CONVERSATION HISTORY${NC}"
        print_divider
        echo ""
        
        # Display thread with better formatting
        echo "$THREAD" | jq -r '.[] | 
            "┌─────────────────────────────────────────────────────────\n" +
            "│ 📅 \(.sentAt // .createdAt)\n" +
            "│ 👤 From: \(.recipientEmail)\n" +
            "│ 📧 Subject: \(.subject)\n" +
            "├─────────────────────────────────────────────────────────\n" +
            "│ \(.body | gsub("\n"; "\n│ "))\n" +
            "└─────────────────────────────────────────────────────────\n"'
        
        pause
    fi
    
    # Show the draft email
    clear_screen
    print_divider
    echo -e "${BOLD}${GREEN}✍️  DRAFT EMAIL BODY (Review Before Sending)${NC}"
    print_divider
    echo ""
    echo -e "${CYAN}$BODY${NC}"
    echo ""
    print_divider
    echo ""
    
    # Main action menu
    while true; do
        echo -e "${BOLD}${YELLOW}⚡ What would you like to do with this draft?${NC}"
        echo ""
        echo -e "  ${GREEN}[s]${NC} ${BOLD}Send${NC} this email now"
        echo -e "  ${BLUE}[e]${NC} ${BOLD}Edit${NC} the email content"
        echo -e "  ${MAGENTA}[r]${NC} ${BOLD}Regenerate${NC} with AI (coming soon)"
        echo -e "  ${RED}[d]${NC} ${BOLD}Delete${NC} this draft"
        echo -e "  ${CYAN}[n]${NC} ${BOLD}Next${NC} - Skip to next draft"
        echo -e "  ${YELLOW}[q]${NC} ${BOLD}Quit${NC} - Exit the tool"
        echo ""
        read -p "Your choice: " choice
        echo ""
        
        case $choice in
            s|S)
                echo -e "${YELLOW}📤 Sending email to ${BOLD}$RECIPIENT${NC}${YELLOW}...${NC}"
                SEND_RESULT=$(curl -s -X POST "$API_URL/api/emails/send-draft/$DRAFT_ID" \
                    -H "Content-Type: application/json" \
                    -d "{\"userId\": \"$USER_ID}\")"
                SUCCESS=$(echo $SEND_RESULT | jq -r '.success')
                
                if [ "$SUCCESS" == "true" ]; then
                  MESSAGE_ID=$(echo $SEND_RESULT | jq -r '.messageId')
                  echo -e "${GREEN}✅ Email sent successfully!${NC}"
                  echo -e "${CYAN}   Gmail Message ID: $MESSAGE_ID${NC}"
                else
                  echo -e "${RED}❌ Failed to send email${NC}"
                  echo "$SEND_RESULT" | jq '.'
                fi
                echo ""
                pause
                break
                ;;
            e|E)
                echo -e "${BLUE}📝 Opening editor...${NC}"
                echo -e "${CYAN}💡 Tip: Save and close your editor when done editing${NC}"
                echo ""
                
                # Create temp file with current body
                TEMP_FILE=$(mktemp)
                echo "$BODY" > "$TEMP_FILE"
                
                # Give user a moment to read the tip
                sleep 2
                
                # Open in editor
                ${EDITOR:-nano} "$TEMP_FILE"
                
                # Read edited content
                NEW_BODY=$(cat "$TEMP_FILE")
                rm "$TEMP_FILE"
                
                # Update draft
                echo ""
                echo -e "${YELLOW}💾 Saving changes...${NC}"
                UPDATE_RESULT=$(curl -s -X PATCH "$API_URL/api/emails/drafts/$DRAFT_ID" \
                  -H "Content-Type: application/json" \
                  -d "{\"body\": $(echo "$NEW_BODY" | jq -Rs .)}")
                
                echo -e "${GREEN}✅ Draft updated successfully${NC}"
                
                # Update BODY variable for display
                BODY="$NEW_BODY"
                
                echo ""
                echo -e "${CYAN}Would you like to:${NC}"
                echo -e "  ${GREEN}[s]${NC} Send the updated draft"
                echo -e "  ${BLUE}[v]${NC} View the updated draft"
                echo -e "  ${CYAN}[m]${NC} Back to main menu"
                echo ""
                read -p "Choice: " edit_choice
                
                case $edit_choice in
                    s|S)
                        echo ""
                        echo -e "${YELLOW}📤 Sending updated email...${NC}"
                        SEND_RESULT=$(curl -s -X POST "$API_URL/api/emails/send-draft/$DRAFT_ID" \
                            -H "Content-Type: application/json" \
                            -d "{\"userId\": \"$USER_ID}\")"
                        SUCCESS=$(echo $SEND_RESULT | jq -r '.success')
                        
                        if [ "$SUCCESS" == "true" ]; then
                          MESSAGE_ID=$(echo $SEND_RESULT | jq -r '.messageId')
                          echo -e "${GREEN}✅ Email sent successfully!${NC}"
                          echo -e "${CYAN}   Gmail Message ID: $MESSAGE_ID${NC}"
                          pause
                          break
                        else
                          echo -e "${RED}❌ Failed to send email${NC}"
                          pause
                        fi
                        ;;
                    v|V)
                        clear_screen
                        print_divider
                        echo -e "${BOLD}${GREEN}✍️  UPDATED DRAFT EMAIL${NC}"
                        print_divider
                        echo ""
                        echo -e "${CYAN}$BODY${NC}"
                        echo ""
                        print_divider
                        pause
                        ;;
                    *)
                        echo -e "${CYAN}Returning to main menu...${NC}"
                        sleep 1
                        clear_screen
                        print_divider
                        echo -e "${BOLD}${GREEN}✍️  DRAFT EMAIL BODY${NC}"
                        print_divider
                        echo ""
                        echo -e "${CYAN}$BODY${NC}"
                        echo ""
                        print_divider
                        echo ""
                        ;;
                esac
                ;;
            r|R)
                echo -e "${MAGENTA}🤖 AI Regeneration feature coming soon!${NC}"
                echo -e "${CYAN}This will allow you to regenerate the email with different tone or style.${NC}"
                pause
                ;;
            d|D)
                echo -e "${RED}⚠️  Are you sure you want to delete this draft?${NC}"
                echo -e "  ${RED}[y]${NC} Yes, delete it"
                echo -e "  ${GREEN}[n]${NC} No, keep it"
                echo ""
                read -p "Confirm: " confirm
                
                if [[ $confirm == "y" || $confirm == "Y" ]]; then
                    echo ""
                    echo -e "${YELLOW}🗑️  Deleting draft...${NC}"
                    curl -s -X DELETE "$API_URL/api/emails/$DRAFT_ID"
                    echo -e "${GREEN}✅ Draft deleted${NC}"
                    pause
                    break
                else
                    echo -e "${GREEN}✅ Draft kept${NC}"
                    echo ""
                fi
                ;;
            n|N)
                echo -e "${CYAN}⏭️  Moving to next draft...${NC}"
                sleep 1
                break
                ;;
            q|Q)
                clear_screen
                echo ""
                echo -e "${BOLD}${CYAN}╔════════════════════════════════════════╗${NC}"
                echo -e "${BOLD}${CYAN}║                                        ║${NC}"
                echo -e "${BOLD}${CYAN}║  👋 Thanks for using Draft Review!   ║${NC}"
                echo -e "${BOLD}${CYAN}║                                        ║${NC}"
                echo -e "${BOLD}${CYAN}╚════════════════════════════════════════╝${NC}"
                echo ""
                exit 0
                ;;
            *)
                echo -e "${RED}❌ Invalid option. Please try again.${NC}"
                echo ""
                ;;
        esac
    done
done

# All drafts reviewed
clear_screen
echo ""
print_divider
echo -e "${BOLD}${GREEN}           🎉 ALL DRAFTS REVIEWED! 🎉${NC}"
print_divider
echo ""
echo -e "${CYAN}You've reviewed all ${BOLD}$DRAFT_COUNT${NC}${CYAN} draft email(s).${NC}"
echo -e "${YELLOW}Great job staying on top of your communications! 📧${NC}"
echo ""
print_divider
echo ""
