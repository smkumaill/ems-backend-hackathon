#!/bin/bash

echo "======================================"
echo "Testing EMS Backend API - Fixed Version"
echo "======================================"
echo ""

# Get IDs from previous run
EVENT_ID="0c90bdb9-aaf8-467e-9803-1cbeea96463a"
VENDOR_ID="1420fc90-1205-4e4b-967f-02a8e2adac0e"
VENDOR2_ID="c6081990-0cbc-4552-a999-7f557ddfaa0c"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

# Test: Create Task with correct budget format
echo -e "${BLUE}1. POST /tasks - Creating task with vendors (budget as string)...${NC}"
TASK_RESPONSE=$(curl -s -X POST http://localhost:3001/tasks \
  -H "Content-Type: application/json" \
  -d "{
    \"eventId\": \"$EVENT_ID\",
    \"name\": \"Catering Arrangement\",
    \"type\": \"vendor\",
    \"decisionDate\": \"2025-06-01T00:00:00Z\",
    \"budget\": \"5000\",
    \"vendorIds\": [\"$VENDOR_ID\", \"$VENDOR2_ID\"]
  }")
echo "$TASK_RESPONSE" | jq '.'
TASK_ID=$(echo "$TASK_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Task created with ID: $TASK_ID${NC}"
echo ""

# Test: Get task by ID
echo -e "${BLUE}2. GET /tasks/$TASK_ID - Getting task with vendors...${NC}"
curl -s "http://localhost:3001/tasks/$TASK_ID" | jq '.'
echo -e "${GREEN}✓ Retrieved task with vendors${NC}"
echo ""

# Test: Add subtask
echo -e "${BLUE}3. POST /tasks/:id/subtasks - Adding subtask...${NC}"
SUBTASK_RESPONSE=$(curl -s -X POST "http://localhost:3001/tasks/$TASK_ID/subtasks" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Finalize menu selection",
    "status": "pending"
  }')
echo "$SUBTASK_RESPONSE" | jq '.'
echo -e "${GREEN}✓ Subtask added${NC}"
echo ""

# Test: Add second subtask
echo -e "${BLUE}4. POST /tasks/:id/subtasks - Adding second subtask...${NC}"
SUBTASK2_RESPONSE=$(curl -s -X POST "http://localhost:3001/tasks/$TASK_ID/subtasks" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Schedule tasting session",
    "status": "in_progress"
  }')
echo "$SUBTASK2_RESPONSE" | jq '.'
echo -e "${GREEN}✓ Second subtask added${NC}"
echo ""

# Test: Get all tasks
echo -e "${BLUE}5. GET /tasks - Getting all tasks...${NC}"
curl -s http://localhost:3001/tasks | jq '.'
echo -e "${GREEN}✓ Retrieved all tasks${NC}"
echo ""

# Test: Get event with tasks
echo -e "${BLUE}6. GET /events/$EVENT_ID - Getting event with all tasks...${NC}"
curl -s "http://localhost:3001/events/$EVENT_ID" | jq '.'
echo -e "${GREEN}✓ Retrieved event with complete relations${NC}"
echo ""

# Test: Update task
echo -e "${BLUE}7. PATCH /tasks/$TASK_ID - Updating task budget...${NC}"
UPDATE_TASK=$(curl -s -X PATCH "http://localhost:3001/tasks/$TASK_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "budget": "6000"
  }')
echo "$UPDATE_TASK" | jq '.'
echo -e "${GREEN}✓ Task updated${NC}"
echo ""

# Test: Add task directly to event
echo -e "${BLUE}8. POST /events/$EVENT_ID/tasks - Adding task via event endpoint...${NC}"
EVENT_TASK=$(curl -s -X POST "http://localhost:3001/events/$EVENT_ID/tasks" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Photography Coverage",
    "type": "vendor",
    "decisionDate": "2025-06-15T00:00:00Z",
    "budget": "3000"
  }')
echo "$EVENT_TASK" | jq '.'
echo -e "${GREEN}✓ Task added via event endpoint${NC}"
echo ""

# Test: Filter vendors by type
echo -e "${BLUE}9. GET /vendors?type=vendor - Filtering vendors by type...${NC}"
curl -s "http://localhost:3001/vendors?type=vendor" | jq '. | length'
echo -e "${GREEN}✓ Filtered vendors by type${NC}"
echo ""

# Test: Filter vendors by category
echo -e "${BLUE}10. GET /vendors?category=Photography - Filtering vendors by category...${NC}"
curl -s "http://localhost:3001/vendors?category=Photography" | jq '.'
echo -e "${GREEN}✓ Filtered vendors by category${NC}"
echo ""

echo ""
echo "======================================"
echo -e "${GREEN}All additional tests completed!${NC}"
echo "======================================"
echo ""
echo "Resource IDs:"
echo "  Event: $EVENT_ID"
echo "  Task: $TASK_ID"
echo "  Vendor 1: $VENDOR_ID"
echo "  Vendor 2: $VENDOR2_ID"
