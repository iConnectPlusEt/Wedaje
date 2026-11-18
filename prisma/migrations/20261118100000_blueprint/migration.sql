-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "cancelReason" TEXT;
ALTER TABLE "Booking" ADD COLUMN "expiresAt" DATETIME;
ALTER TABLE "Booking" ADD COLUMN "proposedStartAt" DATETIME;
ALTER TABLE "Booking" ADD COLUMN "respondedAt" DATETIME;

-- AlterTable
ALTER TABLE "Review" ADD COLUMN "feltSafe" BOOLEAN;
ALTER TABLE "Review" ADD COLUMN "onTime" BOOLEAN;
ALTER TABLE "Review" ADD COLUMN "paidAsAgreed" BOOLEAN;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "lastActiveAt" DATETIME;

-- CreateTable
CREATE TABLE "Availability" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    CONSTRAINT "Availability_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "CompanionProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Favorite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CompanionProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "categories" TEXT NOT NULL,
    "languages" TEXT NOT NULL,
    "areas" TEXT NOT NULL,
    "hourlyRate" INTEGER NOT NULL,
    "womenOnly" BOOLEAN NOT NULL DEFAULT false,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "avatarHue" INTEGER NOT NULL DEFAULT 200,
    "publicPlaces" BOOLEAN NOT NULL DEFAULT true,
    "personality" TEXT NOT NULL DEFAULT '',
    "interests" TEXT NOT NULL DEFAULT '',
    "pauseRepeat" BOOLEAN NOT NULL DEFAULT false,
    "availabilityConfirmedAt" DATETIME,
    CONSTRAINT "CompanionProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_CompanionProfile" ("areas", "available", "avatarHue", "bio", "categories", "hourlyRate", "id", "languages", "publicPlaces", "userId", "womenOnly") SELECT "areas", "available", "avatarHue", "bio", "categories", "hourlyRate", "id", "languages", "publicPlaces", "userId", "womenOnly" FROM "CompanionProfile";
DROP TABLE "CompanionProfile";
ALTER TABLE "new_CompanionProfile" RENAME TO "CompanionProfile";
CREATE UNIQUE INDEX "CompanionProfile_userId_key" ON "CompanionProfile"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Availability_profileId_idx" ON "Availability"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "Favorite_userId_companionId_key" ON "Favorite"("userId", "companionId");

