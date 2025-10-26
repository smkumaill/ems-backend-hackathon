#!/bin/bash

# Test the public organizations endpoint
echo "Testing GET /organizations (public endpoint)..."
echo ""

curl -X GET http://localhost:3000/organizations \
  -H "Content-Type: application/json" \
  -w "\n\nStatus: %{http_code}\n"

echo ""
echo "Test complete!"
