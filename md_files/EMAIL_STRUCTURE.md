# Email Structure for Vendor Communication

## Overview
The email system is designed to track email threads per vendor/attendee with proper task associations and template management.

## Database Structure

### Core Models

#### Email
- **Purpose**: Stores individual emails with full thread support
- **Key Features**:
  - Direct relations to `Vendor`, `Attendee`, `Event`, and `Task`
  - Thread support via `parentEmailId` 
  - Status tracking (draft, sent, replied, failed)
  - Full email metadata (subject, body, signature, tone)
  - Timestamps for sent/replied

```prisma
model Email {
  id              String    @id @default(uuid())
  workflowId      String
  workflow        EmailWorkflow @relation(fields: [workflowId], references: [id], onDelete: Cascade)
  
  // Recipient tracking
  recipientType   String    // 'vendor' or 'attendee'
  recipientId     String
  vendor          Vendor?   @relation(fields: [recipientId], references: [id], onDelete: Cascade)
  attendee        Attendee? @relation(fields: [recipientId], references: [id], onDelete: Cascade)
  recipientEmail  String
  recipientName   String
  
  // Context
  eventId         String?
  event           Event?    @relation(fields: [eventId], references: [id], onDelete: SetNull)
  taskId          String?
  task            Task?     @relation(fields: [taskId], references: [id], onDelete: SetNull)
  
  // Threading
  parentEmailId   String?
  parentEmail     Email?    @relation("EmailThread", fields: [parentEmailId], references: [id])
  replies         Email[]   @relation("EmailThread")
  
  // Email content
  subject         String
  body            String    @db.Text
  signature       String?
  stage           String
  status          String    @default("draft")
  
  // Metadata
  sentAt          DateTime?
  reply           String?   @db.Text
  repliedAt       DateTime?
  metadata        Json?
  
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  
  @@index([workflowId])
  @@index([recipientType, recipientId])
  @@index([eventId])
  @@index([taskId])
  @@index([parentEmailId])
}
```

#### TaskEmailTemplate
- **Purpose**: Associates email templates with tasks
- **Key Features**:
  - Links tasks to specific template types
  - Stores template content (subject, body, signature with placeholders)
  - Tracks which task generated which template

```prisma
model TaskEmailTemplate {
  id            String   @id @default(uuid())
  taskId        String
  task          Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  templateType  String   // 'venue-inquiry', 'follow-up', etc.
  
  // Template content with placeholders
  subjectTemplate    String
  bodyTemplate       String  @db.Text
  signatureTemplate  String?
  placeholders       String[] // Array of placeholder names
  instructions       String[] // Usage instructions
  tone              String
  
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  
  @@unique([taskId, templateType])
  @@index([taskId])
}
```

## How It Works

### 1. **Email Thread Tracking Per Vendor**

Each email chain with a vendor is tracked through:
- `recipientId` + `recipientType` identifies the vendor
- `parentEmailId` creates the thread hierarchy
- `replies` relation shows all responses

**Example Query - Get all emails for a specific vendor:**
```typescript
const vendorEmails = await prisma.email.findMany({
  where: {
    recipientType: 'vendor',
    recipientId: 'vendor-uuid',
  },
  include: {
    vendor: true,
    task: true,
    event: true,
    parentEmail: true,
    replies: true,
  },
  orderBy: { createdAt: 'asc' }
});
```

**Example Query - Get email thread:**
```typescript
const thread = await prisma.email.findMany({
  where: {
    OR: [
      { id: rootEmailId },
      { parentEmailId: rootEmailId }
    ]
  },
  include: {
    vendor: true,
    replies: {
      include: {
        replies: true // Nested replies
      }
    }
  },
  orderBy: { createdAt: 'asc' }
});
```

### 2. **Task-Template Association**

Each task can have multiple templates for different stages:

**Example - Save template for a task:**
```typescript
const template = await prisma.taskEmailTemplate.create({
  data: {
    taskId: 'task-uuid',
    templateType: 'venue-inquiry',
    subjectTemplate: 'Inquiry for {{EVENT_NAME}}',
    bodyTemplate: 'Dear {{RECIPIENT_NAME}}...',
    signatureTemplate: '{{SENDER_NAME}}\n{{SENDER_COMPANY}}',
    placeholders: ['RECIPIENT_NAME', 'EVENT_NAME', 'SENDER_NAME'],
    instructions: ['Replace {{RECIPIENT_NAME}} with vendor name'],
    tone: 'professional'
  }
});
```

**Example - Get all templates for a task:**
```typescript
const templates = await prisma.taskEmailTemplate.findMany({
  where: { taskId: 'task-uuid' },
  include: { task: true }
});
```

### 3. **Email Workflow**

The typical flow:

1. **Create Task** → Task is created for venue scouting
2. **Generate Template** → Template generated with event context
   ```typescript
   POST /email-engine/templates/generate
   { 
     templateType: 'venue-inquiry',
     eventId: 'event-uuid',
     taskId: 'task-uuid'
   }
   ```
3. **Save Template** → Template saved to `TaskEmailTemplate`
4. **Generate Emails** → For each vendor, generate personalized email
   ```typescript
   POST /email-engine/emails/generate
   {
     workflowId: 'workflow-uuid',
     recipientType: 'vendor',
     recipientId: 'vendor-uuid',
     eventId: 'event-uuid',
     taskId: 'task-uuid',
     stage: 'initial-inquiry'
   }
   ```
5. **Send Email** → Email sent and status updated to 'sent'
6. **Record Reply** → When vendor replies, update email with reply
7. **Follow-up** → Create new email with `parentEmailId` set

## Benefits

✅ **Per-Vendor Tracking**: All communication with each vendor is tracked separately
✅ **Thread History**: Full email thread history with parent-child relationships
✅ **Task Association**: Each email linked to specific task and event
✅ **Template Reuse**: Templates saved per task for consistency
✅ **Flexible Queries**: Efficient indexed queries for vendor emails, task emails, event emails
✅ **Type Safety**: Proper TypeScript types from Prisma Client

## Indexes

The following indexes ensure fast queries:
- `@@index([workflowId])` - Fast workflow email lookup
- `@@index([recipientType, recipientId])` - Fast vendor/attendee email lookup
- `@@index([eventId])` - Fast event email lookup
- `@@index([taskId])` - Fast task email lookup
- `@@index([parentEmailId])` - Fast thread traversal

## Next Steps

1. ✅ Database schema created and migrated
2. ✅ Prisma Client regenerated
3. 🔄 Implement email sending service
4. 🔄 Add template saving endpoint
5. 🔄 Add query endpoints for vendor threads
6. 🔄 Implement email provider integration (Gmail, SendGrid, etc.)
