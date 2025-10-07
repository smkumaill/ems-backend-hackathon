/*
  Warnings:

  - You are about to drop the column `isDefault` on the `task_email_templates` table. All the data in the column will be lost.
  - You are about to drop the column `templateId` on the `task_email_templates` table. All the data in the column will be lost.
  - You are about to drop the `email_templates` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[taskId,templateType]` on the table `task_email_templates` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `bodyTemplate` to the `task_email_templates` table without a default value. This is not possible if the table is not empty.
  - Added the required column `subjectTemplate` to the `task_email_templates` table without a default value. This is not possible if the table is not empty.
  - Added the required column `templateType` to the `task_email_templates` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tone` to the `task_email_templates` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `task_email_templates` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "public"."task_email_templates" DROP CONSTRAINT "task_email_templates_templateId_fkey";

-- DropIndex
DROP INDEX "public"."task_email_templates_taskId_templateId_key";

-- AlterTable
ALTER TABLE "task_email_templates" DROP COLUMN "isDefault",
DROP COLUMN "templateId",
ADD COLUMN     "bodyTemplate" TEXT NOT NULL,
ADD COLUMN     "instructions" TEXT[],
ADD COLUMN     "placeholders" TEXT[],
ADD COLUMN     "signatureTemplate" TEXT,
ADD COLUMN     "subjectTemplate" TEXT NOT NULL,
ADD COLUMN     "templateType" TEXT NOT NULL,
ADD COLUMN     "tone" TEXT NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- DropTable
DROP TABLE "public"."email_templates";

-- CreateIndex
CREATE INDEX "task_email_templates_taskId_idx" ON "task_email_templates"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "task_email_templates_taskId_templateType_key" ON "task_email_templates"("taskId", "templateType");
