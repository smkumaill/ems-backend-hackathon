# EMS Backend API

NestJS backend for the Event Management System (EMS).

## Features

- **NestJS Framework**: TypeScript-first backend framework
- **Prisma ORM**: Type-safe database access
- **PostgreSQL**: Relational database
- **Swagger/OpenAPI**: Auto-generated API documentation
- **Validation**: Request validation with class-validator
- **CORS**: Enabled for frontend integration

## Project Structure

```
src/
├── prisma/              # Prisma service and module
│   ├── prisma.service.ts
│   └── prisma.module.ts
├── app.controller.ts    # Main app controller
├── app.module.ts        # Root module
├── app.service.ts       # Main app service
└── main.ts             # Application entry point
```

## Prerequisites

- Node.js 18+
- PostgreSQL database
- npm or yarn

## Installation

1. Install dependencies:
```bash
npm install
```

2. Set up your database:
   - Install PostgreSQL if you haven't already
   - Create a database named `ems`
   - Update the `DATABASE_URL` in `.env` file

3. Run Prisma migrations:
```bash
npx prisma migrate dev --name init
```

4. Generate Prisma Client:
```bash
npx prisma generate
```

## Running the Application

### Development mode
```bash
npm run start:dev
```

The API will be available at:
- **API**: http://localhost:3001
- **Swagger Docs**: http://localhost:3001/api

### Production mode
```bash
npm run build
npm run start:prod
```

## Environment Variables

Create a `.env` file in the root directory:

```env
NODE_ENV=development
PORT=3001
FRONTEND_URL=http://localhost:3000
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ems?schema=public"
JWT_SECRET=your-secret-key-change-this-in-production
```

## Database Schema

The application uses the following models:
- **Event**: Events with dates, venue, details
- **Task**: Tasks associated with events
- **Subtask**: Subtasks for task tracking
- **Vendor**: Vendor/supplier information
- **Attendee**: Event attendee information
- **TaskVendor**: Many-to-many relation between tasks and vendors
- **EventAttendee**: Many-to-many relation between events and attendees

## Prisma Commands

```bash
# Create a new migration
npx prisma migrate dev --name <migration_name>

# Apply migrations
npx prisma migrate deploy

# Generate Prisma Client
npx prisma generate

# Open Prisma Studio (database GUI)
npx prisma studio

# Reset database
npx prisma migrate reset
```

## API Endpoints (To be implemented)

### Events
- `POST /events` - Create event
- `GET /events` - Get all events
- `GET /events/:id` - Get event by ID
- `PUT /events/:id` - Update event
- `DELETE /events/:id` - Delete event

### Tasks
- `POST /events/:eventId/tasks` - Create task
- `GET /events/:eventId/tasks` - Get tasks for event
- `GET /tasks/:id` - Get task by ID
- `PUT /tasks/:id` - Update task
- `DELETE /tasks/:id` - Delete task

### Vendors
- `POST /vendors` - Create vendor
- `GET /vendors` - Get all vendors
- `GET /vendors/:id` - Get vendor by ID
- `PUT /vendors/:id` - Update vendor
- `DELETE /vendors/:id` - Delete vendor

### Attendees
- `POST /attendees` - Create attendee
- `GET /attendees` - Get all attendees
- `GET /attendees/:id` - Get attendee by ID
- `PUT /attendees/:id` - Update attendee
- `DELETE /attendees/:id` - Delete attendee

## Testing

```bash
# Unit tests
npm run test

# e2e tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## Code Style

```bash
# Format code
npm run format

# Lint code
npm run lint
```

## Next Steps

1. Set up PostgreSQL database
2. Run migrations: `npx prisma migrate dev`
3. Generate modules/controllers for each resource:
   ```bash
   nest g resource events
   nest g resource tasks
   nest g resource vendors
   nest g resource attendees
   ```
4. Implement business logic in services
5. Add authentication (JWT)
6. Add authorization guards
7. Add pagination and filtering
8. Add file upload support
9. Add real-time notifications (WebSockets)

## Documentation

- [NestJS Documentation](https://docs.nestjs.com/)
- [Prisma Documentation](https://www.prisma.io/docs/)
- [Swagger/OpenAPI](https://swagger.io/specification/)

## License

UNLICENSED
