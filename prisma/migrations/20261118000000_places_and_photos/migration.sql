-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "shareToken" TEXT;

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
    CONSTRAINT "CompanionProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_CompanionProfile" ("areas", "available", "avatarHue", "bio", "categories", "hourlyRate", "id", "languages", "userId", "womenOnly") SELECT "areas", "available", "avatarHue", "bio", "categories", "hourlyRate", "id", "languages", "userId", "womenOnly" FROM "CompanionProfile";
DROP TABLE "CompanionProfile";
ALTER TABLE "new_CompanionProfile" RENAME TO "CompanionProfile";
CREATE UNIQUE INDEX "CompanionProfile_userId_key" ON "CompanionProfile"("userId");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role" TEXT NOT NULL DEFAULT 'CUSTOMER',
    "name" TEXT NOT NULL,
    "gender" TEXT NOT NULL DEFAULT 'UNSPECIFIED',
    "phone" TEXT,
    "email" TEXT,
    "passwordHash" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "banned" BOOLEAN NOT NULL DEFAULT false,
    "strikes" INTEGER NOT NULL DEFAULT 0,
    "trustedContact" TEXT,
    "photo" TEXT,
    "pendingPhoto" TEXT,
    "photoStatus" TEXT NOT NULL DEFAULT 'NONE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_User" ("banned", "createdAt", "email", "gender", "id", "language", "name", "passwordHash", "phone", "role", "strikes", "trustedContact", "verificationStatus") SELECT "banned", "createdAt", "email", "gender", "id", "language", "name", "passwordHash", "phone", "role", "strikes", "trustedContact", "verificationStatus" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE TABLE "new_Venue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "checkinCode" TEXT NOT NULL,
    "safeVenue" BOOLEAN NOT NULL DEFAULT true,
    "staffBriefed" BOOLEAN NOT NULL DEFAULT true,
    "partner" BOOLEAN NOT NULL DEFAULT true,
    "lat" REAL,
    "lng" REAL,
    "checked" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Venue" ("address", "area", "checkinCode", "id", "kind", "name", "safeVenue", "staffBriefed") SELECT "address", "area", "checkinCode", "id", "kind", "name", "safeVenue", "staffBriefed" FROM "Venue";
DROP TABLE "Venue";
ALTER TABLE "new_Venue" RENAME TO "Venue";
CREATE UNIQUE INDEX "Venue_checkinCode_key" ON "Venue"("checkinCode");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Booking_shareToken_key" ON "Booking"("shareToken");

