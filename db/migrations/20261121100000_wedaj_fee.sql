-- Wedaj fee: companions pay 10% of each completed meeting (by Telebirr until online payment is added).
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "wedajFee" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "feePaidAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Booking_companion_fee_idx" ON "Booking"("companionId", "feePaidAt");
