-- Drop order-level voice (replaced by per-alteration notes).
ALTER TABLE "orders" DROP COLUMN IF EXISTS "voiceMessageFileId";

-- AlterTable
ALTER TABLE "order-item-alterations" ADD COLUMN "customerNote" TEXT;
ALTER TABLE "order-item-alterations" ADD COLUMN "customerVoiceMessageFileId" TEXT;
