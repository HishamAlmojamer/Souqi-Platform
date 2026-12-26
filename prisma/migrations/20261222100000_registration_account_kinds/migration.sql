-- Support the five registration account types via distinct business roles
-- and record the selected kind so its permission set is authoritative.

CREATE TYPE "registration_account_kind" AS ENUM (
  'FACTORY',
  'TRADING_COMPANY',
  'SUPPLY_CHAIN',
  'LOGISTICS',
  'CONSULTING_OFFICE'
);

ALTER TYPE "business_role" ADD VALUE IF NOT EXISTS 'SUPPLY_CHAIN' AFTER 'LOGISTICS_PROVIDER';
ALTER TYPE "business_role" ADD VALUE IF NOT EXISTS 'CONSULTING_OFFICE' AFTER 'SUPPLY_CHAIN';

ALTER TABLE "platform_accounts"
  ADD COLUMN "registration_kind" "registration_account_kind";
