# Email Tracking Structure

## Overview
This document explains how emails are tracked per vendor/attendee with support for threading and task-template associations.

## Database Schema Improvements

### 1. Direct Vendor/Attendee Relations in Email Model

```prisma
model Email {
  // Existing fields...
  recipientType   String         // "vendor" or "attendee"
  recipientId     String?        // Generic ID (kept for backwards compatibility)
  
  // NEW: Direct foreign key relations
  vendorId        String?        // Direct vendor relation
  vendor          Vendor?        @relation(fields: [vendorId], references: [id])
  attendeeId      String?        // Direct attendee relation
  attendee        Attendee?      @relation(fields: [attendeeId], references: [id])
  
  // For threading
  parentEmailId   String?
  parentEmail     Email?         @relation("EmailThread")
  replies         Email[]        @relation("EmailThread")
  
  // Indexes for fast queries
  @@index([vendorId, taskId])    // Get all emails for vendor in a task
  @@index([attendeeId, eventId]) // Get all emails for attendee in an event
  @@index([parentEmailId])       // Get email threads
}
```

### 2. Task-Template Association

```prisma
model TaskEmailTemplate {
  id          String   @id @default(uuid())
  taskId      String
  templateId  String
  task        Task     @relation(...)
  template    EmailTemplate @relation(...)
  isDefault   Boolean  @default(false)  // Mark default template for the task
  
  @@unique([taskId, templateId])
}
```

## Use Cases

### 1. Track All Emails to a Vendor for a Specific Task

```typescript
const emails = await prisma.email.findMany({
  where: {
    vendorId: vendorId,
    taskId: taskId,
  },
  include: {
    vendor: true,
    task: true,
    replies: true,  // Include email thread
  },
  orderBy: { createdAt: 'asc' }
});
```

### 2. Get Email Thread for a Vendor

```typescript
const emailThread = await prisma.email.findMany({
  where: {
    vendorId: vendorId,
    taskId: taskId,
    // Only get root emails (no parent)
    parentEmailId: null,
  },
  include: {
    replies: {
      include: {
        replies: true  // Nested replies
      }
    },
    vendor: true,
  }
});
```

### 3. Associate Template with Task

```typescript
const taskTemplate = await prisma.taskEmailTemplate.create({
  data: {
    taskId: taskId,
    templateId: templateId,
    isDefault: true,
  }
});
```

### 4. Get Default Template for a Task

```typescript
const defaultTemplate = await prisma.taskEmailTemplate.findFirst({
  where: {
    taskId: taskId,
    isDefault: true,
  },
  include: {
    template: true
  }
});
```

## Email Workflow

### Creating an Email with Vendor Association

```typescript
const email = await prisma.email.create({
  data: {
    workflowId: workflowId,
    eventId: event.id,
    taskId: task.id,
    
    // Generic fields (backwards compatible)
    recipientType: 'vendor',
    recipientId: vendor.id,
    recipientEmail: vendor.email,
    recipientName: vendor.name,
    
    // NEW: Direct relations
    vendorId: vendor.id,  // For proper foreign key
    
    subject: generatedEmail.subject,
    body: generatedEmail.body,
    stage: 'initial-inquiry',
    status: 'draft',
  },
  include: {
    vendor: true,  // Now you can include vendor data
    task: true,
    event: true,
  }
});
```

### Creating a Reply (Threading)

```typescript
const reply = await prisma.email.create({
  data: {
    workflowId: originalEmail.workflowId,
    eventId: originalEmail.eventId,
    taskId: originalEmail.taskId,
    vendorId: originalEmail.vendorId,  // Same vendor
    recipientType: 'vendor',
    recipientEmail: originalEmail.recipientEmail,
    
    parentEmailId: originalEmail.id,  // Link to parent
    
    subject: `Re: ${originalEmail.subject}`,
    body: followUpBody,
    stage: 'follow-up',
    status: 'draft',
  }
});
```

## Benefits

### 1. **Proper Foreign Keys**
- Database enforces referential integrity
- Easier to join and query data
- Can cascade deletes properly

### 2. **Fast Queries with Indexes**
- Quickly find all emails for a vendor in a task
- Fast thread lookups
- Efficient event-attendee queries

### 3. **Template Management**
- Each task can have multiple templates
- Mark default template per task
- Easy to swap templates

### 4. **Thread Tracking**
- Complete email history per vendor
- Nested replies support
- Easy to display conversation view

## Example: Complete Vendor Email Flow

```typescript
// 1. Get task and vendor
const task = await prisma.task.findUnique({ where: { id: taskId }});
const vendor = await prisma.vendor.findUnique({ where: { id: vendorId }});

// 2. Get template for task (if exists)
const taskTemplate = await prisma.taskEmailTemplate.findFirst({
  where: { taskId: task.id, isDefault: true },
  include: { template: true }
});

// 3. Generate email using template
const generatedEmail = await emailGenerationService.generateEmailTemplate(
  'venue-inquiry',
  { eventId: task.eventId, taskId: task.id }
);

// 4. Create email with vendor association
const email = await prisma.email.create({
  data: {
    workflowId: workflow.id,
    taskId: task.id,
    eventId: task.eventId,
    vendorId: vendor.id,  // Direct relation
    recipientType: 'vendor',
    recipientEmail: vendor.email,
    subject: generatedEmail.subjectTemplate,
    body: generatedEmail.bodyTemplate,
    stage: 'initial-inquiry',
    status: 'draft',
  }
});

// 5. Send email (to be implemented)
await sendEmail(email);

// 6. Later: Get all emails for this vendor in this task
const vendorEmails = await prisma.email.findMany({
  where: {
    vendorId: vendor.id,
    taskId: task.id,
  },
  include: {
    replies: true,
  },
  orderBy: { createdAt: 'asc' }
});
```

## Next Steps

1. ✅ Database schema updated with direct relations
2. ✅ Migration applied
3. 🔲 Update email generation service to use new fields
4. 🔲 Create email sending functionality
5. 🔲 Create API endpoints for:
   - Getting vendor email threads
   - Managing task templates
   - Sending emails
6. 🔲 Implement email tracking dashboard
