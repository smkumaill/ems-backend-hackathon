-- Create join table for event ownership
CREATE TABLE "event_users" (
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "event_users_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE,
    CONSTRAINT "event_users_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
    CONSTRAINT "event_users_pkey" PRIMARY KEY ("eventId", "userId")
);

CREATE INDEX "event_users_userId_idx" ON "event_users"("userId");

-- Backfill ownership from existing single-owner events
INSERT INTO "event_users" ("eventId", "userId", "createdAt")
SELECT "id", "userId", COALESCE("dateCreated", NOW())
FROM "events"
WHERE "userId" IS NOT NULL
ON CONFLICT ("eventId", "userId") DO NOTHING;

-- Remove legacy ownership column from events
ALTER TABLE "events" DROP CONSTRAINT IF EXISTS "events_userId_fkey";
DROP INDEX IF EXISTS "events_userId_idx";
ALTER TABLE "events" DROP COLUMN IF EXISTS "userId";
