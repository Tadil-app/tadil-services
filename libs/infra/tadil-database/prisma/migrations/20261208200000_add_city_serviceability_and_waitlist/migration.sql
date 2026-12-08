-- Soft-launch markets: cities start unavailable until an admin enables them.
ALTER TABLE "cities" ADD COLUMN "isServiceable" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "cities_isServiceable_idx" ON "cities"("isServiceable");

-- Initial KSA launch cities: Riyadh, Jeddah, Dammam, Al Khobar.
UPDATE "cities" SET "isServiceable" = true WHERE "id" IN (3, 18, 13, 31);

CREATE TABLE "service-waitlist-entries" (
    "id" TEXT NOT NULL,
    "cityId" INTEGER NOT NULL,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service-waitlist-entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "service-waitlist-entries_cityId_phone_key" ON "service-waitlist-entries"("cityId", "phone");

CREATE INDEX "service-waitlist-entries_cityId_idx" ON "service-waitlist-entries"("cityId");

ALTER TABLE "service-waitlist-entries" ADD CONSTRAINT "service-waitlist-entries_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "cities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
