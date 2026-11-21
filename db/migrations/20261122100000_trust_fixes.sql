-- Trust fixes from the 21 Nov audit: full date of birth, companion boundaries, concierge requests,
-- and extra photos waiting for the safety team again.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "birthDate" TIMESTAMP(3);
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "daytimeOnly" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "maxHours" INTEGER;
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "slotsSetAt" TIMESTAMP(3);
ALTER TABLE "GalleryPhoto" ALTER COLUMN "status" SET DEFAULT 'PENDING';
CREATE TABLE IF NOT EXISTS "ConciergeRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "activity" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "whenText" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handledAt" TIMESTAMP(3),
    CONSTRAINT "ConciergeRequest_pkey" PRIMARY KEY ("id")
);
