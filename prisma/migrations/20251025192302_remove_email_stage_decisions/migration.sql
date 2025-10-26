/*
  Warnings:

  - You are about to drop the `email_stage_decisions` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."email_stage_decisions" DROP CONSTRAINT "email_stage_decisions_emailId_fkey";

-- DropForeignKey
ALTER TABLE "public"."email_stage_decisions" DROP CONSTRAINT "email_stage_decisions_stageId_fkey";

-- DropForeignKey
ALTER TABLE "public"."email_stage_decisions" DROP CONSTRAINT "email_stage_decisions_taskId_fkey";

-- DropTable
DROP TABLE "public"."email_stage_decisions";
