#!/bin/bash

# Test Template Generation Endpoint
# This script tests the /email-engine/templates/generate endpoint

API_URL="http://localhost:3001"

echo "========================================"
echo "Testing Email Template Generation"
echo "========================================"
echo ""

echo "1. Testing venue-inquiry template generation..."
echo ""

curl -X POST "${API_URL}/email-engine/templates/generate" \
  -H "Content-Type: application/json" \
  -d '{
    "templateType": "venue-inquiry",
    "eventId": null,
    "taskId": null,
    "additionalContext": {
      "senderName": "John Smith",
      "senderEmail": "john@example.com",
      "senderCompany": "EventCo",
      "senderPhone": "+1234567890"
    }
  }' | jq '.'

echo ""
echo ""
echo "========================================"
echo "2. Testing with event context..."
echo ""

curl -X POST "${API_URL}/email-engine/templates/generate" \
  -H "Content-Type: application/json" \
  -d '{
    "templateType": "venue-inquiry",
    "additionalContext": {
      "eventName": "Annual Tech Conference",
      "eventDate": "2025-03-15",
      "city": "San Francisco",
      "attendeeCount": 200,
      "senderName": "Alice Johnson",
      "senderEmail": "alice@techconf.com",
      "senderCompany": "Tech Conference Inc"
    }
  }' | jq '.'

echo ""
echo ""
echo "========================================"
echo "Test Complete!"
echo "========================================"
