CREATE TABLE "ProductEvent" (
    "id" TEXT NOT NULL,
    "sessionKey" TEXT NOT NULL,
    "userKey" TEXT,
    "event" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "target" TEXT,
    "device" TEXT NOT NULL,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProductEvent_createdAt_idx" ON "ProductEvent"("createdAt");
CREATE INDEX "ProductEvent_event_createdAt_idx" ON "ProductEvent"("event", "createdAt");
CREATE INDEX "ProductEvent_route_createdAt_idx" ON "ProductEvent"("route", "createdAt");
CREATE INDEX "ProductEvent_target_createdAt_idx" ON "ProductEvent"("target", "createdAt");
CREATE INDEX "ProductEvent_sessionKey_createdAt_idx" ON "ProductEvent"("sessionKey", "createdAt");
