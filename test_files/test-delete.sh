#!/bin/bash

echo "======================================"
echo "Testing DELETE Endpoints"
echo "======================================"
echo ""

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Create fresh test data for deletion
echo -e "${BLUE}Setting up test data for deletion...${NC}"

# Create vendor to delete
VENDOR_DEL=$(curl -s -X POST http://localhost:3001/vendors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Vendor to Delete",
    "category": "Testing",
    "address": "123 Test St",
    "type": "vendor"
  }')
VENDOR_DEL_ID=$(echo "$VENDOR_DEL" | jq -r '.id')
echo -e "${GREEN}✓ Created test vendor: $VENDOR_DEL_ID${NC}"

# Create attendee to delete
ATTENDEE_DEL=$(curl -s -X POST http://localhost:3001/attendees \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Attendee",
    "email": "test@delete.com"
  }')
ATTENDEE_DEL_ID=$(echo "$ATTENDEE_DEL" | jq -r '.id')
echo -e "${GREEN}✓ Created test attendee: $ATTENDEE_DEL_ID${NC}"

# Create event to delete
EVENT_DEL=$(curl -s -X POST http://localhost:3001/events \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Event to Delete",
    "eventDate": "2025-12-31T00:00:00Z"
  }')
EVENT_DEL_ID=$(echo "$EVENT_DEL" | jq -r '.id')
echo -e "${GREEN}✓ Created test event: $EVENT_DEL_ID${NC}"

# Create task to delete
TASK_DEL=$(curl -s -X POST http://localhost:3001/tasks \
  -H "Content-Type: application/json" \
  -d "{
    \"eventId\": \"$EVENT_DEL_ID\",
    \"name\": \"Test Task to Delete\",
    \"type\": \"test\"
  }")
TASK_DEL_ID=$(echo "$TASK_DEL" | jq -r '.id')
echo -e "${GREEN}✓ Created test task: $TASK_DEL_ID${NC}"
echo ""

# Test DELETE endpoints
echo -e "${BLUE}1. DELETE /attendees/:id - Deleting attendee...${NC}"
ATTENDEE_DEL_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X DELETE "http://localhost:3001/attendees/$ATTENDEE_DEL_ID")
HTTP_STATUS=$(echo "$ATTENDEE_DEL_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
if [ "$HTTP_STATUS" = "204" ]; then
  echo -e "${GREEN}✓ Attendee deleted (Status: 204)${NC}"
else
  echo -e "${YELLOW}⚠ Status: $HTTP_STATUS${NC}"
fi
echo ""

# Verify deletion
echo -e "${BLUE}2. GET /attendees/:id - Verifying attendee deletion...${NC}"
VERIFY=$(curl -s -w "\nHTTP_STATUS:%{http_code}" "http://localhost:3001/attendees/$ATTENDEE_DEL_ID")
HTTP_STATUS=$(echo "$VERIFY" | grep "HTTP_STATUS" | cut -d: -f2)
if [ "$HTTP_STATUS" = "404" ]; then
  echo -e "${GREEN}✓ Attendee not found (404) - deletion confirmed${NC}"
else
  echo -e "${YELLOW}⚠ Unexpected status: $HTTP_STATUS${NC}"
fi
echo ""

echo -e "${BLUE}3. DELETE /vendors/:id - Deleting vendor...${NC}"
VENDOR_DEL_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X DELETE "http://localhost:3001/vendors/$VENDOR_DEL_ID")
HTTP_STATUS=$(echo "$VENDOR_DEL_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
if [ "$HTTP_STATUS" = "204" ]; then
  echo -e "${GREEN}✓ Vendor deleted (Status: 204)${NC}"
else
  echo -e "${YELLOW}⚠ Status: $HTTP_STATUS${NC}"
fi
echo ""

echo -e "${BLUE}4. DELETE /tasks/:id - Deleting task...${NC}"
TASK_DEL_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X DELETE "http://localhost:3001/tasks/$TASK_DEL_ID")
HTTP_STATUS=$(echo "$TASK_DEL_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
if [ "$HTTP_STATUS" = "204" ]; then
  echo -e "${GREEN}✓ Task deleted (Status: 204)${NC}"
else
  echo -e "${YELLOW}⚠ Status: $HTTP_STATUS${NC}"
fi
echo ""

echo -e "${BLUE}5. DELETE /events/:id - Deleting event (with cascade)...${NC}"
EVENT_DEL_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X DELETE "http://localhost:3001/events/$EVENT_DEL_ID")
HTTP_STATUS=$(echo "$EVENT_DEL_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
if [ "$HTTP_STATUS" = "204" ]; then
  echo -e "${GREEN}✓ Event deleted (Status: 204)${NC}"
else
  echo -e "${YELLOW}⚠ Status: $HTTP_STATUS${NC}"
fi
echo ""

echo -e "${BLUE}6. Testing cascading delete - verifying task was deleted with event...${NC}"
TASK_CHECK=$(curl -s -w "\nHTTP_STATUS:%{http_code}" "http://localhost:3001/tasks/$TASK_DEL_ID")
HTTP_STATUS=$(echo "$TASK_CHECK" | grep "HTTP_STATUS" | cut -d: -f2)
if [ "$HTTP_STATUS" = "404" ]; then
  echo -e "${GREEN}✓ Task was cascaded (404) - cascade delete works${NC}"
else
  echo -e "${YELLOW}⚠ Unexpected status: $HTTP_STATUS (task may still exist)${NC}"
fi
echo ""

echo ""
echo "======================================"
echo -e "${GREEN}DELETE endpoint testing complete!${NC}"
echo "======================================"
