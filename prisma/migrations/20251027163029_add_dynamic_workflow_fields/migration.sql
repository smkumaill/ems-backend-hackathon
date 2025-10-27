-- CreateTable
CREATE TABLE "workflow_fields" (
    "id" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "fieldLabel" TEXT NOT NULL,
    "fieldType" TEXT NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "defaultValue" TEXT,
    "options" JSONB,
    "validation" JSONB,
    "helpText" TEXT,
    "order" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_field_values" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "task_field_values_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workflow_fields_workflowId_idx" ON "workflow_fields"("workflowId");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_fields_workflowId_fieldName_key" ON "workflow_fields"("workflowId", "fieldName");

-- CreateIndex
CREATE INDEX "task_field_values_taskId_idx" ON "task_field_values"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "task_field_values_taskId_fieldName_key" ON "task_field_values"("taskId", "fieldName");

-- AddForeignKey
ALTER TABLE "workflow_fields" ADD CONSTRAINT "workflow_fields_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_field_values" ADD CONSTRAINT "task_field_values_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
