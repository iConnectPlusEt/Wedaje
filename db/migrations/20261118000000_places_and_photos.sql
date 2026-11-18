-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "pendingPhoto" TEXT,
ADD COLUMN     "photo" TEXT,
ADD COLUMN     "photoStatus" TEXT NOT NULL DEFAULT 'NONE';

-- AlterTable
ALTER TABLE "public"."CompanionProfile" ADD COLUMN     "publicPlaces" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "public"."Venue" ADD COLUMN     "checked" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION,
ADD COLUMN     "partner" BOOLEAN NOT NULL DEFAULT true;


-- AlterTable
ALTER TABLE "public"."Booking" ADD COLUMN     "shareToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Booking_shareToken_key" ON "public"."Booking"("shareToken");
