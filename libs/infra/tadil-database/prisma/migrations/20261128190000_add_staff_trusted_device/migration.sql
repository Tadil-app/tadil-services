-- CreateTable
CREATE TABLE "StaffTrustedDevice" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "StaffTrustedDevice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StaffTrustedDevice_tokenHash_key" ON "StaffTrustedDevice"("tokenHash");

-- CreateIndex
CREATE INDEX "StaffTrustedDevice_accountId_idx" ON "StaffTrustedDevice"("accountId");

-- AddForeignKey
ALTER TABLE "StaffTrustedDevice" ADD CONSTRAINT "StaffTrustedDevice_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "StaffAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
