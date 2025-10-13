# Backend Setup Guide

## Quick Start (5 minutes)

### Step 1: Database Setup

You have two options:

#### Option A: Use PostgreSQL (Recommended)

1. **Install PostgreSQL:**
   - macOS: `brew install postgresql@14`
   - Or download from: https://www.postgresql.org/download/

2. **Start PostgreSQL:**
   ```bash
   brew services start postgresql@14
   ```

3. **Create database:**
   ```bash
   createdb ems
   ```

4. **Verify connection:**
   ```bash
   psql -d ems
   # Type \q to exit
   ```

#### Option B: Use Docker (Easiest)

```bash
docker run --name ems-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=ems \
  -p 5432:5432 \
  -d postgres:14
```

### Step 2: Update .env file

The `.env` file is already created. Update if needed:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ems?schema=public"
```

### Step 3: Run Prisma Migrations

```bash
# Generate Prisma Client
npx prisma generate

# Create and apply migrations
npx prisma migrate dev --name init
```

### Step 4: Seed Database (Optional)

Create a seed script if you want initial data.

### Step 5: Start the Server

```bash
npm run start:dev
```

The server will start at:
- **API**: http://localhost:3001
- **Swagger Docs**: http://localhost:3001/api

## Verification

Test the API:
```bash
curl http://localhost:3001
```

You should see: `Hello World!`

## Next: Generate Resources

Generate CRUD resources for your API:

```bash
# Generate Events resource
nest g resource events --no-spec

# Generate Tasks resource  
nest g resource tasks --no-spec

# Generate Vendors resource
nest g resource vendors --no-spec

# Generate Attendees resource
nest g resource attendees --no-spec
```

When prompted:
- Select: **REST API**
- Generate CRUD entry points? **Yes**

## Common Issues

### Issue: Port 3001 already in use
```bash
# Change PORT in .env file to 3002 or kill the process
lsof -ti:3001 | xargs kill -9
```

### Issue: Database connection failed
- Check if PostgreSQL is running: `pg_isready`
- Verify DATABASE_URL in .env
- Check database exists: `psql -l | grep ems`

### Issue: Prisma Client not generated
```bash
npx prisma generate
```

## Development Workflow

1. Make changes to schema: Edit `prisma/schema.prisma`
2. Create migration: `npx prisma migrate dev --name <description>`
3. Prisma Client updates automatically
4. Use in your services: `this.prisma.event.findMany()`

## Useful Commands

```bash
# View database in browser
npx prisma studio

# Reset database (CAUTION: Deletes all data)
npx prisma migrate reset

# Format Prisma schema
npx prisma format

# Check Prisma schema for errors
npx prisma validate
```

## Ready to Code!

Your backend is now ready. Start implementing your API endpoints!
