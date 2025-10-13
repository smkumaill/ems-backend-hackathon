#!/bin/bash

# Send Event Management Email - Interactive Script
# This script sends a realistic event-related email to test the full workflow

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m'
BOLD='\033[1m'

API_URL="http://localhost:3001"

clear
echo -e "${BOLD}${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}${BLUE}║                                                            ║${NC}"
echo -e "${BOLD}${BLUE}║          📧 Send Event Management Email                    ║${NC}"
echo -e "${BOLD}${BLUE}║         Interactive Event Email Testing Tool              ║${NC}"
echo -e "${BOLD}${BLUE}║                                                            ║${NC}"
echo -e "${BOLD}${BLUE}╚════════════════════════════════════════════════════════════╝${NC}\n"

echo -e "${CYAN}This script will guide you through sending realistic event management emails${NC}"
echo -e "${CYAN}to test the complete AI auto-response workflow.${NC}\n"

echo -e "${YELLOW}Press Enter to continue...${NC}"
read < /dev/tty

# Step 1: Check server
echo -e "\n${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${BLUE}Step 1: Verify Server Status${NC}"
echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${YELLOW}🔍 Checking if server is running...${NC}"
if curl -s "$API_URL" > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Server is running at $API_URL${NC}"
else
    echo -e "${RED}❌ Server is not running!${NC}"
    echo -e "${YELLOW}Please start the server with: npm run start:dev${NC}"
    exit 1
fi

echo -e "\n${YELLOW}Press Enter to continue...${NC}"
read < /dev/tty

# Step 2: Load user
echo -e "\n${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${BLUE}Step 2: User Account Setup${NC}"
echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${CYAN}Do you want to use existing user or create new? (existing/new)${NC}"
read -p "> " USER_CHOICE < /dev/tty

if [ "$USER_CHOICE" = "new" ]; then
    echo -e "\n${YELLOW}📝 Creating new user account...${NC}\n"
    
    echo -e "${CYAN}Enter email for new user:${NC}"
    read -p "> " USER_EMAIL < /dev/tty
    
    echo -e "\n${CYAN}Enter name for new user:${NC}"
    read -p "> " USER_NAME < /dev/tty
    
    echo -e "\n${YELLOW}🔄 Creating user...${NC}"
    USER_RESPONSE=$(curl -s -X POST "$API_URL/users" \
      -H "Content-Type: application/json" \
      -d "{\"email\":\"$USER_EMAIL\",\"name\":\"$USER_NAME\"}")
    
    USER_ID=$(echo $USER_RESPONSE | jq -r '.id')
    
    if [ -z "$USER_ID" ] || [ "$USER_ID" = "null" ]; then
        echo -e "${RED}❌ Failed to create user${NC}"
        echo "Response: $USER_RESPONSE"
        exit 1
    fi
    
    echo -e "${GREEN}✅ User created successfully!${NC}"
    echo -e "${CYAN}User ID: $USER_ID${NC}"
    echo -e "${CYAN}Email: $USER_EMAIL${NC}"
    
    # Save user ID
    echo "$USER_ID" > .test-user-id
    echo -e "${GREEN}💾 Saved to .test-user-id${NC}"
    
    # New users need to connect Gmail
    echo -e "\n${YELLOW}⚠️  This user needs to connect Gmail first!${NC}"
    echo -e "${CYAN}Redirecting to Gmail connection...${NC}\n"
    echo -e "${YELLOW}Press Enter to continue...${NC}"
    read < /dev/tty
    
    # Get auth URL
    AUTH_URL_RESPONSE=$(curl -s "$API_URL/gmail/auth/url?userId=$USER_ID")
    AUTH_URL=$(echo "$AUTH_URL_RESPONSE" | jq -r '.authUrl')
    
    if [ -z "$AUTH_URL" ] || [ "$AUTH_URL" = "null" ]; then
        echo -e "${RED}❌ Failed to get Gmail authorization URL${NC}"
        exit 1
    fi
    
    echo -e "${BOLD}${YELLOW}📧 Gmail Connection Required${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
    echo -e "${CYAN}1. Open this URL in your browser:${NC}"
    echo -e "${MAGENTA}$AUTH_URL${NC}\n"
    echo -e "${CYAN}2. Sign in with your Google account${NC}"
    echo -e "${CYAN}3. Grant permissions to the app${NC}"
    echo -e "${CYAN}4. Copy the authorization code from the URL${NC}\n"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
    
    echo -e "${YELLOW}After authorization, paste the code here:${NC}"
    read -p "> " AUTH_CODE < /dev/tty
    
    echo -e "\n${YELLOW}🔄 Connecting Gmail account...${NC}"
    CONNECT_RESPONSE=$(curl -s -X POST "$API_URL/gmail/auth/callback" \
      -H "Content-Type: application/json" \
      -d "{\"userId\":\"$USER_ID\",\"code\":\"$AUTH_CODE\"}")
    
    SUCCESS=$(echo "$CONNECT_RESPONSE" | jq -r '.success')
    
    if [ "$SUCCESS" = "true" ]; then
        GMAIL_EMAIL=$(echo "$CONNECT_RESPONSE" | jq -r '.email')
        echo -e "${GREEN}✅ Gmail connected successfully!${NC}"
        echo -e "${CYAN}Connected Email: $GMAIL_EMAIL${NC}\n"
    else
        echo -e "${RED}❌ Failed to connect Gmail${NC}"
        echo "Response: $CONNECT_RESPONSE"
        exit 1
    fi
    
else
    # Use existing user
    if [ -f ".test-user-id" ]; then
        USER_ID=$(cat .test-user-id)
        echo -e "\n${GREEN}✅ Found saved user ID: ${CYAN}$USER_ID${NC}"
        
        # Verify user exists
        USER_INFO=$(curl -s "$API_URL/users/$USER_ID")
        USER_EMAIL=$(echo "$USER_INFO" | jq -r '.email')
        USER_NAME=$(echo "$USER_INFO" | jq -r '.name')
        
        if [ -z "$USER_EMAIL" ] || [ "$USER_EMAIL" = "null" ]; then
            echo -e "${RED}❌ Saved user not found in database${NC}"
            echo -e "${YELLOW}Please run this script again and create a new user${NC}"
            exit 1
        fi
        
        echo -e "${CYAN}Name: $USER_NAME${NC}"
        echo -e "${CYAN}Email: $USER_EMAIL${NC}"
        
        echo -e "\n${YELLOW}Use this user? (y/n)${NC}"
        read -p "> " USE_SAVED < /dev/tty
        
        if [ "$USE_SAVED" != "y" ] && [ "$USE_SAVED" != "Y" ]; then
            # Show list of users
            echo -e "\n${CYAN}📋 Fetching all users...${NC}"
            USERS=$(curl -s "$API_URL/users")
            
            echo -e "\n${BOLD}${CYAN}Available Users:${NC}"
            echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
            echo "$USERS" | jq -r '.[] | "  \(.id) - \(.email) (\(.name))"'
            echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
            
            echo -e "${YELLOW}Enter user ID to use:${NC}"
            read -p "> " USER_ID < /dev/tty
            
            # Save the selected user ID
            echo "$USER_ID" > .test-user-id
            echo -e "${GREEN}💾 Saved to .test-user-id${NC}"
            
            # Get user info
            USER_INFO=$(curl -s "$API_URL/users/$USER_ID")
            USER_EMAIL=$(echo "$USER_INFO" | jq -r '.email')
            USER_NAME=$(echo "$USER_INFO" | jq -r '.name')
            
            echo -e "${GREEN}✅ Selected user: $USER_NAME ($USER_EMAIL)${NC}"
        fi
    else
        # No saved user, show list
        echo -e "\n${CYAN}📋 Fetching all users...${NC}"
        USERS=$(curl -s "$API_URL/users")
        USER_COUNT=$(echo "$USERS" | jq '. | length')
        
        if [ "$USER_COUNT" -eq 0 ]; then
            echo -e "${YELLOW}⚠️  No users found in database${NC}"
            echo -e "${CYAN}Please run this script again and create a new user${NC}"
            exit 1
        fi
        
        echo -e "\n${BOLD}${CYAN}Available Users:${NC}"
        echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
        echo "$USERS" | jq -r '.[] | "  \(.id) - \(.email) (\(.name))"'
        echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
        
        echo -e "${YELLOW}Enter user ID to use:${NC}"
        read -p "> " USER_ID < /dev/tty
        
        # Save the user ID
        echo "$USER_ID" > .test-user-id
        echo -e "${GREEN}💾 Saved to .test-user-id${NC}"
        
        # Get user info
        USER_INFO=$(curl -s "$API_URL/users/$USER_ID")
        USER_EMAIL=$(echo "$USER_INFO" | jq -r '.email')
        USER_NAME=$(echo "$USER_INFO" | jq -r '.name')
        
        echo -e "${GREEN}✅ Selected user: $USER_NAME ($USER_EMAIL)${NC}"
    fi
fi

echo -e "\n${YELLOW}Press Enter to continue...${NC}"
read < /dev/tty

# Step 3: Check Gmail connection
echo -e "\n${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${BLUE}Step 3: Verify Gmail Connection${NC}"
echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${YELLOW}🔍 Checking Gmail connection status...${NC}"
GMAIL_STATUS=$(curl -s "$API_URL/gmail/status/$USER_ID")
CONNECTED=$(echo "$GMAIL_STATUS" | jq -r '.connected')
GMAIL_EMAIL=$(echo "$GMAIL_STATUS" | jq -r '.email')

if [ "$CONNECTED" != "true" ]; then
    echo -e "${RED}❌ Gmail is not connected for this user${NC}"
    echo -e "${YELLOW}Please run test-gmail-interactive.sh first to connect Gmail${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Gmail is connected!${NC}"
echo -e "${CYAN}Connected Email: $GMAIL_EMAIL${NC}"

echo -e "\n${YELLOW}Press Enter to continue...${NC}"
read < /dev/tty

# Step 4: Email type selection
echo -e "\n${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${BLUE}Step 4: Choose Email Template${NC}"
echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${CYAN}Select the type of event email you want to send:${NC}\n"
echo -e "  ${GREEN}1)${NC} ${BOLD}Venue Inquiry${NC}"
echo -e "     ${CYAN}→ Request venue availability for corporate conference${NC}"
echo -e "     ${YELLOW}Ideal for testing vendor communication${NC}\n"

echo -e "  ${GREEN}2)${NC} ${BOLD}Catering Quote Request${NC}"
echo -e "     ${CYAN}→ Request catering services for wedding reception${NC}"
echo -e "     ${YELLOW}Includes detailed menu requirements${NC}\n"

echo -e "  ${GREEN}3)${NC} ${BOLD}Photography Services${NC}"
echo -e "     ${CYAN}→ Inquire about event photography for product launch${NC}"
echo -e "     ${YELLOW}Professional corporate event inquiry${NC}\n"

echo -e "  ${GREEN}4)${NC} ${BOLD}DJ/Entertainment Booking${NC}"
echo -e "     ${CYAN}→ Book entertainment for birthday celebration${NC}"
echo -e "     ${YELLOW}Fun event with music requirements${NC}\n"

echo -e "  ${GREEN}5)${NC} ${BOLD}Event Planning Follow-up${NC}"
echo -e "     ${CYAN}→ Follow up on previous inquiry${NC}"
echo -e "     ${YELLOW}Good for testing conversation continuity${NC}\n"

echo -e "  ${GREEN}6)${NC} ${BOLD}Custom Email${NC}"
echo -e "     ${CYAN}→ Write your own custom email${NC}"
echo -e "     ${YELLOW}Full control over content${NC}\n"

read -p "Enter your choice (1-6): " EMAIL_TYPE < /dev/tty
echo ""

# Step 5: Get recipient
echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${BLUE}Step 5: Specify Recipient${NC}"
echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${CYAN}Who should receive this email?${NC}\n"

echo -e "${BOLD}${YELLOW}📌 Testing Option (Recommended):${NC}"
echo -e "${CYAN}─────────────────────────────────────────────────────────${NC}"
echo -e "  ${GREEN}→${NC} Send to yourself: ${BOLD}$GMAIL_EMAIL${NC}"
echo -e "  ${GREEN}→${NC} Best for testing the workflow"
echo -e "  ${GREEN}→${NC} You can reply and see AI response"
echo -e "  ${GREEN}→${NC} No external email required\n"

echo -e "${BOLD}${YELLOW}📧 Production Option:${NC}"
echo -e "${CYAN}─────────────────────────────────────────────────────────${NC}"
echo -e "  ${GREEN}→${NC} Send to actual vendor/client"
echo -e "  ${GREEN}→${NC} Real-world scenario"
echo -e "  ${GREEN}→${NC} They will receive the email"
echo -e "  ${GREEN}→${NC} Their reply triggers AI response\n"

echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"

while true; do
    echo -e "${BOLD}Enter recipient email address:${NC}"
    echo -e "${CYAN}(Press Enter to send to yourself: $GMAIL_EMAIL)${NC}"
    read -p "> " RECIPIENT_EMAIL < /dev/tty
    
    if [ -z "$RECIPIENT_EMAIL" ]; then
        RECIPIENT_EMAIL=$GMAIL_EMAIL
        echo -e "\n${GREEN}✅ Recipient: Yourself${NC}"
        echo -e "${CYAN}   Email: $RECIPIENT_EMAIL${NC}"
        echo -e "${MAGENTA}   💡 Perfect for testing!${NC}"
        break
    else
        # Validate email format
        if echo "$RECIPIENT_EMAIL" | grep -Eq '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'; then
            echo -e "\n${GREEN}✅ Recipient: External Party${NC}"
            echo -e "${CYAN}   Email: $RECIPIENT_EMAIL${NC}"
            
            # Confirm sending to external email
            if [ "$RECIPIENT_EMAIL" != "$GMAIL_EMAIL" ]; then
                echo -e "\n${YELLOW}⚠️  You're about to send to an external email address.${NC}"
                echo -e "${CYAN}   They will receive this email and may reply.${NC}"
                echo -e "${BOLD}   Continue? (y/n)${NC}"
                read -p "> " CONFIRM_RECIPIENT < /dev/tty
                
                if [ "$CONFIRM_RECIPIENT" = "y" ] || [ "$CONFIRM_RECIPIENT" = "Y" ]; then
                    echo -e "${GREEN}✅ Confirmed${NC}"
                    break
                else
                    echo -e "${YELLOW}Let's try again...${NC}\n"
                    continue
                fi
            else
                break
            fi
        else
            echo -e "\n${RED}❌ Invalid email format!${NC}"
            echo -e "${YELLOW}Please enter a valid email address (e.g., user@example.com)${NC}\n"
        fi
    fi
done

echo -e "\n${YELLOW}Press Enter to continue...${NC}"
read < /dev/tty

# Prepare email content based on type
case $EMAIL_TYPE in
    1)
        SUBJECT="Venue Inquiry for Corporate Event - June 2026"
        RECIPIENT_NAME="Venue Manager"
        BODY_TEXT="Dear Venue Manager,

I hope this email finds you well. I am reaching out on behalf of our company to inquire about venue availability for an upcoming corporate event.

Event Details:
• Date: June 15-16, 2026
• Expected Guests: 200-250 people
• Event Type: Annual Company Conference
• Duration: 2 days (full day sessions)

Requirements:
✓ Main conference hall with AV equipment
✓ 3 breakout rooms for workshops
✓ Catering facilities for breakfast, lunch, and refreshments
✓ Adequate parking for attendees
✓ High-speed WiFi connectivity

Could you please provide:
1. Availability for the mentioned dates
2. Venue capacity and room configurations
3. Pricing packages (full venue rental)
4. Catering options and costs
5. Any additional services you offer

We would also appreciate the opportunity to schedule a site visit to discuss our requirements in detail.

Thank you for your time and consideration. I look forward to hearing from you soon.

Best regards,
Event Management Team"

        HTML_BODY="<div style='font-family: Arial, sans-serif; max-width: 600px; padding: 20px; color: #333;'>
<h2 style='color: #2c3e50; border-bottom: 3px solid #3498db; padding-bottom: 10px;'>🏢 Venue Inquiry for Corporate Event</h2>

<p>Dear <strong>Venue Manager</strong>,</p>

<p>I hope this email finds you well. I am reaching out on behalf of our company to inquire about venue availability for an upcoming corporate event.</p>

<div style='background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #2c3e50; margin-top: 0;'>📅 Event Details</h3>
<ul style='list-style: none; padding-left: 0;'>
<li>📆 <strong>Date:</strong> June 15-16, 2026</li>
<li>👥 <strong>Expected Guests:</strong> 200-250 people</li>
<li>🎯 <strong>Event Type:</strong> Annual Company Conference</li>
<li>⏱️ <strong>Duration:</strong> 2 days (full day sessions)</li>
</ul>
</div>

<div style='background: #e8f5e9; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #2c3e50; margin-top: 0;'>✅ Requirements</h3>
<ul>
<li>Main conference hall with AV equipment</li>
<li>3 breakout rooms for workshops</li>
<li>Catering facilities for breakfast, lunch, and refreshments</li>
<li>Adequate parking for attendees</li>
<li>High-speed WiFi connectivity</li>
</ul>
</div>

<h3 style='color: #2c3e50;'>📋 Information Needed</h3>
<ol>
<li>Availability for the mentioned dates</li>
<li>Venue capacity and room configurations</li>
<li>Pricing packages (full venue rental)</li>
<li>Catering options and costs</li>
<li>Any additional services you offer</li>
</ol>

<p>We would also appreciate the opportunity to schedule a <strong>site visit</strong> to discuss our requirements in detail.</p>

<p style='margin-top: 30px;'>Thank you for your time and consideration. I look forward to hearing from you soon.</p>

<p style='color: #7f8c8d; margin-top: 20px;'>Best regards,<br><strong>Event Management Team</strong></p>

<hr style='border: none; border-top: 1px solid #ddd; margin: 20px 0;'>
<p style='color: #95a5a6; font-size: 12px; text-align: center;'>Sent from EMS - Event Management System</p>
</div>"
        ;;
    
    2)
        SUBJECT="Catering Services Quote Request - Wedding Reception"
        RECIPIENT_NAME="Catering Manager"
        BODY_TEXT="Dear Catering Manager,

I hope you're doing well. We are organizing a wedding reception and would like to request a quote for your catering services.

Event Details:
• Event: Wedding Reception
• Date: August 20, 2026
• Time: 6:00 PM - 11:00 PM
• Expected Guests: 150 people
• Venue: Grand Ballroom, Downtown

Catering Requirements:
✓ Welcome drinks and appetizers
✓ 3-course sit-down dinner
✓ Vegetarian and vegan options (20% of guests)
✓ Dessert station with wedding cake
✓ Open bar service
✓ Wait staff and bartenders

Menu Preferences:
• Appetizers: Mix of hot and cold options
• Main Course: Choice of chicken, beef, or fish
• Dietary Accommodations: Halal, kosher options needed
• Beverages: Soft drinks, juices, coffee, tea

Additional Information:
- Budget Range: $75-100 per person
- Service Style: Plated dinner service
- Setup/Cleanup: Included in quote

Could you please provide:
1. Available menu options within our budget
2. Complete pricing breakdown
3. Sample menu suggestions
4. Tasting session availability
5. Staff-to-guest ratio
6. Cancellation and payment policies

We would love to schedule a consultation to discuss menu options and see sample presentations.

Looking forward to your response.

Warm regards,
Event Coordinator"

        HTML_BODY="<div style='font-family: Arial, sans-serif; max-width: 600px; padding: 20px; color: #333;'>
<h2 style='color: #c2185b; border-bottom: 3px solid #e91e63; padding-bottom: 10px;'>🍽️ Catering Services Quote Request</h2>

<p>Dear <strong>Catering Manager</strong>,</p>

<p>I hope you're doing well. We are organizing a wedding reception and would like to request a quote for your catering services.</p>

<div style='background: #fce4ec; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #c2185b; margin-top: 0;'>💒 Event Details</h3>
<ul style='list-style: none; padding-left: 0;'>
<li>🎊 <strong>Event:</strong> Wedding Reception</li>
<li>📆 <strong>Date:</strong> August 20, 2026</li>
<li>🕕 <strong>Time:</strong> 6:00 PM - 11:00 PM</li>
<li>👥 <strong>Expected Guests:</strong> 150 people</li>
<li>📍 <strong>Venue:</strong> Grand Ballroom, Downtown</li>
</ul>
</div>

<div style='background: #fff3e0; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #e65100; margin-top: 0;'>✅ Catering Requirements</h3>
<ul>
<li>Welcome drinks and appetizers</li>
<li>3-course sit-down dinner</li>
<li>Vegetarian and vegan options (20% of guests)</li>
<li>Dessert station with wedding cake</li>
<li>Open bar service</li>
<li>Wait staff and bartenders</li>
</ul>
</div>

<div style='background: #f3e5f5; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #6a1b9a; margin-top: 0;'>🍴 Menu Preferences</h3>
<ul>
<li><strong>Appetizers:</strong> Mix of hot and cold options</li>
<li><strong>Main Course:</strong> Choice of chicken, beef, or fish</li>
<li><strong>Dietary:</strong> Halal, kosher options needed</li>
<li><strong>Beverages:</strong> Soft drinks, juices, coffee, tea</li>
</ul>
</div>

<div style='background: #e8f5e9; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #2e7d32; margin-top: 0;'>💰 Additional Information</h3>
<ul>
<li><strong>Budget Range:</strong> $75-100 per person</li>
<li><strong>Service Style:</strong> Plated dinner service</li>
<li><strong>Setup/Cleanup:</strong> Included in quote</li>
</ul>
</div>

<h3 style='color: #c2185b;'>📋 Please Provide</h3>
<ol>
<li>Available menu options within our budget</li>
<li>Complete pricing breakdown</li>
<li>Sample menu suggestions</li>
<li>Tasting session availability</li>
<li>Staff-to-guest ratio</li>
<li>Cancellation and payment policies</li>
</ol>

<p>We would love to schedule a <strong>consultation</strong> to discuss menu options and see sample presentations.</p>

<p style='margin-top: 30px;'>Looking forward to your response.</p>

<p style='color: #7f8c8d; margin-top: 20px;'>Warm regards,<br><strong>Event Coordinator</strong></p>

<hr style='border: none; border-top: 1px solid #ddd; margin: 20px 0;'>
<p style='color: #95a5a6; font-size: 12px; text-align: center;'>Sent from EMS - Event Management System</p>
</div>"
        ;;
    
    3)
        SUBJECT="Photography Services Inquiry - Product Launch Event"
        RECIPIENT_NAME="Photography Studio"
        BODY_TEXT="Dear Photography Team,

I'm reaching out to inquire about your photography services for an upcoming product launch event.

Event Information:
• Event: Tech Product Launch
• Date: September 10, 2026
• Time: 3:00 PM - 8:00 PM
• Venue: Tech Hub Convention Center
• Expected Attendees: 300+

Photography Requirements:
✓ Event coverage (arrival, presentations, networking)
✓ Product showcase and demo station photos
✓ Executive portraits and headshots
✓ Candid shots of attendees
✓ Group photos with VIP guests
✓ Behind-the-scenes coverage

Deliverables Needed:
• High-resolution edited images (minimum 200 photos)
• Same-day social media preview (20-30 photos)
• Full gallery delivery within 5 business days
• Rights for commercial use in marketing materials
• Optional: Short highlight video (2-3 minutes)

Budget: $2,000 - $3,500

Questions:
1. Are you available on September 10, 2026?
2. How many photographers would you assign?
3. What's your turnaround time for edited photos?
4. Can you provide same-day previews for social media?
5. Do you include video services?
6. Can we see your portfolio of corporate events?

Please share your pricing packages and portfolio samples.

Best regards,
Marketing & Events Team"

        HTML_BODY="<div style='font-family: Arial, sans-serif; max-width: 600px; padding: 20px; color: #333;'>
<h2 style='color: #1976d2; border-bottom: 3px solid #2196f3; padding-bottom: 10px;'>📸 Photography Services Inquiry</h2>

<p>Dear <strong>Photography Team</strong>,</p>

<p>I'm reaching out to inquire about your photography services for an upcoming product launch event.</p>

<div style='background: #e3f2fd; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #1976d2; margin-top: 0;'>🚀 Event Information</h3>
<ul style='list-style: none; padding-left: 0;'>
<li>🎯 <strong>Event:</strong> Tech Product Launch</li>
<li>📆 <strong>Date:</strong> September 10, 2026</li>
<li>🕒 <strong>Time:</strong> 3:00 PM - 8:00 PM</li>
<li>📍 <strong>Venue:</strong> Tech Hub Convention Center</li>
<li>👥 <strong>Expected Attendees:</strong> 300+</li>
</ul>
</div>

<div style='background: #fff9c4; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #f57f17; margin-top: 0;'>📷 Photography Requirements</h3>
<ul>
<li>Event coverage (arrival, presentations, networking)</li>
<li>Product showcase and demo station photos</li>
<li>Executive portraits and headshots</li>
<li>Candid shots of attendees</li>
<li>Group photos with VIP guests</li>
<li>Behind-the-scenes coverage</li>
</ul>
</div>

<div style='background: #f3e5f5; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #7b1fa2; margin-top: 0;'>📦 Deliverables Needed</h3>
<ul>
<li>High-resolution edited images (minimum 200 photos)</li>
<li>Same-day social media preview (20-30 photos)</li>
<li>Full gallery delivery within 5 business days</li>
<li>Rights for commercial use in marketing materials</li>
<li>Optional: Short highlight video (2-3 minutes)</li>
</ul>
</div>

<div style='background: #e8f5e9; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<p style='margin: 0; font-size: 18px;'><strong>💰 Budget:</strong> $2,000 - $3,500</p>
</div>

<h3 style='color: #1976d2;'>❓ Questions</h3>
<ol>
<li>Are you available on September 10, 2026?</li>
<li>How many photographers would you assign?</li>
<li>What's your turnaround time for edited photos?</li>
<li>Can you provide same-day previews for social media?</li>
<li>Do you include video services?</li>
<li>Can we see your portfolio of corporate events?</li>
</ol>

<p>Please share your <strong>pricing packages</strong> and <strong>portfolio samples</strong>.</p>

<p style='color: #7f8c8d; margin-top: 30px;'>Best regards,<br><strong>Marketing & Events Team</strong></p>

<hr style='border: none; border-top: 1px solid #ddd; margin: 20px 0;'>
<p style='color: #95a5a6; font-size: 12px; text-align: center;'>Sent from EMS - Event Management System</p>
</div>"
        ;;
    
    4)
        SUBJECT="DJ/Entertainment Booking - Birthday Celebration"
        RECIPIENT_NAME="Entertainment Agency"
        BODY_TEXT="Dear Entertainment Team,

I'm planning a milestone birthday celebration and would like to inquire about booking a DJ for the event.

Event Details:
• Occasion: 40th Birthday Party
• Date: October 5, 2026
• Time: 7:00 PM - 1:00 AM
• Venue: Private Estate Garden
• Expected Guests: 100 people
• Age Range: 30-50 years old

Music Requirements:
✓ Mix of classic hits (80s, 90s, 2000s)
✓ Current Top 40 and dance music
✓ Some jazz/lounge music for dinner hour
✓ Ability to take song requests
✓ Wireless microphone for speeches/toasts

Equipment Needed:
• Professional sound system
• DJ booth setup
• Wireless microphone (2)
• Dance floor lighting
• Optional: Fog machine for dance floor

Budget: $1,500 - $2,500

Additional Services:
- MC duties for announcements
- Custom playlist creation
- Coordination with other vendors
- Backup equipment

Please provide:
1. Availability for October 5, 2026
2. DJ profiles/experience
3. Sample playlists or music style
4. Equipment included in package
5. Setup and breakdown timing
6. Pricing and payment terms

Would love to discuss music preferences and see/hear samples of your work.

Looking forward to your response!

Best,
Party Planner"

        HTML_BODY="<div style='font-family: Arial, sans-serif; max-width: 600px; padding: 20px; color: #333;'>
<h2 style='color: #ff6f00; border-bottom: 3px solid #ff9800; padding-bottom: 10px;'>🎵 DJ/Entertainment Booking Inquiry</h2>

<p>Dear <strong>Entertainment Team</strong>,</p>

<p>I'm planning a milestone birthday celebration and would like to inquire about booking a DJ for the event.</p>

<div style='background: #fff3e0; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #e65100; margin-top: 0;'>🎉 Event Details</h3>
<ul style='list-style: none; padding-left: 0;'>
<li>🎂 <strong>Occasion:</strong> 40th Birthday Party</li>
<li>📆 <strong>Date:</strong> October 5, 2026</li>
<li>🕖 <strong>Time:</strong> 7:00 PM - 1:00 AM</li>
<li>🏡 <strong>Venue:</strong> Private Estate Garden</li>
<li>👥 <strong>Expected Guests:</strong> 100 people</li>
<li>👨‍👩‍👧‍👦 <strong>Age Range:</strong> 30-50 years old</li>
</ul>
</div>

<div style='background: #e1f5fe; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #0277bd; margin-top: 0;'>🎶 Music Requirements</h3>
<ul>
<li>Mix of classic hits (80s, 90s, 2000s)</li>
<li>Current Top 40 and dance music</li>
<li>Some jazz/lounge music for dinner hour</li>
<li>Ability to take song requests</li>
<li>Wireless microphone for speeches/toasts</li>
</ul>
</div>

<div style='background: #f3e5f5; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #6a1b9a; margin-top: 0;'>🎛️ Equipment Needed</h3>
<ul>
<li>Professional sound system</li>
<li>DJ booth setup</li>
<li>Wireless microphone (2)</li>
<li>Dance floor lighting</li>
<li>Optional: Fog machine for dance floor</li>
</ul>
</div>

<div style='background: #e8f5e9; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<p style='margin: 0; font-size: 18px;'><strong>💰 Budget:</strong> $1,500 - $2,500</p>
</div>

<div style='background: #fce4ec; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #c2185b; margin-top: 0;'>➕ Additional Services</h3>
<ul>
<li>MC duties for announcements</li>
<li>Custom playlist creation</li>
<li>Coordination with other vendors</li>
<li>Backup equipment</li>
</ul>
</div>

<h3 style='color: #ff6f00;'>📋 Please Provide</h3>
<ol>
<li>Availability for October 5, 2026</li>
<li>DJ profiles/experience</li>
<li>Sample playlists or music style</li>
<li>Equipment included in package</li>
<li>Setup and breakdown timing</li>
<li>Pricing and payment terms</li>
</ol>

<p>Would love to discuss music preferences and see/hear samples of your work.</p>

<p style='margin-top: 30px;'>Looking forward to your response!</p>

<p style='color: #7f8c8d; margin-top: 20px;'>Best,<br><strong>Party Planner</strong></p>

<hr style='border: none; border-top: 1px solid #ddd; margin: 20px 0;'>
<p style='color: #95a5a6; font-size: 12px; text-align: center;'>Sent from EMS - Event Management System</p>
</div>"
        ;;
    
    5)
        SUBJECT="Follow-up: Event Planning Discussion"
        RECIPIENT_NAME=""
        BODY_TEXT="Hi there,

I wanted to follow up on our previous conversation regarding the event services we discussed.

I hope you've had a chance to review the details I sent over. I'm excited about the possibility of working together and would love to move forward with the planning.

A few updates on our end:
• We've confirmed the event date: July 12, 2026
• Guest count is now finalized at 180 people
• Budget has been approved
• Additional requirements have been clarified

Next Steps:
1. Review your proposal/quote
2. Schedule a meeting to discuss details
3. Finalize contract and terms
4. Begin detailed planning phase

Could you please let me know:
- Status of the quote you were preparing
- Your availability for a call this week
- Any questions you might have
- Timeline for moving forward

I'm available for a call on:
• Tuesday, 2:00 PM - 4:00 PM
• Wednesday, 10:00 AM - 12:00 PM
• Thursday, 3:00 PM - 5:00 PM

Looking forward to hearing from you soon!

Best regards,
Event Planning Team"

        HTML_BODY="<div style='font-family: Arial, sans-serif; max-width: 600px; padding: 20px; color: #333;'>
<h2 style='color: #00897b; border-bottom: 3px solid #009688; padding-bottom: 10px;'>🔄 Follow-up: Event Planning Discussion</h2>

<p>Hi there,</p>

<p>I wanted to follow up on our previous conversation regarding the event services we discussed.</p>

<p>I hope you've had a chance to review the details I sent over. I'm excited about the possibility of working together and would love to move forward with the planning.</p>

<div style='background: #e0f2f1; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #00695c; margin-top: 0;'>📢 Updates on Our End</h3>
<ul>
<li>✅ We've confirmed the event date: <strong>July 12, 2026</strong></li>
<li>✅ Guest count is now finalized at <strong>180 people</strong></li>
<li>✅ Budget has been approved</li>
<li>✅ Additional requirements have been clarified</li>
</ul>
</div>

<div style='background: #fff9c4; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #f57f17; margin-top: 0;'>👣 Next Steps</h3>
<ol>
<li>Review your proposal/quote</li>
<li>Schedule a meeting to discuss details</li>
<li>Finalize contract and terms</li>
<li>Begin detailed planning phase</li>
</ol>
</div>

<h3 style='color: #00897b;'>❓ Could You Please Let Me Know</h3>
<ul>
<li>Status of the quote you were preparing</li>
<li>Your availability for a call this week</li>
<li>Any questions you might have</li>
<li>Timeline for moving forward</li>
</ul>

<div style='background: #e8eaf6; padding: 15px; border-radius: 8px; margin: 20px 0;'>
<h3 style='color: #3f51b5; margin-top: 0;'>📅 I'm Available For a Call On</h3>
<ul>
<li>📌 <strong>Tuesday:</strong> 2:00 PM - 4:00 PM</li>
<li>📌 <strong>Wednesday:</strong> 10:00 AM - 12:00 PM</li>
<li>📌 <strong>Thursday:</strong> 3:00 PM - 5:00 PM</li>
</ul>
</div>

<p style='margin-top: 30px;'>Looking forward to hearing from you soon!</p>

<p style='color: #7f8c8d; margin-top: 20px;'>Best regards,<br><strong>Event Planning Team</strong></p>

<hr style='border: none; border-top: 1px solid #ddd; margin: 20px 0;'>
<p style='color: #95a5a6; font-size: 12px; text-align: center;'>Sent from EMS - Event Management System</p>
</div>"
        ;;
    
    6)
        echo -e "${YELLOW}Enter email subject:${NC}"
        read -p "> " SUBJECT < /dev/tty
        
        echo -e "\n${YELLOW}Enter recipient name (optional):${NC}"
        read -p "> " RECIPIENT_NAME < /dev/tty
        
        echo -e "\n${YELLOW}Enter plain text body:${NC}"
        echo -e "${CYAN}(Type your message, then type 'END' on a new line when done)${NC}"
        BODY_TEXT=""
        while IFS= read -r line < /dev/tty; do
            [ "$line" = "END" ] && break
            BODY_TEXT="${BODY_TEXT}${line}\n"
        done
        
        HTML_BODY="<div style='font-family: Arial, sans-serif; max-width: 600px; padding: 20px; color: #333;'>
<div style='white-space: pre-line;'>$BODY_TEXT</div>
<hr style='border: none; border-top: 1px solid #ddd; margin: 20px 0;'>
<p style='color: #95a5a6; font-size: 12px; text-align: center;'>Sent from EMS - Event Management System</p>
</div>"
        ;;
    
    *)
        echo -e "${RED}Invalid choice!${NC}"
        exit 1
        ;;
esac

# Step 6: Confirm before sending
echo -e "\n${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${BLUE}Step 6: Review & Confirm Email${NC}"
echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${BOLD}${CYAN}📧 Email Details:${NC}"
echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}From:${NC}    $GMAIL_EMAIL"
echo -e "${CYAN}To:${NC}      $RECIPIENT_EMAIL"
echo -e "${CYAN}Subject:${NC} $SUBJECT"
echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"

echo -e "${CYAN}📝 Email Preview (first 300 characters):${NC}"
echo -e "${YELLOW}┌─────────────────────────────────────────────────────────┐${NC}"
echo -e "$BODY_TEXT" | head -c 300
echo "..."
echo -e "${YELLOW}└─────────────────────────────────────────────────────────┘${NC}\n"

echo -e "${BOLD}${YELLOW}⚠️  Ready to send this email?${NC}"
echo -e "${CYAN}This will:${NC}"
echo -e "  ${GREEN}✓${NC} Send the email via Gmail API"
echo -e "  ${GREEN}✓${NC} Save it to the database"
echo -e "  ${GREEN}✓${NC} Enable webhook monitoring for replies"
echo -e "  ${GREEN}✓${NC} Trigger AI auto-response when someone replies\n"

echo -e "${BOLD}Do you want to send this email? (y/n)${NC}"
read -p "> " CONFIRM < /dev/tty

if [ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ]; then
    echo -e "\n${RED}❌ Email sending cancelled${NC}"
    echo -e "${CYAN}No changes were made${NC}"
    exit 0
fi

# Step 7: Send the email
echo -e "\n${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${BLUE}Step 7: Send Email${NC}"
echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════${NC}\n"

echo -e "${YELLOW}📤 Preparing email for sending...${NC}"
sleep 1

# Escape JSON strings properly
SUBJECT_ESCAPED=$(echo "$SUBJECT" | jq -Rs .)
BODY_TEXT_ESCAPED=$(echo -e "$BODY_TEXT" | jq -Rs .)
HTML_BODY_ESCAPED=$(echo "$HTML_BODY" | jq -Rs .)

echo -e "${YELLOW}📧 Sending via Gmail API...${NC}"

SEND_RESPONSE=$(curl -s -X POST "$API_URL/gmail/send" \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"$USER_ID\",
    \"to\": \"$RECIPIENT_EMAIL\",
    \"subject\": $SUBJECT_ESCAPED,
    \"body\": $BODY_TEXT_ESCAPED,
    \"html\": $HTML_BODY_ESCAPED
  }")

SUCCESS=$(echo "$SEND_RESPONSE" | jq -r '.success')

if [ "$SUCCESS" = "true" ]; then
    echo -e "${GREEN}✅ Email sent successfully!${NC}\n"
    
    MESSAGE_ID=$(echo "$SEND_RESPONSE" | jq -r '.messageId')
    THREAD_ID=$(echo "$SEND_RESPONSE" | jq -r '.threadId')
    EMAIL_ID=$(echo "$SEND_RESPONSE" | jq -r '.emailId')
    
    echo -e "${BOLD}${CYAN}📬 Email Tracking Information:${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${CYAN}Gmail Message ID:${NC}   ${MAGENTA}$MESSAGE_ID${NC}"
    echo -e "${CYAN}Gmail Thread ID:${NC}    ${MAGENTA}$THREAD_ID${NC}"
    echo -e "${CYAN}Database Email ID:${NC} ${MAGENTA}$EMAIL_ID${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
    
    # Save IDs for future reference
    echo "$THREAD_ID" > .test-thread-id
    echo "$EMAIL_ID" > .test-email-id
    
    echo -e "${GREEN}💾 Email details saved to:${NC}"
    echo -e "   ${CYAN}.test-thread-id${NC}  → $THREAD_ID"
    echo -e "   ${CYAN}.test-email-id${NC}   → $EMAIL_ID\n"
    
    echo -e "${YELLOW}Press Enter to see next steps...${NC}"
    read < /dev/tty
    
    echo -e "\n${BOLD}${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BOLD}${GREEN}║                                                          ║${NC}"
    echo -e "${BOLD}${GREEN}║                   🎉 SUCCESS! 🎉                         ║${NC}"
    echo -e "${BOLD}${GREEN}║                                                          ║${NC}"
    echo -e "${BOLD}${GREEN}╚══════════════════════════════════════════════════════════╝${NC}\n"
    
    echo -e "${BOLD}${CYAN}📋 What Happens Next:${NC}\n"
    
    echo -e "${BOLD}${YELLOW}STEP 1: Check Your Inbox${NC}"
    echo -e "${CYAN}─────────────────────────────────────────────────────────${NC}"
    echo -e "  ${GREEN}→${NC} Open Gmail and find the email"
    echo -e "  ${GREEN}→${NC} Verify it looks good and was delivered\n"
    
    echo -e "${BOLD}${YELLOW}STEP 2: Reply to the Email${NC}"
    echo -e "${CYAN}─────────────────────────────────────────────────────────${NC}"
    echo -e "  ${GREEN}→${NC} Write a reply as if you're the vendor/recipient"
    echo -e "  ${GREEN}→${NC} Example: \"Thanks for your inquiry! We'd love to help.\""
    echo -e "  ${GREEN}→${NC} Send the reply\n"
    
    echo -e "${BOLD}${YELLOW}STEP 3: Wait for AI to Process (automatic)${NC}"
    echo -e "${CYAN}─────────────────────────────────────────────────────────${NC}"
    echo -e "  ${GREEN}→${NC} Gmail webhook receives your reply"
    echo -e "  ${GREEN}→${NC} AI analyzes the conversation"
    echo -e "  ${GREEN}→${NC} Draft response is generated"
    echo -e "  ${GREEN}→${NC} Saved to database as 'draft' status\n"
    
    echo -e "${BOLD}${YELLOW}STEP 4: Review the AI Draft${NC}"
    echo -e "${CYAN}─────────────────────────────────────────────────────────${NC}"
    echo -e "  ${MAGENTA}Run this command:${NC}"
    echo -e "  ${BOLD}${GREEN}./review-drafts.sh${NC}\n"
    echo -e "  ${GREEN}→${NC} See the AI-generated response"
    echo -e "  ${GREEN}→${NC} Review conversation history"
    echo -e "  ${GREEN}→${NC} Edit if needed"
    echo -e "  ${GREEN}→${NC} Approve and send\n"
    
    echo -e "${BOLD}${CYAN}💡 Quick Commands:${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "  ${CYAN}Review drafts:${NC}      ${BOLD}./review-drafts.sh${NC}"
    echo -e "  ${CYAN}Check database:${NC}     ${BOLD}npx ts-node check-drafts-db.ts${NC}"
    echo -e "  ${CYAN}Send another:${NC}       ${BOLD}./send-event-email.sh${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
    
    echo -e "${BOLD}${GREEN}🌟 The AI Auto-Response System is Now Active! 🌟${NC}"
    echo -e "${CYAN}Your email is being monitored for replies...${NC}\n"
    
else
    echo -e "${RED}❌ Failed to send email${NC}\n"
    ERROR=$(echo "$SEND_RESPONSE" | jq -r '.message // "Unknown error"')
    echo -e "${BOLD}${RED}Error Details:${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${RED}$ERROR${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
    
    echo -e "${CYAN}Full API Response:${NC}"
    echo "$SEND_RESPONSE" | jq '.'
    
    echo -e "\n${YELLOW}💡 Troubleshooting Tips:${NC}"
    echo -e "  ${GREEN}•${NC} Check that Gmail is properly connected"
    echo -e "  ${GREEN}•${NC} Verify your Gmail account has sending permissions"
    echo -e "  ${GREEN}•${NC} Check server logs for detailed error messages"
    echo -e "  ${GREEN}•${NC} Try running: ${CYAN}./test-gmail-interactive.sh${NC}\n"
    exit 1
fi
