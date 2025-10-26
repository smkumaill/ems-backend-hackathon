DO $$ BEGIN
    CREATE TYPE "AuthProvider" AS ENUM ('LOCAL', 'BETTER_AUTH', 'GOOGLE');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "UserRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INVITED', 'DISABLED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Update users table to adopt new auth structure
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

-- Create sessions table for refresh tokens once users table exists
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
