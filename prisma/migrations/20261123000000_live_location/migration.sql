ALTER TABLE "Booking" ADD COLUMN "companionShareToken" TEXT;
CREATE UNIQUE INDEX "Booking_companionShareToken_key" ON "Booking"("companionShareToken");
CREATE TABLE "MeetingLocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lat" REAL NOT NULL,
    "lng" REAL NOT NULL,
    "accuracy" REAL,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "MeetingLocation_bookingId_userId_key" ON "MeetingLocation"("bookingId", "userId");
