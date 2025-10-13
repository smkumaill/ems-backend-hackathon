#!/bin/bash

# Email Sending API Test Script
# This script tests the personalized email sending endpoints

BASE_URL="http://localhost:3000"

echo "=========================================="
echo "Email Sending API Test Script"
echo "=========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test 1: Send personalized email to single vendor
echo -e "${YELLOW}Test 1: Send Personalized Email to Single Vendor${NC}"
echo "----------------------------------------------"
echo ""

# You need to replace these IDs with actual IDs from your database
TASK_ID="your-task-id-here"
VENDOR_ID="your-vendor-id-here"

echo "Making request to: POST ${BASE_URL}/email-engine/emails/send-personalized"
echo ""

RESPONSE=$(curl -s -X POST "${BASE_URL}/email-engine/emails/send-personalized" \
  -H "Content-Type: application/json" \
  -d "{
    \"taskId\": \"${TASK_ID}\",
    \"vendorId\": \"${VENDOR_ID}\",
    \"template\": {
      \"subject\": \"Venue Inquiry for {{EVENT_NAME}}\",
      \"body\": \"Dear {{RECIPIENT_NAME}},\\n\\nWe are organizing {{EVENT_NAME}} on {{EVENT_DATE}} in {{CITY}} and expect approximately {{EXPECTED_ATTENDEES}} attendees.\\n\\nWe are interested in your venue and would like to know:\\n1. Availability on {{EVENT_DATE}}\\n2. Capacity and amenities\\n3. Pricing for {{EXPECTED_ATTENDEES}} people\\n\\nPlease let us know at your earliest convenience.\",
      \"signature\": \"Best regards,\\nEvent Planning Team\"
    },
    \"additionalContext\": {
      \"urgency\": \"high\",
      \"deadline\": \"2024-02-01\"
    }
  }")

echo "Response:"
echo "$RESPONSE" | jq '.' 2>/dev/null || echo "$RESPONSE"
echo ""

# Check if successful
if echo "$RESPONSE" | grep -q '"success":true'; then
  echo -e "${GREEN}✓ Test 1 PASSED: Email personalized successfully${NC}"
else
  echo -e "${RED}✗ Test 1 FAILED: Email personalization failed${NC}"
fi

echo ""
echo "=========================================="
echo ""

# Test 2: Send bulk emails to multiple vendors
echo -e "${YELLOW}Test 2: Send Bulk Emails to Multiple Vendors${NC}"
echo "----------------------------------------------"
echo ""

# You need to replace these IDs with actual IDs from your database
VENDOR_ID_1="your-vendor-id-1-here"
VENDOR_ID_2="your-vendor-id-2-here"
VENDOR_ID_3="your-vendor-id-3-here"

echo "Making request to: POST ${BASE_URL}/email-engine/emails/send-bulk"
echo ""

RESPONSE=$(curl -s -X POST "${BASE_URL}/email-engine/emails/send-bulk" \
  -H "Content-Type: application/json" \
  -d "{
    \"taskId\": \"${TASK_ID}\",
    \"vendorIds\": [
      \"${VENDOR_ID_1}\",
      \"${VENDOR_ID_2}\",
      \"${VENDOR_ID_3}\"
    ],
    \"template\": {
      \"subject\": \"Catering Services for {{EVENT_NAME}}\",
      \"body\": \"Dear {{RECIPIENT_NAME}},\\n\\nWe are planning {{EVENT_NAME}} on {{EVENT_DATE}} in {{CITY}} with approximately {{EXPECTED_ATTENDEES}} attendees.\\n\\nWe are looking for catering services and would appreciate if you could provide:\\n1. Menu options suitable for {{EXPECTED_ATTENDEES}} people\\n2. Pricing per person\\n3. Any dietary accommodation options\\n\\nOur budget range is {{BUDGET}}.\\n\\nLooking forward to your response.\",
      \"signature\": \"Warm regards,\\nEvent Coordinator\"
    },
    \"additionalContext\": {
      \"dietaryRequirements\": \"Vegetarian and gluten-free options needed\",
      \"mealType\": \"Lunch buffet\"
    }
  }")

echo "Response:"
echo "$RESPONSE" | jq '.' 2>/dev/null || echo "$RESPONSE"
echo ""

# Check if successful
if echo "$RESPONSE" | grep -q '"success":true'; then
  SUCCEEDED=$(echo "$RESPONSE" | jq -r '.succeeded' 2>/dev/null || echo "0")
  FAILED=$(echo "$RESPONSE" | jq -r '.failed' 2>/dev/null || echo "0")
  TOTAL=$(echo "$RESPONSE" | jq -r '.total' 2>/dev/null || echo "0")
  
  echo -e "${GREEN}✓ Test 2 PASSED: Bulk email operation completed${NC}"
  echo -e "  Total: ${TOTAL} | Succeeded: ${SUCCEEDED} | Failed: ${FAILED}"
else
  echo -e "${RED}✗ Test 2 FAILED: Bulk email operation failed${NC}"
fi

echo ""
echo "=========================================="
echo ""

# Instructions
echo -e "${YELLOW}IMPORTANT NOTES:${NC}"
echo "1. Before running this script, replace the placeholder IDs with actual IDs from your database"
echo "2. Make sure the server is running on http://localhost:3000"
echo "3. Ensure you have valid task and vendor records in the database"
echo "4. Check the server logs for detailed information about the email generation process"
echo ""
echo "To get valid IDs, run:"
echo "  - Tasks:   curl http://localhost:3000/tasks | jq '.'"
echo "  - Vendors: curl http://localhost:3000/vendors | jq '.'"
echo ""
echo "=========================================="
