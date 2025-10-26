# Contacts API Documentation

## Overview
The Contacts API provides comprehensive endpoints to manage and query contacts in the event management system. Contacts can be vendors, clients, suppliers, partners, or other types.

## Base URL
```
http://localhost:3000/contacts
```

## Endpoints

### 1. Get All Contacts
**GET** `/contacts`

Fetch all contacts with optional filtering, pagination, and sorting.

**Query Parameters:**
- `category` (string): Filter by category (e.g., "venue", "catering")
- `contactType` (string): Filter by contact type (e.g., "vendor", "client")
- `search` (string): Search in name, email, category, or phone
- `skip` (number): Number of records to skip (pagination)
- `take` (number): Number of records to return (pagination)
- `orderBy` (string): Field to sort by (e.g., "name", "stars", "reviews")
- `orderDirection` (string): Sort direction ("asc" or "desc")
- `minStars` (number): Minimum star rating (for top-rated contacts)

**Examples:**
```bash
# Get all contacts
curl http://localhost:3000/contacts

# Get first 10 contacts
curl http://localhost:3000/contacts?take=10

# Get venues only
curl http://localhost:3000/contacts?category=venue

# Get vendors only
curl http://localhost:3000/contacts?contactType=vendor

# Search for contacts
curl http://localhost:3000/contacts?search=garden

# Get top-rated contacts (≥4.8 stars)
curl http://localhost:3000/contacts?minStars=4.8&take=10

# Pagination example
curl http://localhost:3000/contacts?skip=10&take=10

# Sort by rating
curl http://localhost:3000/contacts?orderBy=stars&orderDirection=desc
```

**Response:**
```json
[
  {
    "id": "uuid",
    "name": "Grand Ballroom Venues",
    "category": "venue",
    "contactType": "vendor",
    "address": "123 Main Street, New York, NY 10001",
    "website": "https://grandballroom.com",
    "phone": "+1 (555) 123-4567",
    "email": "info@grandballroom.com",
    "stars": 4.8,
    "reviews": 342,
    "createdAt": "2025-01-15T10:00:00.000Z",
    "updatedAt": "2025-01-15T10:00:00.000Z"
  }
]
```

---

### 2. Get Contact by ID
**GET** `/contacts/:id`

Fetch a specific contact with related tasks and emails.

**Parameters:**
- `id` (string): Contact ID

**Example:**
```bash
curl http://localhost:3000/contacts/550e8400-e29b-41d4-a716-446655440000
```

**Response:**
```json
{
  "id": "uuid",
  "name": "Grand Ballroom Venues",
  "category": "venue",
  "contactType": "vendor",
  "address": "123 Main Street, New York, NY 10001",
  "website": "https://grandballroom.com",
  "phone": "+1 (555) 123-4567",
  "email": "info@grandballroom.com",
  "stars": 4.8,
  "reviews": 342,
  "taskContacts": [
    {
      "task": {
        "id": "task-uuid",
        "title": "Book venue",
        "event": {
          "name": "Annual Gala 2025"
        }
      }
    }
  ],
  "emails": [
    {
      "id": "email-uuid",
      "subject": "Venue Booking Confirmation",
      "status": "sent",
      "sentAt": "2025-01-10T14:30:00.000Z"
    }
  ],
  "createdAt": "2025-01-15T10:00:00.000Z",
  "updatedAt": "2025-01-15T10:00:00.000Z"
}
```

---

### 3. Get Contact Statistics
**GET** `/contacts/stats`

Get comprehensive statistics about contacts in the database.

**Example:**
```bash
curl http://localhost:3000/contacts/stats
```

**Response:**
```json
{
  "total": 40,
  "averageStars": 4.79,
  "averageReviews": 229,
  "byCategory": [
    { "category": "venue", "count": 21 },
    { "category": "catering", "count": 2 },
    { "category": "photography", "count": 1 }
  ],
  "byType": [
    { "contactType": "vendor", "count": 40 }
  ]
}
```

---

### 4. Get All Categories
**GET** `/contacts/categories`

List all contact categories with counts.

**Example:**
```bash
curl http://localhost:3000/contacts/categories
```

**Response:**
```json
[
  { "category": "venue", "count": 21 },
  { "category": "catering", "count": 2 },
  { "category": "photography", "count": 1 }
]
```

---

### 5. Get All Contact Types
**GET** `/contacts/types`

List all contact types with counts.

**Example:**
```bash
curl http://localhost:3000/contacts/types
```

**Response:**
```json
[
  { "contactType": "vendor", "count": 40 },
  { "contactType": "client", "count": 5 }
]
```

---

### 6. Create Contact
**POST** `/contacts`

Create a new contact.

**Body:**
```json
{
  "name": "Elegant Catering",
  "category": "catering",
  "contactType": "vendor",
  "address": "456 Food Street, Boston, MA 02101",
  "website": "https://elegantcatering.com",
  "phone": "+1 (555) 987-6543",
  "email": "contact@elegantcatering.com",
  "stars": 4.7,
  "reviews": 156
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/contacts \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Elegant Catering",
    "category": "catering",
    "contactType": "vendor",
    "email": "contact@elegantcatering.com"
  }'
```

**Response:**
```json
{
  "id": "new-uuid",
  "name": "Elegant Catering",
  "category": "catering",
  "contactType": "vendor",
  "email": "contact@elegantcatering.com",
  "createdAt": "2025-01-15T10:00:00.000Z",
  "updatedAt": "2025-01-15T10:00:00.000Z"
}
```

---

### 7. Update Contact
**PATCH** `/contacts/:id`

Update an existing contact.

**Parameters:**
- `id` (string): Contact ID

**Body:**
```json
{
  "stars": 4.9,
  "reviews": 425
}
```

**Example:**
```bash
curl -X PATCH http://localhost:3000/contacts/550e8400-e29b-41d4-a716-446655440000 \
  -H "Content-Type: application/json" \
  -d '{"stars": 4.9}'
```

---

### 8. Delete Contact
**DELETE** `/contacts/:id`

Delete a contact.

**Parameters:**
- `id` (string): Contact ID

**Example:**
```bash
curl -X DELETE http://localhost:3000/contacts/550e8400-e29b-41d4-a716-446655440000
```

**Response:** 204 No Content

---

## Contact Types

The following contact types are available:
- `vendor` - Service providers (default)
- `client` - Customers or clients
- `supplier` - Material suppliers
- `partner` - Business partners
- `other` - Other types of contacts

## Categories

Common categories include:
- `venue` - Event venues
- `catering` - Food and catering services
- `photography` - Photography services
- `entertainment` - DJ, bands, performers
- `florist` - Flower arrangements
- `decoration` - Event decoration
- `transportation` - Transportation services
- `bakery` - Cakes and desserts
- `av-equipment` - Audio/visual equipment
- `security` - Security services
- `equipment-rental` - Equipment rentals
- `printing` - Printing and stationery
- `beauty` - Hair and makeup
- `videography` - Video services
- `furniture` - Furniture rentals
- `lighting` - Lighting services
- `parking` - Parking services
- `consulting` - Event consulting
- `bar-service` - Bar and beverage services

## Testing

Run the automated test script:
```bash
./test-contacts-api.sh
```

This will test all endpoints and display the results.

## Notes

- All IDs are UUIDs
- Timestamps are in ISO 8601 format
- Star ratings range from 0 to 5
- The API supports full CRUD operations
- Contacts can be associated with tasks and emails
- Use pagination for large result sets
- Search is case-insensitive
