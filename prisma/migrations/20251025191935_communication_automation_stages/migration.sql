-- CreateTable
CREATE TABLE "workflow_communication_stages" (
    "id" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL,
    "instructions" TEXT,
    "exampleIndicators" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_communication_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_stage_decisions" (
    "id" TEXT NOT NULL,
    "emailId" TEXT NOT NULL,
    "taskId" TEXT,
    "stageId" TEXT NOT NULL,
    "llmModel" TEXT,
    "confidence" DOUBLE PRECISION,
    "reasoning" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_stage_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_thread_stage_decisions" (
    "id" TEXT NOT NULL,
    "threadKey" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "taskId" TEXT,
    "latestEmailId" TEXT NOT NULL,
    "llmModel" TEXT,
    "confidence" DOUBLE PRECISION,
    "reasoning" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_thread_stage_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "workflow_communication_stages_workflowId_key_key" ON "workflow_communication_stages"("workflowId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_communication_stages_workflowId_order_key" ON "workflow_communication_stages"("workflowId", "order");

-- CreateIndex
CREATE INDEX "email_stage_decisions_taskId_idx" ON "email_stage_decisions"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "email_stage_decisions_emailId_key" ON "email_stage_decisions"("emailId");

-- CreateIndex
CREATE INDEX "email_thread_stage_decisions_taskId_idx" ON "email_thread_stage_decisions"("taskId");

-- CreateIndex
CREATE INDEX "email_thread_stage_decisions_stageId_idx" ON "email_thread_stage_decisions"("stageId");

-- CreateIndex
CREATE UNIQUE INDEX "email_thread_stage_decisions_threadKey_key" ON "email_thread_stage_decisions"("threadKey");

-- AddForeignKey
ALTER TABLE "workflow_communication_stages" ADD CONSTRAINT "workflow_communication_stages_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_stage_decisions" ADD CONSTRAINT "email_stage_decisions_emailId_fkey" FOREIGN KEY ("emailId") REFERENCES "emails"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_stage_decisions" ADD CONSTRAINT "email_stage_decisions_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_stage_decisions" ADD CONSTRAINT "email_stage_decisions_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "workflow_communication_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_thread_stage_decisions" ADD CONSTRAINT "email_thread_stage_decisions_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "workflow_communication_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_thread_stage_decisions" ADD CONSTRAINT "email_thread_stage_decisions_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_thread_stage_decisions" ADD CONSTRAINT "email_thread_stage_decisions_latestEmailId_fkey" FOREIGN KEY ("latestEmailId") REFERENCES "emails"("id") ON DELETE CASCADE ON UPDATE CASCADE;
