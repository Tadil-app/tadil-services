-- Align platform money rules with Tadil_Financial_Formulas.xlsx:
-- courierCommissionRate becomes the total delivery allocation for both trips
-- (was stored as a per-trip %). Tadil base share is an explicit setting.

ALTER TABLE "platform-settings"
  ADD COLUMN "tadilCommissionRate" DOUBLE PRECISION NOT NULL DEFAULT 27;

-- Convert the previous per-trip subsidy into the total allocation.
UPDATE "platform-settings"
SET "courierCommissionRate" = "courierCommissionRate" * 2
WHERE "courierCommissionRate" = 6.5;

-- Adopt the Excel default split when the row still has the scaffold tailor rate.
UPDATE "platform-settings"
SET
  "tailorCommissionRate" = 60,
  "tadilCommissionRate" = 27,
  "courierCommissionRate" = 13,
  "courierBasePayout" = 7.5
WHERE "id" = 1
  AND "tailorCommissionRate" = 10;
