-- Richer companion profiles: tagline, age, work or study, favourite spots, perfect meet-up, good-to-know tags,
-- and up to 5 extra photos checked by the safety team.
ALTER TABLE "CompanionProfile" ADD COLUMN "headline" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CompanionProfile" ADD COLUMN "birthYear" INTEGER;
ALTER TABLE "CompanionProfile" ADD COLUMN "occupation" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CompanionProfile" ADD COLUMN "favoriteSpots" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CompanionProfile" ADD COLUMN "idealMeetup" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CompanionProfile" ADD COLUMN "goodToKnow" TEXT NOT NULL DEFAULT '';

CREATE TABLE "GalleryPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GalleryPhoto_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "GalleryPhoto_userId_idx" ON "GalleryPhoto"("userId");
