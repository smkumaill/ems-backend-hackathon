#!/bin/bash

# Test Task Creation with Email Sending
# This script demonstrates creating a task and automatically sending emails to contacts

BASE_URL="http://localhost:3001"

echo "🧪 Testing Task Creation with Automatic Email Sending"
echo "========================================================"
echo ""

# Check if server is running
echo "🔍 Checking if server is running on ${BASE_URL}..."
SERVER_CHECK=$(curl -s -o /dev/null -w "%{http_code}" ${BASE_URL}/events)

if [ "$SERVER_CHECK" != "200" ]; then
  echo "❌ Server is not running or not responding (HTTP $SERVER_CHECK)"
  echo "💡 Please start the server with: npm run start:dev"
  exit 1
fi

echo "✅ Server is running"
echo ""

# First, let's get an event ID
echo "📋 Step 1: Fetching events..."
EVENT_RESPONSE=$(curl -s ${BASE_URL}/events)

# Check if response is valid JSON
if ! echo "$EVENT_RESPONSE" | jq empty 2>/dev/null; then
  echo "❌ Invalid response from server:"
  echo "$EVENT_RESPONSE" | head -20
  exit 1
fi

EVENT_COUNT=$(echo "$EVENT_RESPONSE" | jq -r 'length')

if [ "$EVENT_COUNT" = "0" ] || [ "$EVENT_COUNT" = "null" ]; then
  echo "❌ No events found in the database."
  echo "💡 Create an event first with: curl -X POST ${BASE_URL}/events ..."
  exit 1
fi

EVENT_ID=$(echo "$EVENT_RESPONSE" | jq -r '.[0].id')
EVENT_NAME=$(echo "$EVENT_RESPONSE" | jq -r '.[0].name')

echo "✅ Found event: $EVENT_NAME (ID: $EVENT_ID)"
echo ""

# Get some contacts
echo "📋 Step 2: Fetching contacts..."
CONTACTS=$(curl -s ${BASE_URL}/contacts?take=3)
CONTACT_COUNT=$(echo $CONTACTS | jq -r '. | length')

if [ "$CONTACT_COUNT" = "0" ]; then
  echo "❌ No contacts found. Please add contacts first."
  exit 1
fi

echo "✅ Found $CONTACT_COUNT contacts:"
echo $CONTACTS | jq -r '.[] | "   - \(.name) (\(.category)) - \(.email)"'
echo ""

# Convert contact IDs to JSON array properly
CONTACT_IDS_JSON=$(echo $CONTACTS | jq -c '[.[].id]')

# Create email template (single line for JSON compatibility)
EMAIL_TEMPLATE="<h2>Task Assignment: Venue Scouting</h2><p>Dear Vendor,</p><p>We are excited to invite you to participate in our upcoming event. We would like to inquire about your services for venue booking.</p><p><strong>Event Details:</strong></p><ul><li>Event: $EVENT_NAME</li><li>Task: Venue Scouting</li><li>Budget: \$50,000</li></ul><p>Please respond with your availability and pricing.</p><p>Best regards,<br>Event Management Team</p>"

echo "📋 Step 3: Creating task with email template..."
echo "   Task Name: Venue Scouting for $EVENT_NAME"
echo "   Contacts: $CONTACT_COUNT"
echo "   User ID: Using default (5f14128c-ec2c-450e-9ca2-9140348de4ff)"
echo ""

# Create JSON payload properly (userId is optional now - defaults to 5f14128c-ec2c-450e-9ca2-9140348de4ff)
cat > /tmp/task_payload.json <<EOF
{
  "name": "Venue Scouting for $EVENT_NAME",
  "type": "venue-scouting",
  "budget": "50000",
  "eventId": "$EVENT_ID",
  "contactIds": $CONTACT_IDS_JSON,
  "emailTemplate": "$EMAIL_TEMPLATE"
}
EOF

# Create the task with email sending
TASK_RESPONSE=$(curl -s -X POST ${BASE_URL}/tasks \
  -H "Content-Type: application/json" \
  -d @/tmp/task_payload.json)

echo "📊 Response:"
echo $TASK_RESPONSE | jq '.'

TASK_ID=$(echo $TASK_RESPONSE | jq -r '.id')
EMAIL_RESULTS=$(echo $TASK_RESPONSE | jq -r '.emailResults')

if [ "$TASK_ID" != "null" ] && [ -n "$TASK_ID" ]; then
  echo ""
  echo "✅ Task created successfully!"
  echo "   Task ID: $TASK_ID"
  
  if [ "$EMAIL_RESULTS" != "null" ]; then
    echo ""
    echo "📧 Email Sending Results:"
    echo $TASK_RESPONSE | jq -r '.emailResults'
  else
    echo ""
    echo "⚠️  No emails were sent. Check the logs for reasons:"
    echo "   - userId might not be valid"
    echo "   - No email template provided"
    echo "   - No contacts provided"
  fi
else
  echo ""
  echo "❌ Failed to create task"
fi

echo ""
echo "========================================================"
echo "💡 Email Sending Info:"
echo "   - Emails will be sent using the default user account"
echo "   - Default User ID: 5f14128c-ec2c-450e-9ca2-9140348de4ff"
echo "   - Frontend doesn't need to provide userId (optional)"
echo "   - Make sure the default user has Gmail API access configured"
echo "========================================================"
