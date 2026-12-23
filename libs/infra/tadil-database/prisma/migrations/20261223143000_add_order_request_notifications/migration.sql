-- Persist who was offered an order, so staff can see the request and the
-- tailor or courier reaction (accept, refuse, or no reply).
CREATE TABLE "order-request-waves" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "historyId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order-request-waves_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "order-request-recipients" (
    "id" TEXT NOT NULL,
    "waveId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "deviceCount" INTEGER NOT NULL DEFAULT 0,
    "pushSent" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order-request-recipients_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "order-request-waves_historyId_event_key" ON "order-request-waves"("historyId", "event");
CREATE INDEX "order-request-waves_orderId_idx" ON "order-request-waves"("orderId");
CREATE INDEX "order-request-waves_sentAt_idx" ON "order-request-waves"("sentAt");
CREATE UNIQUE INDEX "order-request-recipients_waveId_userId_key" ON "order-request-recipients"("waveId", "userId");
CREATE INDEX "order-request-recipients_userId_idx" ON "order-request-recipients"("userId");

ALTER TABLE "order-request-waves" ADD CONSTRAINT "order-request-waves_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order-request-waves" ADD CONSTRAINT "order-request-waves_historyId_fkey" FOREIGN KEY ("historyId") REFERENCES "order-status-histories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order-request-recipients" ADD CONSTRAINT "order-request-recipients_waveId_fkey" FOREIGN KEY ("waveId") REFERENCES "order-request-waves"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order-request-recipients" ADD CONSTRAINT "order-request-recipients_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
