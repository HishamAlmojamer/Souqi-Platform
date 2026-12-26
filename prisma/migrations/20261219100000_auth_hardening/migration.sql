-- Progressive lockout, email verification, TOTP and refresh-token families.

ALTER TABLE "platform_accounts"
  ADD COLUMN "email_verified_at" TIMESTAMPTZ(6),
  ADD COLUMN "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "locked_until" TIMESTAMPTZ(6),
  ADD COLUMN "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "totp_secret" TEXT,
  ADD COLUMN "recovery_code_hashes" JSONB;

ALTER TABLE "refresh_tokens"
  ADD COLUMN "family_id" UUID,
  ADD COLUMN "device_id" TEXT,
  ADD COLUMN "user_agent" TEXT,
  ADD COLUMN "ip_address" TEXT;

CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

CREATE TABLE "email_verification_codes" (
  "id" UUID NOT NULL,
  "account_id" UUID NOT NULL,
  "code_hash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "consumed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "email_verification_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "email_verification_codes_account_id_created_at_idx"
  ON "email_verification_codes"("account_id", "created_at");

ALTER TABLE "email_verification_codes"
  ADD CONSTRAINT "email_verification_codes_account_id_fkey"
  FOREIGN KEY ("account_id") REFERENCES "platform_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
