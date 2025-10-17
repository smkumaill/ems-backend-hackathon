# Workflow & Stage Management System

## Overview

The EMS (Event Management System) now includes a comprehensive workflow and stage management system that allows tasks to progress through predefined stages, with full history tracking.

## Key Features

- ✅ **Predefined Workflows**: Create workflows with sequential stages
- ✅ **Automatic Stage Assignment**: Tasks automatically start at the first stage
- ✅ **Stage Progression**: Move tasks forward through stages sequentially
- ✅ **Direct Stage Jumping**: Move to any stage within the workflow
- ✅ **Stage History Tracking**: Complete audit trail of stage transitions
- ✅ **Workflow Completion**: Automatic marking when all stages are complete

## Database Schema

### Workflow Model
```prisma
model Workflow {
  id          String          @id @default(uuid())
  name        String          @unique
  description String?
  category    String          // venue-scouting, catering, entertainment, etc.
  isActive    Boolean         @default(true)
  stages      WorkflowStage[]
  tasks       Task[]
  createdAt   DateTime        @default(now())
  updatedAt   DateTime        @updatedAt
}
```

### WorkflowStage Model
```prisma
model WorkflowStage {
  id              String             @id @default(uuid())
  workflowId      String
  workflow        Workflow           @relation(fields: [workflowId], references: [id])
  name            String
  description     String?
  order           Int                // Stage order/sequence (1, 2, 3, etc.)
  tasks           Task[]             // Tasks currently at this stage
  stageHistory    TaskStageHistory[] // Historical transitions
}
```

### Task Model (Workflow Fields)
```prisma
model Task {
  // ... other fields ...
  
  workflowId      String?
  workflow        Workflow?      @relation(fields: [workflowId])
  currentStageId  String?
  currentStage    WorkflowStage? @relation(fields: [currentStageId])
  workflowStatus  String         @default("not_started")
                                 // Statuses: not_started, in_progress, completed, cancelled
  stageHistory    TaskStageHistory[]
}
```

### TaskStageHistory Model
```prisma
model TaskStageHistory {
  id          String        @id @default(uuid())
  taskId      String
  task        Task          @relation(fields: [taskId])
  stageId     String
  stage       WorkflowStage @relation(fields: [stageId])
  enteredAt   DateTime      @default(now())
  exitedAt    DateTime?
  notes       String?
  createdAt   DateTime      @default(now())
}
```

## Predefined Workflows

### Venue Scouting Workflow
**Category**: `venue-scouting`

**Stages**:
1. **Communication Initiated** - Initial outreach to potential venues
2. **Negotiating with Multiple Vendors** - Comparing options and negotiating terms
3. **Booked** - Venue confirmed and booked

## API Endpoints

### Workflows

#### GET /workflows
List all available workflows
```bash
curl -X GET http://localhost:3001/workflows
```

#### GET /workflows/:id
Get workflow details including all stages
```bash
curl -X GET http://localhost:3001/workflows/{workflowId}
```

### Tasks with Workflows

#### POST /tasks
Create a task and assign it to a workflow
```bash
curl -X POST http://localhost:3001/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Find Wedding Venue",
    "type": "venue-scouting",
    "workflowId": "workflow-uuid-here",
    "eventId": "event-uuid-here",
    "budget": "75000",
    "additionalDetails": "Looking for elegant outdoor venue"
  }'
```

**Note**: When a task is created with a `workflowId`:
- The task is automatically assigned to the first stage (order: 1)
- `workflowStatus` is set to `in_progress`
- An initial stage history entry is created

#### GET /tasks/:id
Get task details including current stage and workflow
```bash
curl -X GET http://localhost:3001/tasks/{taskId}
```

Response includes:
```json
{
  "id": "task-uuid",
  "name": "Find Wedding Venue",
  "workflowId": "workflow-uuid",
  "workflow": {
    "id": "workflow-uuid",
    "name": "Venue Scouting",
    "category": "venue-scouting"
  },
  "currentStageId": "stage-uuid",
  "currentStage": {
    "id": "stage-uuid",
    "name": "Communication Initiated",
    "order": 1
  },
  "workflowStatus": "in_progress"
}
```

### Stage Management

#### POST /tasks/:id/stage/next
Move task to the next stage in sequence

```bash
curl -X POST http://localhost:3001/tasks/{taskId}/stage/next \
  -H "Content-Type: application/json" \
  -d '{
    "notes": "Initial emails sent to 5 potential venues"
  }'
```

**Behavior**:
- Closes the current stage (sets `exitedAt`)
- Moves to the next stage in sequence (order + 1)
- Creates new stage history entry
- If already at last stage, marks workflow as `completed`

#### POST /tasks/:id/stage/:stageId
Move task to a specific stage (skip forward or backward)

```bash
curl -X POST http://localhost:3001/tasks/{taskId}/stage/{stageId} \
  -H "Content-Type: application/json" \
  -d '{
    "notes": "Jumping directly to Booked stage due to special circumstances"
  }'
```

**Behavior**:
- Validates that stage belongs to the task's workflow
- Closes current stage
- Moves to specified stage
- Creates stage history entry
- Sets workflow status to `in_progress`

#### GET /tasks/:id/stage-history
Get complete history of stage transitions

```bash
curl -X GET http://localhost:3001/tasks/{taskId}/stage-history
```

Response:
```json
[
  {
    "id": "history-uuid-1",
    "taskId": "task-uuid",
    "stageId": "stage-uuid-1",
    "stage": {
      "id": "stage-uuid-1",
      "name": "Communication Initiated",
      "order": 1
    },
    "enteredAt": "2025-10-17T10:00:00Z",
    "exitedAt": "2025-10-17T14:30:00Z",
    "notes": "Initial emails sent to 5 potential venues"
  },
  {
    "id": "history-uuid-2",
    "taskId": "task-uuid",
    "stageId": "stage-uuid-2",
    "stage": {
      "id": "stage-uuid-2",
      "name": "Negotiating with Multiple Vendors",
      "order": 2
    },
    "enteredAt": "2025-10-17T14:30:00Z",
    "exitedAt": null,
    "notes": "Comparing 3 venue options"
  }
]
```

## Workflow Statuses

| Status | Description |
|--------|-------------|
| `not_started` | Task created without workflow, or workflow not yet begun |
| `in_progress` | Task is actively progressing through workflow stages |
| `completed` | All workflow stages have been completed |
| `cancelled` | Workflow was cancelled before completion |

## Usage Examples

### Example 1: Create Task with Venue Scouting Workflow

```typescript
// 1. Get the venue scouting workflow ID
const workflows = await fetch('http://localhost:3001/workflows');
const venueWorkflow = workflows.find(w => w.category === 'venue-scouting');

// 2. Create task with workflow
const task = await fetch('http://localhost:3001/tasks', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Find Conference Venue',
    type: 'venue-scouting',
    workflowId: venueWorkflow.id,
    eventId: 'your-event-id',
    budget: '50000',
    additionalDetails: 'Need space for 300 attendees with A/V equipment'
  })
});

// Task is now at "Communication Initiated" stage automatically
console.log(task.currentStage.name); // "Communication Initiated"
```

### Example 2: Progress Through Stages

```typescript
const taskId = 'your-task-id';

// Move to next stage (Negotiating with Multiple Vendors)
await fetch(`http://localhost:3001/tasks/${taskId}/stage/next`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    notes: 'Received responses from 3 venues. Comparing pricing and availability.'
  })
});

// Move to next stage (Booked)
await fetch(`http://localhost:3001/tasks/${taskId}/stage/next`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    notes: 'Booked Grand Ballroom. Contract signed, deposit paid.'
  })
});

// Try to move beyond last stage (will mark as completed)
const result = await fetch(`http://localhost:3001/tasks/${taskId}/stage/next`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    notes: 'All venue tasks completed'
  })
});

console.log(result.workflowStatus); // "completed"
```

### Example 3: View Complete Stage History

```typescript
const history = await fetch(`http://localhost:3001/tasks/${taskId}/stage-history`);

history.forEach(entry => {
  const duration = entry.exitedAt 
    ? new Date(entry.exitedAt) - new Date(entry.enteredAt)
    : 'Still in progress';
    
  console.log(`${entry.stage.name}: ${duration}ms - ${entry.notes}`);
});
```

## Adding New Workflows

### Via Database Seed Script

1. Create a new workflow entry in `seed-workflows.ts`:

```typescript
{
  name: 'Catering Selection',
  description: 'Process for selecting and booking catering services',
  category: 'catering',
  stages: [
    { name: 'Research Options', order: 1, description: 'Research potential caterers' },
    { name: 'Request Quotes', order: 2, description: 'Request quotes from caterers' },
    { name: 'Taste Testing', order: 3, description: 'Schedule and conduct taste tests' },
    { name: 'Contract Negotiation', order: 4, description: 'Negotiate terms and pricing' },
    { name: 'Booked', order: 5, description: 'Caterer confirmed and booked' },
  ],
}
```

2. Run the seed script:
```bash
npx ts-node seed-workflows.ts
```

### Via API (Future Enhancement)

Create workflow management endpoints to allow dynamic workflow creation through the API.

## Best Practices

1. **Always Include Notes**: When moving stages, include meaningful notes for audit trail
2. **Check Current Stage**: Before moving, verify the task is in the expected stage
3. **Handle Completion**: Check `workflowStatus` after stage transitions
4. **Use Stage History**: Review history to understand task progression
5. **Workflow Selection**: Match workflow category to task type for consistency

## Testing

Run the comprehensive test script:

```bash
./test-workflow-stages.sh
```

This script demonstrates:
- Workflow retrieval
- Task creation with workflow
- Sequential stage progression
- Stage history tracking
- Workflow completion

## Future Enhancements

- [ ] Stage-specific actions and webhooks
- [ ] Conditional stage branching
- [ ] Stage permissions and approvals
- [ ] Time-based stage transitions
- [ ] Stage-specific email templates
- [ ] Workflow templates library
- [ ] Stage analytics and reporting
- [ ] Parallel stage execution
- [ ] Stage rollback capabilities

## Troubleshooting

### Task Not Progressing to First Stage

**Issue**: Task created but `currentStageId` is null

**Solution**: Ensure the workflow has at least one stage with `order: 1`

### Cannot Move to Next Stage

**Issue**: Error when calling `/stage/next`

**Possible Causes**:
- Task not associated with a workflow
- No current stage set
- Already at last stage (workflow completed)

**Solution**: Check task's `workflowId` and `currentStageId`

### Stage History Missing

**Issue**: Stage history not being created

**Solution**: Verify Prisma client has been regenerated after schema changes:
```bash
npx prisma generate
```

## Related Documentation

- [Task Management API](./TASK_EMAIL_SENDING.md)
- [Email System](./EMAIL_SYSTEM_SUMMARY.md)
- [Database Schema](./prisma/schema.prisma)
