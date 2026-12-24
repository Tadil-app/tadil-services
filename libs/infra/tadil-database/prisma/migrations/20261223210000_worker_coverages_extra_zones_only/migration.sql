-- A worker's address is now always covered and read live, so this table only
-- holds extra zones. Drop the copies of the address: kept, they would pin the
-- old area when the address moves. Nobody's current coverage shrinks, since the
-- address itself still covers the same area.
DELETE FROM "worker-coverages" c
USING (
    SELECT DISTINCT ON (a."userId") a.*
    FROM "addresses" a
    ORDER BY a."userId", a."id"
) addr
WHERE addr."userId" = c."userId"
  AND (
    -- Copied by 20261223120000_add_worker_coverages.
    c."id" = 'cov-' || addr."id"
    -- Copied from the address by the admin form or the API.
    OR (
      CASE
        WHEN addr."cityId" IS NOT NULL THEN c."cityId" = addr."cityId"
        ELSE c."cityId" IS NULL AND c."cityNameEn" = addr."cityNameEn"
      END
      AND c."districtId" IS NOT DISTINCT FROM addr."districtId"
      AND (
        addr."districtId" IS NOT NULL
        OR c."districtNameEn" IS NOT DISTINCT FROM addr."districtNameEn"
      )
    )
  );
