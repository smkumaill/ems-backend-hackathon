# Workflow Stage Management - Visual Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        WORKFLOW STAGE MANAGEMENT SYSTEM                      │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│  1. WORKFLOW DEFINITION                                                  │
└──────────────────────────────────────────────────────────────────────────┘

   Workflow: Venue Scouting
   Category: venue-scouting
   
   ┌────────────────────┐      ┌──────────────────────┐      ┌──────────┐
   │  Stage 1 (order=1) │─────▶│  Stage 2 (order=2)   │─────▶│ Stage 3  │
   │                    │      │                      │      │(order=3) │
   │   Communication    │      │   Negotiating with   │      │  Booked  │
   │    Initiated       │      │  Multiple Vendors    │      │          │
   └────────────────────┘      └──────────────────────┘      └──────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│  2. TASK CREATION WITH WORKFLOW                                          │
└──────────────────────────────────────────────────────────────────────────┘

   POST /tasks
   {
     "name": "Find Wedding Venue",
     "workflowId": "venue-scouting-id",
     "eventId": "event-123"
   }
   
   ┌─────────────────────────────────────────────────────────────┐
   │  Task Created                                               │
   │  ✓ workflowId: venue-scouting-id                           │
   │  ✓ currentStageId: stage-1-id (Communication Initiated)    │
   │  ✓ workflowStatus: "in_progress"                           │
   │  ✓ Stage History Entry Created                             │
   └─────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│  3. STAGE PROGRESSION                                                    │
└──────────────────────────────────────────────────────────────────────────┘

   Current State:
   ┌─────────────────────────────────────────────────────────────┐
   │  Task at: Communication Initiated                           │
   │  Status: in_progress                                        │
   └─────────────────────────────────────────────────────────────┘
   
   POST /tasks/{id}/stage/next
   { "notes": "Sent emails to 5 venues" }
   
   Actions:
   1. Close current stage (set exitedAt timestamp)
   2. Move to next stage (Negotiating with Multiple Vendors)
   3. Create new history entry
   
   New State:
   ┌─────────────────────────────────────────────────────────────┐
   │  Task at: Negotiating with Multiple Vendors                │
   │  Status: in_progress                                        │
   └─────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│  4. STAGE HISTORY TIMELINE                                               │
└──────────────────────────────────────────────────────────────────────────┘

   ┌─────────────────────────────────────────────────────────────────────┐
   │ History Entry 1                                                     │
   ├─────────────────────────────────────────────────────────────────────┤
   │ Stage: Communication Initiated                                      │
   │ Entered: Oct 17, 10:00 AM                                          │
   │ Exited:  Oct 17, 2:30 PM                                           │
   │ Duration: 4.5 hours                                                 │
   │ Notes: "Sent emails to 5 venues"                                   │
   └─────────────────────────────────────────────────────────────────────┘
   
   ┌─────────────────────────────────────────────────────────────────────┐
   │ History Entry 2                                                     │
   ├─────────────────────────────────────────────────────────────────────┤
   │ Stage: Negotiating with Multiple Vendors                           │
   │ Entered: Oct 17, 2:30 PM                                           │
   │ Exited:  Oct 18, 11:00 AM                                          │
   │ Duration: 20.5 hours                                                │
   │ Notes: "Comparing 3 venue options. Selected Grand Ballroom"       │
   └─────────────────────────────────────────────────────────────────────┘
   
   ┌─────────────────────────────────────────────────────────────────────┐
   │ History Entry 3                                                     │
   ├─────────────────────────────────────────────────────────────────────┤
   │ Stage: Booked                                                       │
   │ Entered: Oct 18, 11:00 AM                                          │
   │ Exited:  null (current stage)                                      │
   │ Duration: Active                                                    │
   │ Notes: "Contract signed. Deposit paid: $5000"                      │
   └─────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│  5. WORKFLOW COMPLETION                                                  │
└──────────────────────────────────────────────────────────────────────────┘

   At Stage 3 (Booked - Final Stage):
   POST /tasks/{id}/stage/next
   { "notes": "All tasks completed" }
   
   ┌─────────────────────────────────────────────────────────────┐
   │  No More Stages Found                                       │
   │  ✓ Close current stage (set exitedAt)                      │
   │  ✓ Update workflowStatus: "completed"                      │
   │  ✓ Task remains at final stage                             │
   └─────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│  6. DATABASE RELATIONSHIPS                                               │
└──────────────────────────────────────────────────────────────────────────┘

   Workflow (1) ──────▶ WorkflowStage (*) ──────▶ TaskStageHistory (*)
      │                       │                           │
      │                       │                           │
      ▼                       ▼                           ▼
    Task (*)               Task (*)                    Task (1)
    (workflowId)       (currentStageId)               (taskId)

┌──────────────────────────────────────────────────────────────────────────┐
│  7. API ENDPOINTS SUMMARY                                                │
└──────────────────────────────────────────────────────────────────────────┘

   Workflows
   ├── GET  /workflows              → List all workflows
   └── GET  /workflows/:id          → Get workflow with stages
   
   Tasks
   ├── POST   /tasks                → Create task (with workflowId)
   ├── GET    /tasks/:id            → Get task with current stage
   ├── POST   /tasks/:id/stage/next → Move to next stage
   ├── POST   /tasks/:id/stage/:sid → Move to specific stage
   └── GET    /tasks/:id/stage-history → View transition history

┌──────────────────────────────────────────────────────────────────────────┐
│  8. WORKFLOW STATUSES                                                    │
└──────────────────────────────────────────────────────────────────────────┘

   not_started ──────▶ in_progress ──────▶ completed
        │                                       ▲
        │                                       │
        └───────────────▶ cancelled ────────────┘

   Status Transitions:
   • not_started → in_progress  : When task assigned to first stage
   • in_progress → completed    : When moving past last stage
   • any → cancelled            : Manual cancellation (future feature)

┌──────────────────────────────────────────────────────────────────────────┐
│  9. EXAMPLE USE CASE: VENUE SCOUTING                                     │
└──────────────────────────────────────────────────────────────────────────┘

   Day 1, 10:00 AM
   ┌────────────────────────────────────────────────────────────┐
   │ 📝 Task Created: "Find Wedding Venue"                      │
   │ 🔄 Auto-assigned to: Communication Initiated               │
   │ 📧 Action: Send inquiry emails to 5 potential venues       │
   └────────────────────────────────────────────────────────────┘
   
   Day 1, 2:30 PM (4.5 hours later)
   ┌────────────────────────────────────────────────────────────┐
   │ ➡️  Moved to: Negotiating with Multiple Vendors            │
   │ 💬 Received 3 responses                                    │
   │ 📊 Comparing pricing, availability, amenities              │
   └────────────────────────────────────────────────────────────┘
   
   Day 2, 11:00 AM (20.5 hours later)
   ┌────────────────────────────────────────────────────────────┐
   │ ➡️  Moved to: Booked                                        │
   │ ✅ Grand Ballroom selected                                 │
   │ 📝 Contract signed                                         │
   │ 💰 Deposit paid: $5,000                                    │
   └────────────────────────────────────────────────────────────┘
   
   Day 2, 11:05 AM
   ┌────────────────────────────────────────────────────────────┐
   │ 🎉 Workflow Completed!                                     │
   │ ⏱️  Total Duration: 25 hours                               │
   │ 📋 3 stages completed                                      │
   └────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│  10. KEY FEATURES                                                        │
└──────────────────────────────────────────────────────────────────────────┘

   ✅ Automatic Stage Assignment
      └─ Tasks start at first stage when created with workflow
   
   ✅ Sequential Progression
      └─ Move through stages in order with /stage/next
   
   ✅ Direct Stage Jumping
      └─ Jump to any stage with /stage/:stageId
   
   ✅ Complete History
      └─ Every transition logged with timestamps and notes
   
   ✅ Duration Tracking
      └─ Calculate time spent in each stage
   
   ✅ Workflow Completion Detection
      └─ Automatically detect when all stages complete
   
   ✅ Audit Trail
      └─ Notes field for context on each transition
   
   ✅ Extensible
      └─ Easy to add new workflows and stages

┌──────────────────────────────────────────────────────────────────────────┐
│  11. FUTURE ENHANCEMENTS                                                 │
└──────────────────────────────────────────────────────────────────────────┘

   🔮 Planned Features:
   • Stage-specific email templates
   • Conditional stage branching
   • Time-based auto-transitions
   • Stage approval workflows
   • Parallel stage execution
   • Stage rollback capability
   • Analytics & reporting
   • Custom workflow creation via API
