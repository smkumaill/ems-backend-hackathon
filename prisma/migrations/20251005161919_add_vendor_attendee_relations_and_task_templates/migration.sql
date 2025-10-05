-- AlterTable
ALTER TABLE "emails" ADD COLUMN     "attendeeId" TEXT,
ADD COLUMN     "vendorId" TEXT;

-- CreateTable
CREATE TABLE "task_email_templates" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_email_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "task_email_templates_taskId_templateId_key" ON "task_email_templates"("taskId", "templateId");

-- CreateIndex
CREATE INDEX "emails_vendorId_taskId_idx" ON "emails"("vendorId", "taskId");

-- CreateIndex
CREATE INDEX "emails_attendeeId_eventId_idx" ON "emails"("attendeeId", "eventId");

-- CreateIndex
CREATE INDEX "emails_parentEmailId_idx" ON "emails"("parentEmailId");

-- AddForeignKey
ALTER TABLE "emails" ADD CONSTRAINT "emails_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emails" ADD CONSTRAINT "emails_attendeeId_fkey" FOREIGN KEY ("attendeeId") REFERENCES "attendees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_email_templates" ADD CONSTRAINT "task_email_templates_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_email_templates" ADD CONSTRAINT "task_email_templates_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "email_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
