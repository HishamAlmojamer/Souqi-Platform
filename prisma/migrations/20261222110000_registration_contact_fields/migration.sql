-- Capture contact and establishment location details provided at registration.

ALTER TABLE "platform_accounts"
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "city" TEXT,
  ADD COLUMN "location" TEXT;
