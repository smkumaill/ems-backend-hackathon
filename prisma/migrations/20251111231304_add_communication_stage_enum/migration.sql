-- CreateEnum
CREATE TYPE "CommunicationStage" AS ENUM ('AWAITING_REPLY', 'WAITING_FOR_DECISION');

-- AlterTable
ALTER TABLE "emails" ADD COLUMN     "communicationStage" "CommunicationStage";
