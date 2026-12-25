-- Retrying checkout with the same client key must return the same order.
ALTER TABLE "orders" ADD COLUMN "checkoutKey" TEXT;
CREATE UNIQUE INDEX "orders_checkoutKey_key" ON "orders"("checkoutKey");

-- One open withdrawal per worker. A double tap cannot open a second request.
-- If older duplicates exist, keep the earliest and reject the rest.
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY date ASC, id ASC) AS rn
  FROM "payout-requests"
  WHERE status = 'PENDING'
)
UPDATE "payout-requests" AS extra
SET status = 'REJECTED'
FROM ranked
WHERE extra.id = ranked.id
  AND ranked.rn > 1;

CREATE UNIQUE INDEX "payout-requests_userId_pending_key"
  ON "payout-requests"("userId")
  WHERE status = 'PENDING';
