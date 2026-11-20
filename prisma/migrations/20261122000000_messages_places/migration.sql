-- Message before booking; people agree the meeting place themselves; extra photos show straight away.
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastMessageAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "customerReadAt" DATETIME,
    "companionReadAt" DATETIME,
    CONSTRAINT "Conversation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Conversation_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Conversation_customerId_companionId_key" ON "Conversation"("customerId", "companionId");
CREATE INDEX "Conversation_companionId_lastMessageAt_idx" ON "Conversation"("companionId", "lastMessageAt");

CREATE TABLE "DirectMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DirectMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DirectMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DirectMessage_conversationId_createdAt_idx" ON "DirectMessage"("conversationId", "createdAt");

ALTER TABLE "GalleryPhoto" ADD COLUMN "reportedAt" DATETIME;
UPDATE "GalleryPhoto" SET "status" = 'APPROVED' WHERE "status" = 'PENDING';
-- No more admin checks of places: every listed place counts as checked, and companions meet at any public place.
UPDATE "Venue" SET "checked" = true WHERE "checked" = false;
UPDATE "CompanionProfile" SET "publicPlaces" = true;
