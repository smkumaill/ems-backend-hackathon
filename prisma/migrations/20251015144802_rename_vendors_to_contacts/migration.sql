/*
  Warnings:

  - You are about to drop the column `vendorId` on the `emails` table. All the data in the column will be lost.
  - You are about to drop the `task_vendors` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `vendors` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."emails" DROP CONSTRAINT "emails_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "public"."task_vendors" DROP CONSTRAINT "task_vendors_taskId_fkey";

-- DropForeignKey
ALTER TABLE "public"."task_vendors" DROP CONSTRAINT "task_vendors_vendorId_fkey";

-- DropIndex
DROP INDEX "public"."emails_vendorId_taskId_idx";

-- AlterTable
ALTER TABLE "emails" DROP COLUMN "vendorId",
ADD COLUMN     "contactId" TEXT;

-- DropTable
DROP TABLE "public"."task_vendors";

-- DropTable
DROP TABLE "public"."vendors";

-- CreateTable
CREATE TABLE "contacts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "contactType" TEXT NOT NULL DEFAULT 'vendor',
    "address" TEXT,
    "website" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "stars" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviews" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_contacts" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "task_contacts_taskId_contactId_key" ON "task_contacts"("taskId", "contactId");

-- CreateIndex
CREATE INDEX "emails_contactId_taskId_idx" ON "emails"("contactId", "taskId");

-- AddForeignKey
ALTER TABLE "task_contacts" ADD CONSTRAINT "task_contacts_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_contacts" ADD CONSTRAINT "task_contacts_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emails" ADD CONSTRAINT "emails_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
