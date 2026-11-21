-- Trust fixes from the 21 Nov audit: full date of birth, companion boundaries, concierge requests.
ALTER TABLE "User" ADD COLUMN "birthDate" DATETIME;
ALTER TABLE "CompanionProfile" ADD COLUMN "daytimeOnly" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompanionProfile" ADD COLUMN "maxHours" INTEGER;
ALTER TABLE "CompanionProfile" ADD COLUMN "slotsSetAt" DATETIME;
CREATE TABLE "ConciergeRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "activity" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "whenText" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handledAt" DATETIME
);
