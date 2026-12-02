-- Alerts and notifications: Telegram link per person, phone (Web Push) subscriptions, admin settings,
-- the 1-hour reminder flag and "safety team was told" on alerts.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "telegramChatId" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "telegramLinkCode" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_telegramLinkCode_key" ON "User"("telegramLinkCode");
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMP(3);
ALTER TABLE "SafetyAlert" ADD COLUMN IF NOT EXISTS "notifiedAt" TIMESTAMP(3);
-- Alerts raised before this change were already handled on the admin page: don't send them now.
UPDATE "SafetyAlert" SET "notifiedAt" = "createdAt" WHERE "notifiedAt" IS NULL AND "createdAt" < now() - interval '1 hour';
CREATE TABLE IF NOT EXISTS "AppSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);
CREATE TABLE IF NOT EXISTS "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX IF NOT EXISTS "PushSubscription_userId_idx" ON "PushSubscription"("userId");
