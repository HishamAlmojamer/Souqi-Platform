-- CreateEnum
CREATE TYPE "account_verification_document_kind" AS ENUM ('COMMERCIAL_REGISTER', 'INDUSTRIAL_LICENSE', 'TAX_CERTIFICATE', 'ISO_CERTIFICATE', 'SAFETY_PERMIT', 'FACILITY_PHOTO', 'IMPORT_EXPORT_LICENSE', 'TRANSPORT_LICENSE', 'INSURANCE_CERTIFICATE', 'PROFESSIONAL_LICENSE', 'PORTFOLIO', 'SERVICE_CONTRACTS', 'OTHER');

-- CreateTable
CREATE TABLE "account_verifications" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "kind" "registration_account_kind" NOT NULL,
    "status" "verification_status" NOT NULL DEFAULT 'UNVERIFIED',
    "data" JSONB,
    "completeness" INTEGER NOT NULL DEFAULT 0,
    "submitted_at" TIMESTAMPTZ(6),
    "reviewed_at" TIMESTAMPTZ(6),
    "reviewer_account_id" UUID,
    "decision_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "account_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_verification_documents" (
    "id" UUID NOT NULL,
    "verification_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "uploaded_by_account_id" UUID NOT NULL,
    "kind" "account_verification_document_kind" NOT NULL,
    "title" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "status" "document_verification_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_verification_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "account_verifications_organization_id_key" ON "account_verifications"("organization_id");

-- CreateIndex
CREATE INDEX "account_verifications_status_kind_idx" ON "account_verifications"("status", "kind");

-- CreateIndex
CREATE INDEX "account_verifications_account_id_idx" ON "account_verifications"("account_id");

-- CreateIndex
CREATE INDEX "account_verification_documents_verification_id_kind_idx" ON "account_verification_documents"("verification_id", "kind");

-- AddForeignKey
ALTER TABLE "account_verifications" ADD CONSTRAINT "account_verifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_verifications" ADD CONSTRAINT "account_verifications_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_verifications" ADD CONSTRAINT "account_verifications_reviewer_account_id_fkey" FOREIGN KEY ("reviewer_account_id") REFERENCES "platform_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_verification_documents" ADD CONSTRAINT "account_verification_documents_verification_id_fkey" FOREIGN KEY ("verification_id") REFERENCES "account_verifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_verification_documents" ADD CONSTRAINT "account_verification_documents_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_verification_documents" ADD CONSTRAINT "account_verification_documents_uploaded_by_account_id_fkey" FOREIGN KEY ("uploaded_by_account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
