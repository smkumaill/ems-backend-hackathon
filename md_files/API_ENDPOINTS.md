# EMS Backend API Endpoints

## Base URL
```
http://localhost:3001
```

## Swagger Documentation
```
http://localhost:3001/api
```

## Available Endpoints

### Events (`/events`)
- `POST /events` - Create a new event
- `GET /events` - Get all events
- `GET /events/:id` - Get event by ID (includes tasks, subtasks, and attendees)
- `PATCH /events/:id` - Update event
- `DELETE /events/:id` - Delete event
- `POST /events/:id/tasks` - Add task to event

### Tasks (`/tasks`)
- `POST /tasks` - Create a new task
- `GET /tasks` - Get all tasks  
- `GET /tasks/:id` - Get task by ID (includes subtasks and vendors)
- `PATCH /tasks/:id` - Update task
- `DELETE /tasks/:id` - Delete task
- `POST /tasks/:id/subtasks` - Add subtask to task

### Vendors (`/vendors`)
- `POST /vendors` - Create a new vendor
- `GET /vendors` - Get all vendors (supports `?type=vendor|personal` and `?category=` filters)
- `GET /vendors/search?q=` - Search vendors by name or category
- `GET /vendors/:id` - Get vendor by ID
- `PATCH /vendors/:id` - Update vendor
- `DELETE /vendors/:id` - Delete vendor

### Attendees (`/attendees`)
- `POST /attendees` - Create a new attendee
- `GET /attendees` - Get all attendees
- `GET /attendees/:id` - Get attendee by ID (includes events)
- `PATCH /attendees/:id` - Update attendee
- `DELETE /attendees/:id` - Delete attendee

## Example Requests

### Create an Event
```bash
curl -X POST http://localhost:3001/events \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Summer Conference 2025",
    "eventDate": "2025-07-15T00:00:00Z",
    "startTime": "09:00 AM",
    "endTime": "05:00 PM",
    "city": "New York",
    "venue": "Convention Center",
    "attendeeCount": 200
  }'
```

### Create a Task
```bash
curl -X POST http://localhost:3001/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "eventId": "your-event-id",
    "name": "Catering",
    "type": "vendor",
    "decisionDate": "2025-06-01T00:00:00Z",
    "budget": 5000,
    "vendorIds": ["vendor-id-1", "vendor-id-2"]
  }'
```

### Create a Vendor
```bash
curl -X POST http://localhost:3001/vendors \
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
  }'
```

### Search Vendors
```bash
curl http://localhost:3001/vendors/search?q=catering
```

## DTOs (Request Bodies)

### CreateEventDto
```typescript
{
  name: string;              // required
  eventDate: string;         // ISO date string, required
  startTime?: string;        // optional
  endTime?: string;          // optional
  city?: string;             // optional
  venue?: string;            // optional
  attendeeCount?: number;    // optional
  details?: string;          // optional
}
```

### CreateTaskDto
```typescript
{
  eventId: string;           // UUID, required
  name: string;              // required
  type: string;              // required
  decisionDate?: string;     // ISO date string, optional
  budget?: number;           // optional
  vendorIds?: string[];      // UUID array, optional
}
```

### CreateVendorDto
```typescript
{
  name: string;              // required
  category: string;          // required
  address: string;           // required
  website?: string;          // optional
  phone?: string;            // optional
  email?: string;            // email format, optional
  stars?: number;            // optional
  reviews?: number;          // optional
  type: string;              // required
}
```

### CreateAttendeeDto
```typescript
{
  name: string;              // required
  email: string;             // email format, required
  phone?: string;            // optional
  company?: string;          // optional
  role?: string;             // optional
}
```

## Response Formats

### Event Response
```json
{
  "id": "uuid",
  "name": "Summer Conference 2025",
  "eventDate": "2025-07-15T00:00:00Z",
  "dateCreated": "2025-01-04T14:08:14Z",
  "startTime": "09:00 AM",
  "endTime": "05:00 PM",
  "city": "New York",
  "venue": "Convention Center",
  "attendeeCount": 200,
  "details": null,
  "tasks": [],
  "eventAttendees": []
}
```

### Task Response
```json
{
  "id": "uuid",
  "eventId": "uuid",
  "name": "Catering",
  "type": "vendor",
  "decisionDate": "2025-06-01T00:00:00Z",
  "budget": 5000,
  "subtasks": [],
  "taskVendors": [
    {
      "vendor": {
        "id": "uuid",
        "name": "Delicious Catering Co",
        "category": "Catering"
      }
    }
  ]
}
```

## Status Codes

- `200` - OK (GET, PATCH)
- `201` - Created (POST)
- `204` - No Content (DELETE)
- `400` - Bad Request (validation error)
- `404` - Not Found
- `500` - Internal Server Error

## Notes

- All IDs are UUIDs (not numbers)
- All dates should be in ISO 8601 format
- Request bodies are validated using class-validator
- CORS is enabled for `http://localhost:3000` (frontend)
- Global validation pipe is enabled
- All endpoints are documented in Swagger UI
