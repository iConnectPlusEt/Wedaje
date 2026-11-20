-- Wedaj fee: companions pay 10% of each completed meeting (by Telebirr until online payment is added).
ALTER TABLE "Booking" ADD COLUMN "wedajFee" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN "feePaidAt" DATETIME;
