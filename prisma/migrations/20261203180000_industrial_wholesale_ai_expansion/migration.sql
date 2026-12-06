-- CreateEnum
CREATE TYPE "account_status" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "business_role" AS ENUM ('SUPER_ADMIN', 'ADMINISTRATOR', 'CUSTOMER', 'TRADER', 'WHOLESALER', 'FACTORY_OWNER', 'FACTORY_MANAGER', 'SUPPLIER', 'MANUFACTURER', 'IMPORTER', 'EXPORTER', 'LOGISTICS_PROVIDER', 'QUALITY_INSPECTOR', 'SUPPORT_AGENT');

-- CreateEnum
CREATE TYPE "factory_document_kind" AS ENUM ('COMMERCIAL_REGISTER', 'INDUSTRIAL_LICENSE', 'TAX_CERTIFICATE', 'ISO_CERTIFICATE', 'SAFETY_PERMIT', 'FACILITY_PHOTO', 'OTHER');

-- CreateEnum
CREATE TYPE "document_verification_status" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "wholesale_business_type" AS ENUM ('TRADER', 'WHOLESALER', 'IMPORTER', 'EXPORTER', 'RETAILER');

-- CreateEnum
CREATE TYPE "wholesale_account_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "wholesale_tier" AS ENUM ('STANDARD', 'SILVER', 'GOLD', 'PLATINUM');

-- CreateEnum
CREATE TYPE "manufacturing_project_type" AS ENUM ('CUSTOM_MANUFACTURING', 'PRIVATE_LABEL', 'OEM', 'ODM');

-- CreateEnum
CREATE TYPE "manufacturing_project_status" AS ENUM ('DRAFT', 'SCOPING', 'SAMPLING', 'IN_PRODUCTION', 'QUALITY_CHECK', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "business_order_type" AS ENUM ('B2C_RETAIL', 'B2B_WHOLESALE', 'MANUFACTURING', 'PRIVATE_LABEL');

-- CreateEnum
CREATE TYPE "business_order_status" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'IN_FULFILLMENT', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "payment_provider" AS ENUM ('DEMO', 'STRIPE_SANDBOX', 'BANK_TRANSFER');

-- CreateEnum
CREATE TYPE "payment_transaction_status" AS ENUM ('PENDING', 'REQUIRES_ACTION', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "quality_inspection_status" AS ENUM ('REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'PASSED', 'FAILED', 'CONDITIONAL_PASS');

-- CreateEnum
CREATE TYPE "financial_service_request_status" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'APPROVED', 'DECLINED');

-- CreateEnum
CREATE TYPE "reward_transaction_type" AS ENUM ('EARNED', 'REDEEMED', 'EXPIRED', 'ADJUSTED');

-- CreateEnum
CREATE TYPE "loyalty_tier" AS ENUM ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM');

-- CreateEnum
CREATE TYPE "review_target_type" AS ENUM ('FACTORY', 'PRODUCT', 'ORGANIZATION', 'LOGISTICS_PROVIDER');

-- CreateEnum
CREATE TYPE "support_ticket_status" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- AlterTable
ALTER TABLE "memberships" ADD COLUMN     "business_role" "business_role";

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "business_role" "business_role";

-- AlterTable
ALTER TABLE "platform_accounts" ADD COLUMN     "platform_role" "business_role",
ADD COLUMN     "preferred_locale" TEXT NOT NULL DEFAULT 'ar',
ADD COLUMN     "primary_role" "business_role" NOT NULL DEFAULT 'CUSTOMER',
ADD COLUMN     "status" "account_status" NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE "product_media" ADD COLUMN     "caption" TEXT,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'IMAGE';

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "customization_notes" TEXT,
ADD COLUMN     "factory_id" UUID,
ADD COLUMN     "private_label_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "retail_enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "stock_quantity" INTEGER,
ADD COLUMN     "wholesale_enabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "shipments" ADD COLUMN     "business_order_id" UUID,
ADD COLUMN     "estimated_delivery_at" TIMESTAMPTZ(6),
ADD COLUMN     "incoterm" TEXT,
ADD COLUMN     "logistics_provider_id" UUID,
ALTER COLUMN "purchase_order_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "supplier_profiles" ADD COLUMN     "annual_capacity" TEXT,
ADD COLUMN     "certifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "floor_area_sqm" INTEGER,
ADD COLUMN     "license_number" TEXT,
ADD COLUMN     "production_lines" INTEGER,
ADD COLUMN     "rd_staff_count" INTEGER;

-- CreateTable
CREATE TABLE "factories" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_en" TEXT,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "country_code" CHAR(2) NOT NULL,
    "city" TEXT,
    "address" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "license_number" TEXT,
    "floor_area_sqm" INTEGER,
    "production_lines" INTEGER,
    "rd_staff_count" INTEGER,
    "worker_count" INTEGER,
    "annual_capacity" TEXT,
    "oem_available" BOOLEAN NOT NULL DEFAULT true,
    "odm_available" BOOLEAN NOT NULL DEFAULT false,
    "private_label_supported" BOOLEAN NOT NULL DEFAULT false,
    "min_order_quantity" INTEGER,
    "lead_time_days" INTEGER,
    "verification_status" "verification_status" NOT NULL DEFAULT 'DRAFT',
    "rating_avg" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "review_count" INTEGER NOT NULL DEFAULT 0,
    "capabilities" JSONB,
    "industries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "factories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "factory_documents" (
    "id" UUID NOT NULL,
    "factory_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "uploaded_by_account_id" UUID NOT NULL,
    "kind" "factory_document_kind" NOT NULL,
    "title" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "status" "document_verification_status" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "factory_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "factory_verifications" (
    "id" UUID NOT NULL,
    "factory_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "status" "verification_status" NOT NULL DEFAULT 'SUBMITTED',
    "checklist" JSONB,
    "score" INTEGER,
    "reviewer_account_id" UUID,
    "inspector_account_id" UUID,
    "decision_notes" TEXT,
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "factory_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "factory_id" UUID,
    "product_id" UUID,
    "name" TEXT NOT NULL,
    "standard_code" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
    "certificate_number" TEXT,
    "object_key" TEXT,
    "status" "document_verification_status" NOT NULL DEFAULT 'PENDING',
    "issued_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "verified_by_account_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wholesale_accounts" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "business_type" "wholesale_business_type" NOT NULL,
    "tax_id" TEXT,
    "commercial_reg_number" TEXT,
    "credit_limit_cents" BIGINT,
    "currency" CHAR(3) NOT NULL DEFAULT 'SAR',
    "payment_terms" TEXT NOT NULL DEFAULT 'PREPAID',
    "tier" "wholesale_tier" NOT NULL DEFAULT 'STANDARD',
    "status" "wholesale_account_status" NOT NULL DEFAULT 'PENDING',
    "approved_by_account_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "wholesale_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wholesale_price_tiers" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "min_quantity" INTEGER NOT NULL,
    "max_quantity" INTEGER,
    "unit_price_cents" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wholesale_price_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manufacturing_projects" (
    "id" UUID NOT NULL,
    "buyer_org_id" UUID NOT NULL,
    "factory_id" UUID,
    "supplier_org_id" UUID,
    "rfq_id" UUID,
    "purchase_order_id" UUID,
    "project_type" "manufacturing_project_type" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "product_category" TEXT,
    "target_quantity" INTEGER NOT NULL,
    "unit" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'SAR',
    "target_budget_cents" BIGINT,
    "branding_specs" JSONB,
    "packaging_specs" JSONB,
    "formulation_specs" JSONB,
    "status" "manufacturing_project_status" NOT NULL DEFAULT 'DRAFT',
    "created_by_account_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "manufacturing_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_orders" (
    "id" UUID NOT NULL,
    "order_number" TEXT NOT NULL,
    "order_type" "business_order_type" NOT NULL,
    "status" "business_order_status" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "buyer_account_id" UUID NOT NULL,
    "buyer_org_id" UUID,
    "seller_org_id" UUID NOT NULL,
    "factory_id" UUID,
    "purchase_order_id" UUID,
    "subtotal_cents" BIGINT NOT NULL,
    "shipping_cents" BIGINT NOT NULL DEFAULT 0,
    "tax_cents" BIGINT NOT NULL DEFAULT 0,
    "discount_cents" BIGINT NOT NULL DEFAULT 0,
    "total_cents" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'SAR',
    "shipping_address" JSONB,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "business_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_order_items" (
    "id" UUID NOT NULL,
    "business_order_id" UUID NOT NULL,
    "product_id" UUID,
    "title" TEXT NOT NULL,
    "sku" TEXT,
    "quantity" INTEGER NOT NULL,
    "unit_price_cents" BIGINT NOT NULL,
    "total_price_cents" BIGINT NOT NULL,
    "specifications" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "business_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_transactions" (
    "id" UUID NOT NULL,
    "business_order_id" UUID,
    "purchase_order_id" UUID,
    "escrow_hold_id" UUID,
    "payer_org_id" UUID,
    "payer_account_id" UUID NOT NULL,
    "provider" "payment_provider" NOT NULL,
    "provider_ref" TEXT,
    "checkout_session_id" TEXT,
    "amount_cents" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'SAR',
    "status" "payment_transaction_status" NOT NULL DEFAULT 'PENDING',
    "idempotency_key" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "logistics_providers" (
    "id" UUID NOT NULL,
    "organization_id" UUID,
    "name" TEXT NOT NULL,
    "name_en" TEXT,
    "modes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "regions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "customs_clearance" BOOLEAN NOT NULL DEFAULT false,
    "tracking_webhook_supported" BOOLEAN NOT NULL DEFAULT false,
    "status" "organization_status" NOT NULL DEFAULT 'ACTIVE',
    "contact_email" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "logistics_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quality_inspections" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "factory_id" UUID,
    "purchase_order_id" UUID,
    "manufacturing_project_id" UUID,
    "business_order_id" UUID,
    "inspector_account_id" UUID,
    "kind" "inspection_kind" NOT NULL,
    "status" "quality_inspection_status" NOT NULL DEFAULT 'REQUESTED',
    "checklist_results" JSONB,
    "defect_rate" DECIMAL(5,2),
    "score" INTEGER,
    "report_object_key" TEXT,
    "notes" TEXT,
    "scheduled_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "quality_inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_services" (
    "id" UUID NOT NULL,
    "provider_name" TEXT NOT NULL,
    "provider_name_en" TEXT,
    "service_type" TEXT NOT NULL,
    "title_ar" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "description_ar" TEXT NOT NULL,
    "description_en" TEXT NOT NULL,
    "min_amount_cents" BIGINT,
    "max_amount_cents" BIGINT,
    "currency" CHAR(3) NOT NULL DEFAULT 'SAR',
    "terms_summary" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "is_sandbox" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_service_requests" (
    "id" UUID NOT NULL,
    "service_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "requester_account_id" UUID NOT NULL,
    "requested_amount_cents" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'SAR',
    "purpose" TEXT NOT NULL,
    "status" "financial_service_request_status" NOT NULL DEFAULT 'SUBMITTED',
    "reviewer_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "financial_service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entrepreneur_resources" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title_ar" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "summary_ar" TEXT NOT NULL,
    "summary_en" TEXT NOT NULL,
    "body_json" JSONB NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entrepreneur_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entrepreneur_plans" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "industry_code" TEXT,
    "target_launch_date" TIMESTAMPTZ(6),
    "estimated_budget_cents" BIGINT,
    "checklist" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "entrepreneur_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_observatory_entries" (
    "id" UUID NOT NULL,
    "industry_code" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "period_label" TEXT NOT NULL,
    "avg_lead_time_days" INTEGER,
    "avg_moq" INTEGER,
    "price_index" DECIMAL(8,2),
    "demand_change_pct" DECIMAL(6,2),
    "summary_ar" TEXT NOT NULL,
    "summary_en" TEXT NOT NULL,
    "source_note" TEXT,
    "published_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "market_observatory_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_accounts" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "organization_id" UUID,
    "points_balance" INTEGER NOT NULL DEFAULT 0,
    "lifetime_points" INTEGER NOT NULL DEFAULT 0,
    "tier" "loyalty_tier" NOT NULL DEFAULT 'BRONZE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "loyalty_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_transactions" (
    "id" UUID NOT NULL,
    "loyalty_account_id" UUID NOT NULL,
    "type" "reward_transaction_type" NOT NULL,
    "points" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "reference_type" TEXT,
    "reference_id" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reward_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL,
    "target_type" "review_target_type" NOT NULL,
    "target_id" UUID NOT NULL,
    "reviewer_account_id" UUID NOT NULL,
    "reviewer_org_id" UUID,
    "business_order_id" UUID,
    "purchase_order_id" UUID,
    "rating" INTEGER NOT NULL,
    "title" TEXT,
    "comment" TEXT,
    "verified_purchase" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" UUID NOT NULL,
    "organization_id" UUID,
    "opened_by_account_id" UUID NOT NULL,
    "assigned_to_id" UUID,
    "category" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "status" "support_ticket_status" NOT NULL DEFAULT 'OPEN',
    "subject" TEXT NOT NULL,
    "resource_type" TEXT,
    "resource_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_messages" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "sender_account_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "internal_note" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_conversations" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "organization_id" UUID,
    "locale" TEXT NOT NULL DEFAULT 'ar',
    "title" TEXT,
    "context_type" TEXT,
    "context_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "citations_json" JSONB,
    "model" TEXT,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "output_tokens" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage_logs" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "organization_id" UUID,
    "conversation_id" UUID,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "output_tokens" INTEGER NOT NULL DEFAULT 0,
    "total_tokens" INTEGER NOT NULL DEFAULT 0,
    "latency_ms" INTEGER,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "error_code" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "factories_slug_key" ON "factories"("slug");

-- CreateIndex
CREATE INDEX "factories_organization_id_verification_status_idx" ON "factories"("organization_id", "verification_status");

-- CreateIndex
CREATE INDEX "factories_country_code_verification_status_idx" ON "factories"("country_code", "verification_status");

-- CreateIndex
CREATE INDEX "factory_documents_factory_id_status_idx" ON "factory_documents"("factory_id", "status");

-- CreateIndex
CREATE INDEX "factory_verifications_factory_id_status_idx" ON "factory_verifications"("factory_id", "status");

-- CreateIndex
CREATE INDEX "factory_verifications_status_submitted_at_idx" ON "factory_verifications"("status", "submitted_at");

-- CreateIndex
CREATE INDEX "certificates_organization_id_status_idx" ON "certificates"("organization_id", "status");

-- CreateIndex
CREATE INDEX "certificates_standard_code_idx" ON "certificates"("standard_code");

-- CreateIndex
CREATE UNIQUE INDEX "wholesale_accounts_organization_id_key" ON "wholesale_accounts"("organization_id");

-- CreateIndex
CREATE INDEX "wholesale_accounts_status_tier_idx" ON "wholesale_accounts"("status", "tier");

-- CreateIndex
CREATE INDEX "wholesale_price_tiers_product_id_min_quantity_idx" ON "wholesale_price_tiers"("product_id", "min_quantity");

-- CreateIndex
CREATE INDEX "manufacturing_projects_buyer_org_id_status_idx" ON "manufacturing_projects"("buyer_org_id", "status");

-- CreateIndex
CREATE INDEX "manufacturing_projects_factory_id_status_idx" ON "manufacturing_projects"("factory_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "business_orders_order_number_key" ON "business_orders"("order_number");

-- CreateIndex
CREATE UNIQUE INDEX "business_orders_purchase_order_id_key" ON "business_orders"("purchase_order_id");

-- CreateIndex
CREATE INDEX "business_orders_buyer_account_id_status_idx" ON "business_orders"("buyer_account_id", "status");

-- CreateIndex
CREATE INDEX "business_orders_seller_org_id_status_idx" ON "business_orders"("seller_org_id", "status");

-- CreateIndex
CREATE INDEX "business_orders_order_type_status_idx" ON "business_orders"("order_type", "status");

-- CreateIndex
CREATE INDEX "business_order_items_business_order_id_idx" ON "business_order_items"("business_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_idempotency_key_key" ON "payment_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "payment_transactions_business_order_id_status_idx" ON "payment_transactions"("business_order_id", "status");

-- CreateIndex
CREATE INDEX "payment_transactions_purchase_order_id_status_idx" ON "payment_transactions"("purchase_order_id", "status");

-- CreateIndex
CREATE INDEX "payment_transactions_provider_provider_ref_idx" ON "payment_transactions"("provider", "provider_ref");

-- CreateIndex
CREATE UNIQUE INDEX "logistics_providers_organization_id_key" ON "logistics_providers"("organization_id");

-- CreateIndex
CREATE INDEX "logistics_providers_status_idx" ON "logistics_providers"("status");

-- CreateIndex
CREATE INDEX "quality_inspections_organization_id_status_idx" ON "quality_inspections"("organization_id", "status");

-- CreateIndex
CREATE INDEX "quality_inspections_inspector_account_id_status_idx" ON "quality_inspections"("inspector_account_id", "status");

-- CreateIndex
CREATE INDEX "financial_services_service_type_active_idx" ON "financial_services"("service_type", "active");

-- CreateIndex
CREATE INDEX "financial_service_requests_organization_id_status_idx" ON "financial_service_requests"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "entrepreneur_resources_slug_key" ON "entrepreneur_resources"("slug");

-- CreateIndex
CREATE INDEX "entrepreneur_resources_category_published_idx" ON "entrepreneur_resources"("category", "published");

-- CreateIndex
CREATE INDEX "entrepreneur_plans_account_id_idx" ON "entrepreneur_plans"("account_id");

-- CreateIndex
CREATE INDEX "market_observatory_entries_industry_code_published_at_idx" ON "market_observatory_entries"("industry_code", "published_at");

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_accounts_account_id_key" ON "loyalty_accounts"("account_id");

-- CreateIndex
CREATE UNIQUE INDEX "reward_transactions_idempotency_key_key" ON "reward_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "reward_transactions_loyalty_account_id_created_at_idx" ON "reward_transactions"("loyalty_account_id", "created_at");

-- CreateIndex
CREATE INDEX "reviews_target_type_target_id_published_idx" ON "reviews"("target_type", "target_id", "published");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_reviewer_account_id_target_type_target_id_key" ON "reviews"("reviewer_account_id", "target_type", "target_id");

-- CreateIndex
CREATE INDEX "support_tickets_status_priority_idx" ON "support_tickets"("status", "priority");

-- CreateIndex
CREATE INDEX "support_tickets_opened_by_account_id_idx" ON "support_tickets"("opened_by_account_id");

-- CreateIndex
CREATE INDEX "support_messages_ticket_id_created_at_idx" ON "support_messages"("ticket_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_conversations_account_id_updated_at_idx" ON "ai_conversations"("account_id", "updated_at");

-- CreateIndex
CREATE INDEX "ai_messages_conversation_id_created_at_idx" ON "ai_messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_usage_logs_account_id_created_at_idx" ON "ai_usage_logs"("account_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_usage_logs_organization_id_created_at_idx" ON "ai_usage_logs"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "platform_accounts_status_primary_role_idx" ON "platform_accounts"("status", "primary_role");

-- CreateIndex
CREATE INDEX "products_factory_id_idx" ON "products"("factory_id");

-- CreateIndex
CREATE INDEX "shipments_business_order_id_idx" ON "shipments"("business_order_id");

-- CreateIndex
CREATE INDEX "shipments_logistics_provider_id_idx" ON "shipments"("logistics_provider_id");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "factories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_business_order_id_fkey" FOREIGN KEY ("business_order_id") REFERENCES "business_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_logistics_provider_id_fkey" FOREIGN KEY ("logistics_provider_id") REFERENCES "logistics_providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factories" ADD CONSTRAINT "factories_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factory_documents" ADD CONSTRAINT "factory_documents_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "factories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factory_documents" ADD CONSTRAINT "factory_documents_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factory_documents" ADD CONSTRAINT "factory_documents_uploaded_by_account_id_fkey" FOREIGN KEY ("uploaded_by_account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factory_verifications" ADD CONSTRAINT "factory_verifications_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "factories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factory_verifications" ADD CONSTRAINT "factory_verifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factory_verifications" ADD CONSTRAINT "factory_verifications_reviewer_account_id_fkey" FOREIGN KEY ("reviewer_account_id") REFERENCES "platform_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factory_verifications" ADD CONSTRAINT "factory_verifications_inspector_account_id_fkey" FOREIGN KEY ("inspector_account_id") REFERENCES "platform_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "factories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_verified_by_account_id_fkey" FOREIGN KEY ("verified_by_account_id") REFERENCES "platform_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wholesale_accounts" ADD CONSTRAINT "wholesale_accounts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wholesale_accounts" ADD CONSTRAINT "wholesale_accounts_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wholesale_accounts" ADD CONSTRAINT "wholesale_accounts_approved_by_account_id_fkey" FOREIGN KEY ("approved_by_account_id") REFERENCES "platform_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wholesale_price_tiers" ADD CONSTRAINT "wholesale_price_tiers_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_projects" ADD CONSTRAINT "manufacturing_projects_buyer_org_id_fkey" FOREIGN KEY ("buyer_org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_projects" ADD CONSTRAINT "manufacturing_projects_supplier_org_id_fkey" FOREIGN KEY ("supplier_org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_projects" ADD CONSTRAINT "manufacturing_projects_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "factories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_projects" ADD CONSTRAINT "manufacturing_projects_rfq_id_fkey" FOREIGN KEY ("rfq_id") REFERENCES "rfqs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_projects" ADD CONSTRAINT "manufacturing_projects_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_projects" ADD CONSTRAINT "manufacturing_projects_created_by_account_id_fkey" FOREIGN KEY ("created_by_account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_orders" ADD CONSTRAINT "business_orders_buyer_account_id_fkey" FOREIGN KEY ("buyer_account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_orders" ADD CONSTRAINT "business_orders_buyer_org_id_fkey" FOREIGN KEY ("buyer_org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_orders" ADD CONSTRAINT "business_orders_seller_org_id_fkey" FOREIGN KEY ("seller_org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_orders" ADD CONSTRAINT "business_orders_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "factories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_orders" ADD CONSTRAINT "business_orders_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_order_items" ADD CONSTRAINT "business_order_items_business_order_id_fkey" FOREIGN KEY ("business_order_id") REFERENCES "business_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_order_items" ADD CONSTRAINT "business_order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_business_order_id_fkey" FOREIGN KEY ("business_order_id") REFERENCES "business_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_escrow_hold_id_fkey" FOREIGN KEY ("escrow_hold_id") REFERENCES "escrow_holds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_payer_org_id_fkey" FOREIGN KEY ("payer_org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_payer_account_id_fkey" FOREIGN KEY ("payer_account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "logistics_providers" ADD CONSTRAINT "logistics_providers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "factories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_manufacturing_project_id_fkey" FOREIGN KEY ("manufacturing_project_id") REFERENCES "manufacturing_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_business_order_id_fkey" FOREIGN KEY ("business_order_id") REFERENCES "business_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_inspector_account_id_fkey" FOREIGN KEY ("inspector_account_id") REFERENCES "platform_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_service_requests" ADD CONSTRAINT "financial_service_requests_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "financial_services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_service_requests" ADD CONSTRAINT "financial_service_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_service_requests" ADD CONSTRAINT "financial_service_requests_requester_account_id_fkey" FOREIGN KEY ("requester_account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entrepreneur_plans" ADD CONSTRAINT "entrepreneur_plans_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "platform_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_accounts" ADD CONSTRAINT "loyalty_accounts_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "platform_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_accounts" ADD CONSTRAINT "loyalty_accounts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_transactions" ADD CONSTRAINT "reward_transactions_loyalty_account_id_fkey" FOREIGN KEY ("loyalty_account_id") REFERENCES "loyalty_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_reviewer_account_id_fkey" FOREIGN KEY ("reviewer_account_id") REFERENCES "platform_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_reviewer_org_id_fkey" FOREIGN KEY ("reviewer_org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_opened_by_account_id_fkey" FOREIGN KEY ("opened_by_account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "platform_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_sender_account_id_fkey" FOREIGN KEY ("sender_account_id") REFERENCES "platform_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "platform_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "platform_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

