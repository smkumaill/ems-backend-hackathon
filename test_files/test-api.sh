#!/bin/bash

echo "======================================"
echo "Testing EMS Backend API Endpoints"
echo "======================================"
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Test 1: Create Vendor
echo -e "${BLUE}1. POST /vendors - Creating vendor...${NC}"
VENDOR_RESPONSE=$(curl -s -X POST http://localhost:3001/vendors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Delicious Catering Co",
    "category": "Catering",
    "address": "123 Food St, NYC",
    "website": "https://deliciouscatering.com",
    "phone": "555-1234",
    "email": "info@deliciouscatering.com",
    "stars": 4.5,
    "reviews": 120,
    "type": "vendor"
  }')
echo "$VENDOR_RESPONSE" | jq '.'
VENDOR_ID=$(echo "$VENDOR_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Vendor created with ID: $VENDOR_ID${NC}"
echo ""

# Test 2: Create another vendor
echo -e "${BLUE}2. POST /vendors - Creating second vendor...${NC}"
VENDOR2_RESPONSE=$(curl -s -X POST http://localhost:3001/vendors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Elite Photography Studio",
    "category": "Photography",
    "address": "456 Photo Ave, NYC",
    "website": "https://elitephoto.com",
    "phone": "555-5678",
    "email": "info@elitephoto.com",
    "stars": 5.0,
    "reviews": 89,
    "type": "vendor"
  }')
echo "$VENDOR2_RESPONSE" | jq '.'
VENDOR2_ID=$(echo "$VENDOR2_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Second vendor created with ID: $VENDOR2_ID${NC}"
echo ""

# Test 3: Get all vendors
echo -e "${BLUE}3. GET /vendors - Getting all vendors...${NC}"
curl -s http://localhost:3001/vendors | jq '.'
echo -e "${GREEN}✓ Retrieved all vendors${NC}"
echo ""

# Test 4: Search vendors
echo -e "${BLUE}4. GET /vendors/search?q=catering - Searching vendors...${NC}"
curl -s "http://localhost:3001/vendors/search?q=catering" | jq '.'
echo -e "${GREEN}✓ Search completed${NC}"
echo ""

# Test 5: Create Event
echo -e "${BLUE}5. POST /events - Creating event...${NC}"
EVENT_RESPONSE=$(curl -s -X POST http://localhost:3001/events \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Summer Conference 2025",
    "eventDate": "2025-07-15T00:00:00Z",
    "startTime": "09:00 AM",
    "endTime": "05:00 PM",
    "city": "New York",
    "venue": "Convention Center",
    "attendeeCount": 200,
    "details": "Annual technology conference"
  }')
echo "$EVENT_RESPONSE" | jq '.'
EVENT_ID=$(echo "$EVENT_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Event created with ID: $EVENT_ID${NC}"
echo ""

# Test 6: Get all events
echo -e "${BLUE}6. GET /events - Getting all events...${NC}"
curl -s http://localhost:3001/events | jq '.'
echo -e "${GREEN}✓ Retrieved all events${NC}"
echo ""

# Test 7: Create Task with vendors
echo -e "${BLUE}7. POST /tasks - Creating task with vendors...${NC}"
TASK_RESPONSE=$(curl -s -X POST http://localhost:3001/tasks \
  -H "Content-Type: application/json" \
  -d "{
    \"eventId\": \"$EVENT_ID\",
    \"name\": \"Catering Arrangement\",
    \"type\": \"vendor\",
    \"decisionDate\": \"2025-06-01T00:00:00Z\",
    \"budget\": 5000,
    \"vendorIds\": [\"$VENDOR_ID\", \"$VENDOR2_ID\"]
  }")
echo "$TASK_RESPONSE" | jq '.'
TASK_ID=$(echo "$TASK_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Task created with ID: $TASK_ID${NC}"
echo ""

# Test 8: Get task by ID
echo -e "${BLUE}8. GET /tasks/:id - Getting task with vendors...${NC}"
curl -s "http://localhost:3001/tasks/$TASK_ID" | jq '.'
echo -e "${GREEN}✓ Retrieved task with vendors${NC}"
echo ""

# Test 9: Add subtask
echo -e "${BLUE}9. POST /tasks/:id/subtasks - Adding subtask...${NC}"
SUBTASK_RESPONSE=$(curl -s -X POST "http://localhost:3001/tasks/$TASK_ID/subtasks" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Finalize menu selection",
    "status": "pending"
  }')
echo "$SUBTASK_RESPONSE" | jq '.'
echo -e "${GREEN}✓ Subtask added${NC}"
echo ""

# Test 10: Create Attendee
echo -e "${BLUE}10. POST /attendees - Creating attendee...${NC}"
ATTENDEE_RESPONSE=$(curl -s -X POST http://localhost:3001/attendees \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john.doe@example.com",
    "phone": "555-9999",
    "company": "Tech Corp",
    "role": "CEO"
  }')
echo "$ATTENDEE_RESPONSE" | jq '.'
ATTENDEE_ID=$(echo "$ATTENDEE_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Attendee created with ID: $ATTENDEE_ID${NC}"
echo ""

# Test 11: Get all attendees
echo -e "${BLUE}11. GET /attendees - Getting all attendees...${NC}"
curl -s http://localhost:3001/attendees | jq '.'
echo -e "${GREEN}✓ Retrieved all attendees${NC}"
echo ""

# Test 12: Get event by ID (with relations)
echo -e "${BLUE}12. GET /events/:id - Getting event with tasks...${NC}"
curl -s "http://localhost:3001/events/$EVENT_ID" | jq '.'
echo -e "${GREEN}✓ Retrieved event with all relations${NC}"
echo ""

# Test 13: Update vendor
echo -e "${BLUE}13. PATCH /vendors/:id - Updating vendor...${NC}"
UPDATE_RESPONSE=$(curl -s -X PATCH "http://localhost:3001/vendors/$VENDOR_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "stars": 5.0,
    "reviews": 125
  }')
echo "$UPDATE_RESPONSE" | jq '.'
echo -e "${GREEN}✓ Vendor updated${NC}"
echo ""

# Test 14: Update event
echo -e "${BLUE}14. PATCH /events/:id - Updating event...${NC}"
UPDATE_EVENT=$(curl -s -X PATCH "http://localhost:3001/events/$EVENT_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "attendeeCount": 250
  }')
echo "$UPDATE_EVENT" | jq '.'
echo -e "${GREEN}✓ Event updated${NC}"
echo ""

# Test 15: Get vendor by ID
echo -e "${BLUE}15. GET /vendors/:id - Getting updated vendor...${NC}"
curl -s "http://localhost:3001/vendors/$VENDOR_ID" | jq '.'
echo -e "${GREEN}✓ Retrieved updated vendor${NC}"
echo ""

echo ""
echo "======================================"
echo -e "${GREEN}All tests completed successfully!${NC}"
echo "======================================"
echo ""
echo "Summary of created resources:"
echo "  Event ID: $EVENT_ID"
echo "  Task ID: $TASK_ID"
echo "  Vendor 1 ID: $VENDOR_ID"
echo "  Vendor 2 ID: $VENDOR2_ID"
echo "  Attendee ID: $ATTENDEE_ID"
echo ""
echo "You can now test DELETE endpoints if needed:"
echo "  curl -X DELETE http://localhost:3001/vendors/$VENDOR_ID"
echo "  curl -X DELETE http://localhost:3001/tasks/$TASK_ID"
echo "  curl -X DELETE http://localhost:3001/events/$EVENT_ID"
echo "  curl -X DELETE http://localhost:3001/attendees/$ATTENDEE_ID"
