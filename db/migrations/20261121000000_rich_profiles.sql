-- Richer companion profiles: tagline, age, work or study, favourite spots, perfect meet-up, good-to-know tags,
-- and up to 5 extra photos checked by the safety team.
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "headline" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "birthYear" INTEGER;
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "occupation" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "favoriteSpots" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "idealMeetup" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "goodToKnow" TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS "GalleryPhoto" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GalleryPhoto_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "GalleryPhoto_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "GalleryPhoto_userId_idx" ON "GalleryPhoto"("userId");
