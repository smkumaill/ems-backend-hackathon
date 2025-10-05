#!/bin/bash

# Email Engine Test Script
# This script demonstrates the email engine workflow

API_BASE="http://localhost:3001/email-engine"

echo "🚀 Email Engine Test Script"
echo "=============================="
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Step 1: Create a workflow
echo -e "${BLUE}Step 1: Creating a venue scouting workflow...${NC}"
WORKFLOW_RESPONSE=$(curl -s -X POST "$API_BASE/workflows" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Tech Conference 2025 - Venue Search",
    "type": "venue-scouting"
  }')

WORKFLOW_ID=$(echo $WORKFLOW_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$WORKFLOW_ID" ]; then
  echo "❌ Failed to create workflow"
  echo "Response: $WORKFLOW_RESPONSE"
  exit 1
fi

echo -e "${GREEN}✅ Workflow created with ID: $WORKFLOW_ID${NC}"
echo ""

# Step 2: Get all workflows
echo -e "${BLUE}Step 2: Fetching all workflows...${NC}"
curl -s "$API_BASE/workflows" | jq '.' || echo "Response received (install jq for pretty printing)"
echo ""

# Step 3: Get specific workflow
echo -e "${BLUE}Step 3: Fetching workflow details...${NC}"
curl -s "$API_BASE/workflows/$WORKFLOW_ID" | jq '.' || echo "Response received"
echo ""

# Note: The following steps require existing event, task, and vendor data
echo -e "${YELLOW}⚠️  Next steps require existing event and vendor data${NC}"
echo -e "${YELLOW}   Please create an event and vendors first, then use their IDs below${NC}"
echo ""

echo "📝 Example: Generate an email"
echo "=============================="
echo "curl -X POST \"$API_BASE/emails/generate\" \\"
echo "  -H \"Content-Type: application/json\" \\"
echo "  -d '{"
echo "    \"workflowId\": \"$WORKFLOW_ID\","
echo "    \"recipientType\": \"vendor\","
echo "    \"recipientId\": \"YOUR_VENDOR_ID\","
echo "    \"stage\": \"initial-inquiry\","
echo "    \"context\": {"
echo "      \"urgency\": \"high\","
echo "      \"flexibleDates\": true"
echo "    }"
echo "  }'"
echo ""

echo "📧 Example: List all emails in workflow"
echo "=============================="
echo "curl \"$API_BASE/emails?workflowId=$WORKFLOW_ID\""
echo ""

echo "✉️  Example: Mark email as sent"
echo "=============================="
echo "curl -X POST \"$API_BASE/emails/send\" \\"
echo "  -H \"Content-Type: application/json\" \\"
echo "  -d '{\"emailId\": \"YOUR_EMAIL_ID\"}'"
echo ""

echo "💬 Example: Record a reply"
echo "=============================="
echo "curl -X POST \"$API_BASE/emails/reply\" \\"
echo "  -H \"Content-Type: application/json\" \\"
echo "  -d '{"
echo "    \"emailId\": \"YOUR_EMAIL_ID\","
echo "    \"reply\": \"Thank you for your inquiry. We have availability...\""
echo "  }'"
echo ""

echo "🔄 Example: Update workflow status"
echo "=============================="
echo "curl -X PATCH \"$API_BASE/workflows/$WORKFLOW_ID/status\" \\"
echo "  -H \"Content-Type: application/json\" \\"
echo "  -d '{\"status\": \"completed\"}'"
echo ""

echo -e "${GREEN}✨ Test script completed!${NC}"
echo -e "${BLUE}💡 Tip: Visit http://localhost:3001/api for interactive Swagger documentation${NC}"
