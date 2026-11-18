-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "lastActiveAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."CompanionProfile" ADD COLUMN     "availabilityConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "interests" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "pauseRepeat" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "personality" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "public"."Booking" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "proposedStartAt" TIMESTAMP(3),
ADD COLUMN     "respondedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."Review" ADD COLUMN     "feltSafe" BOOLEAN,
ADD COLUMN     "onTime" BOOLEAN,
ADD COLUMN     "paidAsAgreed" BOOLEAN;

-- CreateTable
CREATE TABLE "public"."Availability" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,

    CONSTRAINT "Availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Favorite" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Favorite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Availability_profileId_idx" ON "public"."Availability"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "Favorite_userId_companionId_key" ON "public"."Favorite"("userId", "companionId");

-- AddForeignKey
ALTER TABLE "public"."Availability" ADD CONSTRAINT "Availability_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "public"."CompanionProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

