-- The 4-digit code a person holds on paper in their ID-check selfie, so the safety team can tell it was taken now.
ALTER TABLE "Verification" ADD COLUMN IF NOT EXISTS "liveCode" TEXT;
