-- Coverage is separate from the physical address so a tailor or courier
-- can serve several districts, including in other cities.
CREATE TABLE "worker-coverages" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cityId" INTEGER,
    "cityNameAr" TEXT NOT NULL,
    "cityNameEn" TEXT NOT NULL,
    "cityNameBn" TEXT NOT NULL,
    "cityNameHi" TEXT NOT NULL,
    "cityNameUr" TEXT NOT NULL,
    "districtId" TEXT,
    "districtNameAr" TEXT,
    "districtNameEn" TEXT,
    "districtNameBn" TEXT,
    "districtNameHi" TEXT,
    "districtNameUr" TEXT,

    CONSTRAINT "worker-coverages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "worker-coverages_userId_idx" ON "worker-coverages"("userId");
CREATE INDEX "worker-coverages_cityId_idx" ON "worker-coverages"("cityId");

ALTER TABLE "worker-coverages" ADD CONSTRAINT "worker-coverages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing workers keep their current area: first address becomes coverage.
INSERT INTO "worker-coverages" (
    "id",
    "userId",
    "cityId",
    "cityNameAr",
    "cityNameEn",
    "cityNameBn",
    "cityNameHi",
    "cityNameUr",
    "districtId",
    "districtNameAr",
    "districtNameEn",
    "districtNameBn",
    "districtNameHi",
    "districtNameUr"
)
SELECT
    'cov-' || a."id",
    a."userId",
    a."cityId",
    a."cityNameAr",
    a."cityNameEn",
    a."cityNameBn",
    a."cityNameHi",
    a."cityNameUr",
    a."districtId",
    a."districtNameAr",
    a."districtNameEn",
    a."districtNameBn",
    a."districtNameHi",
    a."districtNameUr"
FROM "addresses" a
INNER JOIN "users" u ON u."id" = a."userId"
WHERE u."role" IN ('tailor', 'courier')
  AND a."id" = (
    SELECT a2."id" FROM "addresses" a2
    WHERE a2."userId" = a."userId"
    ORDER BY a2."id"
    LIMIT 1
  );
