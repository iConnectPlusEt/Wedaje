-- A different price per activity (JSON); 0 = pay what you want.
ALTER TABLE "CompanionProfile" ADD COLUMN IF NOT EXISTS "activityPrices" TEXT NOT NULL DEFAULT '';
