-- Native app (Android/iOS) notification tokens, sent through Firebase Cloud Messaging.
CREATE TABLE IF NOT EXISTS "NativePushToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NativePushToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "NativePushToken_token_key" ON "NativePushToken"("token");
CREATE INDEX IF NOT EXISTS "NativePushToken_userId_idx" ON "NativePushToken"("userId");
