#!/bin/bash

# Test Contacts API Endpoints
# Make sure the server is running first with: npm run start:dev

BASE_URL="http://localhost:3000/contacts"

echo "🧪 Testing Contacts API Endpoints"
echo "================================="
echo ""

# Test 1: Get all contacts
echo "1️⃣ GET /contacts - Fetch all contacts"
curl -s "$BASE_URL" | jq -r 'length as $count | "   ✓ Found \($count) contacts"'
echo ""

# Test 2: Get contacts with pagination
echo "2️⃣ GET /contacts?take=5 - Fetch first 5 contacts"
curl -s "$BASE_URL?take=5" | jq -r '.[0:3][] | "   - \(.name) (\(.category))"'
echo "   ..."
echo ""

# Test 3: Get contacts by category
echo "3️⃣ GET /contacts?category=venue - Fetch venues only"
curl -s "$BASE_URL?category=venue" | jq -r 'length as $count | "   ✓ Found \($count) venues"'
echo ""

# Test 4: Get contacts by type
echo "4️⃣ GET /contacts?contactType=vendor - Fetch vendors only"
curl -s "$BASE_URL?contactType=vendor" | jq -r 'length as $count | "   ✓ Found \($count) vendor contacts"'
echo ""

# Test 5: Search contacts
echo "5️⃣ GET /contacts?search=garden - Search for 'garden'"
curl -s "$BASE_URL?search=garden" | jq -r '.[] | "   - \(.name) (\(.category))"'
echo ""

# Test 6: Get top rated contacts
echo "6️⃣ GET /contacts?minStars=4.8&take=5 - Top 5 rated (≥4.8 stars)"
curl -s "$BASE_URL?minStars=4.8&take=5" | jq -r '.[] | "   ⭐ \(.stars) - \(.name) (\(.reviews) reviews)"'
echo ""

# Test 7: Get contact statistics
echo "7️⃣ GET /contacts/stats - Database statistics"
curl -s "$BASE_URL/stats" | jq '{
  total: .total,
  avgStars: (.averageStars | tonumber | . * 100 | round / 100),
  avgReviews: (.averageReviews | tonumber | round),
  topCategory: .byCategory[0].category,
  topCategoryCount: .byCategory[0].count
}'
echo ""

# Test 8: Get all categories
echo "8️⃣ GET /contacts/categories - All categories"
curl -s "$BASE_URL/categories" | jq -r '.[] | "   - \(.category): \(.count) contact(s)"'
echo ""

# Test 9: Get all contact types
echo "9️⃣ GET /contacts/types - All contact types"
curl -s "$BASE_URL/types" | jq -r '.[] | "   - \(.contactType): \(.count) contact(s)"'
echo ""

# Test 10: Get specific contact (get first ID)
FIRST_ID=$(curl -s "$BASE_URL?take=1" | jq -r '.[0].id')
echo "🔟 GET /contacts/:id - Get specific contact (ID: ${FIRST_ID:0:8}...)"
curl -s "$BASE_URL/$FIRST_ID" | jq '{
  name: .name,
  category: .category,
  contactType: .contactType,
  email: .email,
  phone: .phone,
  stars: .stars,
  reviews: .reviews,
  tasksCount: (.taskContacts | length),
  emailsCount: (.emails | length)
}'
echo ""

echo "✅ All tests completed!"
echo ""
echo "💡 Additional endpoints available:"
echo "   - POST /contacts - Create new contact"
echo "   - PATCH /contacts/:id - Update contact"
echo "   - DELETE /contacts/:id - Delete contact"
