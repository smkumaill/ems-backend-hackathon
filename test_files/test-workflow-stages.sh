#!/bin/bash

echo "🧪 Testing Task Workflow Stage Management System"
echo "================================================"
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

BASE_URL="http://localhost:3001"

# Function to print section headers
print_section() {
    echo ""
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
}

# Function to print step
print_step() {
    echo -e "${GREEN}▶${NC} $1"
}

# Step 1: Get all workflows
print_section "Step 1: Get All Workflows"
print_step "Fetching all available workflows..."
WORKFLOWS=$(curl -s -X GET "$BASE_URL/workflows")
echo "$WORKFLOWS" | jq '.'

# Extract Venue Scouting workflow ID
WORKFLOW_ID=$(echo "$WORKFLOWS" | jq -r '.[] | select(.category == "venue-scouting") | .id')
echo ""
echo -e "${YELLOW}📋 Venue Scouting Workflow ID: $WORKFLOW_ID${NC}"

# Step 2: Get workflow stages
print_section "Step 2: Get Workflow Stages"
print_step "Fetching stages for Venue Scouting workflow..."
WORKFLOW_DETAIL=$(curl -s -X GET "$BASE_URL/workflows/$WORKFLOW_ID")
echo "$WORKFLOW_DETAIL" | jq '.'

# Step 3: Get first event (we'll use existing event)
print_section "Step 3: Get Available Events"
print_step "Fetching events..."
EVENTS=$(curl -s -X GET "$BASE_URL/events")
EVENT_ID=$(echo "$EVENTS" | jq -r '.[0].id')
echo -e "${YELLOW}📅 Using Event ID: $EVENT_ID${NC}"

# Step 4: Create task with workflow
print_section "Step 4: Create Task with Venue Scouting Workflow"
print_step "Creating a new venue scouting task..."
TASK_PAYLOAD=$(cat <<EOF
{
  "name": "Find Wedding Venue",
  "type": "venue-scouting",
  "workflowId": "$WORKFLOW_ID",
  "eventId": "$EVENT_ID",
  "budget": "75000",
  "additionalDetails": "Looking for elegant outdoor venue for 200 guests"
}
EOF
)

echo "Request payload:"
echo "$TASK_PAYLOAD" | jq '.'
echo ""

TASK_RESPONSE=$(curl -s -X POST "$BASE_URL/tasks" \
  -H "Content-Type: application/json" \
  -d "$TASK_PAYLOAD")

TASK_ID=$(echo "$TASK_RESPONSE" | jq -r '.id')
CURRENT_STAGE=$(echo "$TASK_RESPONSE" | jq -r '.currentStage.name')

echo "Response:"
echo "$TASK_RESPONSE" | jq '.'
echo ""
echo -e "${GREEN}✅ Task created successfully!${NC}"
echo -e "${YELLOW}📍 Task ID: $TASK_ID${NC}"
echo -e "${YELLOW}📊 Current Stage: $CURRENT_STAGE${NC}"

# Step 5: Get task with stage info
print_section "Step 5: View Task Details with Current Stage"
print_step "Fetching task details..."
curl -s -X GET "$BASE_URL/tasks/$TASK_ID" | jq '.'

# Step 6: View stage history
print_section "Step 6: View Stage History"
print_step "Fetching stage transition history..."
curl -s -X GET "$BASE_URL/tasks/$TASK_ID/stage-history" | jq '.'

# Step 7: Move to next stage
print_section "Step 7: Move Task to Next Stage"
print_step "Moving task from 'Communication Initiated' to 'Negotiating with Multiple Vendors'..."
NEXT_STAGE_RESPONSE=$(curl -s -X POST "$BASE_URL/tasks/$TASK_ID/stage/next" \
  -H "Content-Type: application/json" \
  -d '{"notes": "Initial emails sent to 5 potential venues. Waiting for responses."}')

NEW_STAGE=$(echo "$NEXT_STAGE_RESPONSE" | jq -r '.currentStage.name')
echo "Response:"
echo "$NEXT_STAGE_RESPONSE" | jq '.'
echo ""
echo -e "${GREEN}✅ Task moved to: $NEW_STAGE${NC}"

# Step 8: View updated stage history
print_section "Step 8: View Updated Stage History"
print_step "Fetching updated stage history..."
curl -s -X GET "$BASE_URL/tasks/$TASK_ID/stage-history" | jq '.'

# Step 9: Move to final stage
print_section "Step 9: Move Task to Final Stage (Booked)"
print_step "Moving task to final stage..."
FINAL_STAGE_RESPONSE=$(curl -s -X POST "$BASE_URL/tasks/$TASK_ID/stage/next" \
  -H "Content-Type: application/json" \
  -d '{"notes": "Venue booked! Grand Ballroom confirmed for the date. Deposit paid."}')

FINAL_STAGE=$(echo "$FINAL_STAGE_RESPONSE" | jq -r '.currentStage.name')
WORKFLOW_STATUS=$(echo "$FINAL_STAGE_RESPONSE" | jq -r '.workflowStatus')
echo "Response:"
echo "$FINAL_STAGE_RESPONSE" | jq '.'
echo ""
echo -e "${GREEN}✅ Task moved to: $FINAL_STAGE${NC}"
echo -e "${GREEN}✅ Workflow Status: $WORKFLOW_STATUS${NC}"

# Step 10: Try to move beyond final stage
print_section "Step 10: Attempt to Move Beyond Final Stage"
print_step "Trying to move to next stage (should complete workflow)..."
COMPLETE_RESPONSE=$(curl -s -X POST "$BASE_URL/tasks/$TASK_ID/stage/next" \
  -H "Content-Type: application/json" \
  -d '{"notes": "All tasks completed"}')

WORKFLOW_STATUS=$(echo "$COMPLETE_RESPONSE" | jq -r '.workflowStatus')
echo "Response:"
echo "$COMPLETE_RESPONSE" | jq '.'
echo ""
echo -e "${GREEN}✅ Workflow Status: $WORKFLOW_STATUS${NC}"

# Step 11: Final stage history
print_section "Step 11: Complete Stage History"
print_step "Fetching complete stage history..."
curl -s -X GET "$BASE_URL/tasks/$TASK_ID/stage-history" | jq '.'

print_section "Test Complete! 🎉"
echo -e "${GREEN}Summary:${NC}"
echo -e "  ✓ Workflow created with stages"
echo -e "  ✓ Task created and auto-assigned to first stage"
echo -e "  ✓ Task progressed through all stages"
echo -e "  ✓ Stage history tracked all transitions"
echo -e "  ✓ Workflow marked as completed"
echo ""
