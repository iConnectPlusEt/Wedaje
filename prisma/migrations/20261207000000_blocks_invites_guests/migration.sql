ALTER TABLE "User" ADD COLUMN "inviteCode" TEXT;
ALTER TABLE "User" ADD COLUMN "invitedById" TEXT;
CREATE UNIQUE INDEX "User_inviteCode_key" ON "User"("inviteCode");
ALTER TABLE "Booking" ADD COLUMN "guestName" TEXT;
ALTER TABLE "Booking" ADD COLUMN "guestPhone" TEXT;
ALTER TABLE "Booking" ADD COLUMN "guestToken" TEXT;
CREATE UNIQUE INDEX "Booking_guestToken_key" ON "Booking"("guestToken");
ALTER TABLE "SafetyAlert" ADD COLUMN "byGuest" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "Block" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "Block_blockerId_blockedId_key" ON "Block"("blockerId", "blockedId");
CREATE INDEX "Block_blockedId_idx" ON "Block"("blockedId");
