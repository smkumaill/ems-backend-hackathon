-- Ensure auth-related columns exist on users table after it is created
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'users'
    ) THEN
        ALTER TABLE "users"
            ADD COLUMN IF NOT EXISTS "passwordHash" TEXT,
            ADD COLUMN IF NOT EXISTS "authProvider" "AuthProvider" NOT NULL DEFAULT 'LOCAL',
            ADD COLUMN IF NOT EXISTS "authProviderId" TEXT,
            ADD COLUMN IF NOT EXISTS "roles" "UserRole"[] NOT NULL DEFAULT ARRAY[]::"UserRole"[],
            ADD COLUMN IF NOT EXISTS "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
            ADD COLUMN IF NOT EXISTS "lastLogin" TIMESTAMP(3),
            ADD COLUMN IF NOT EXISTS "isEmailVerified" BOOLEAN NOT NULL DEFAULT FALSE,
            DROP COLUMN IF EXISTS "password";
    END IF;
END $$;

-- Ensure sessions table exists with proper indexes
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'users'
    ) THEN
        CREATE TABLE IF NOT EXISTS "sessions" (
            "id" TEXT PRIMARY KEY,
            "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
            "refreshTokenHash" TEXT NOT NULL,
            "expiresAt" TIMESTAMP(3) NOT NULL,
            "revokedAt" TIMESTAMP(3),
            "userAgent" TEXT,
            "ipAddress" TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS "sessions_userId_idx" ON "sessions"("userId");
    END IF;
END $$;

-- Add user ownership to contacts
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "userId" TEXT;

DO $$
DECLARE
    default_user_id TEXT;
BEGIN
    SELECT id INTO default_user_id
    FROM "users"
    ORDER BY "createdAt" ASC
    LIMIT 1;

    IF default_user_id IS NULL THEN
        INSERT INTO "users" (
            "id",
            "email",
            "name",
            "authProvider",
            "roles",
            "status",
            "isEmailVerified",
            "createdAt",
            "updatedAt"
        )
        VALUES (
            '00000000-0000-0000-0000-000000000001',
            'default-owner@ems.local',
            'Default Owner',
            'LOCAL'::"AuthProvider",
            ARRAY['OWNER']::"UserRole"[],
            'ACTIVE'::"UserStatus",
            TRUE,
            NOW(),
            NOW()
        )
        ON CONFLICT ("id") DO NOTHING;

        SELECT id INTO default_user_id
        FROM "users"
        ORDER BY "createdAt" ASC
        LIMIT 1;

        IF default_user_id IS NULL THEN
            RAISE EXCEPTION 'Cannot backfill ownership because default user could not be created';
        END IF;
    END IF;

    UPDATE "events"
    SET "userId" = default_user_id
    WHERE "userId" IS NULL;

    UPDATE "contacts"
    SET "userId" = default_user_id
    WHERE "userId" IS NULL;
END $$;

ALTER TABLE "events"
    ALTER COLUMN "userId" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "events_userId_idx" ON "events"("userId");

ALTER TABLE "contacts"
    ALTER COLUMN "userId" SET NOT NULL;

DO $$
BEGIN
    ALTER TABLE "contacts"
        ADD CONSTRAINT "contacts_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "contacts_userId_idx" ON "contacts"("userId");
