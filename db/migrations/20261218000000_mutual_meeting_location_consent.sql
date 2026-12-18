ALTER TABLE "MeetingLocation" ADD COLUMN "sharingWithParticipant" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SafetyAlert" ADD COLUMN "notificationAttemptAt" TIMESTAMP(3);
