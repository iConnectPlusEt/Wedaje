-- Live location during meetings (opt-in, latest point only, deleted 12 h after the meeting) and a separate share link for the companion.
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "companionShareToken" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Booking_companionShareToken_key" ON "Booking"("companionShareToken");
CREATE TABLE IF NOT EXISTS "MeetingLocation" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "accuracy" DOUBLE PRECISION,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MeetingLocation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MeetingLocation_bookingId_userId_key" ON "MeetingLocation"("bookingId", "userId");
