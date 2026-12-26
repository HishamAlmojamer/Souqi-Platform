# Safeer Platform — Database Analysis

**Evidence Source:** `prisma/schema.prisma` (56 models, 44 enums), `prisma/migrations/*` (12 migrations), `docker-compose.yml`

---

## 1. Schema Summary

- **Engine:** PostgreSQL 16 with PostGIS 3.5 extension image (`postgis/postgis:16-3.5` in `docker-compose.yml`).
- **Models:** 30 Prisma models mapped to snake_case PostgreSQL tables.
- **Enums:** 25 PostgreSQL enums.
- **ID Strategy:** UUID (`@id @default(uuid()) @db.Uuid`) across all models.
- **Monetary Representation:** `BigInt` minor units (`price_cents`, `target_unit_price_cents`, `unit_price_cents`, `total_price_cents`, `amount_cents`, `balance_after_cents`) + `currency` (`CHAR(3)`).
- **Timestamps:** `TIMESTAMPTZ(6)` (`created_at`, `updated_at`, lifecycle timestamps).

---

## 2. Existing Models by Domain

| Domain | Models (`schema.prisma`) | Key Relationships & Constraints |
|---|---|---|
| **Identity & Multi-Tenancy** | `PlatformAccount`, `Organization`, `Membership`, `RefreshToken` | `PlatformAccount.email` unique; `Membership` unique `(organization_id, account_id)`; `RefreshToken.tokenHash` unique |
| **Suppliers & Sectors** | `SupplierProfile`, `Industry`, `IndustrySchemaVersion` | `SupplierProfile` 1:1 with `Organization` (PK = `organization_id`); `Industry.code` unique; `IndustrySchemaVersion` unique `(industry_id, version)` |
| **Sourcing & Quoting** | `Rfq`, `RfqInvitation`, `RfqAttachment`, `Quote`, `QuoteLine` | `RfqInvitation` unique `(rfq_id, supplier_org_id)`; `Quote` unique `(rfq_id, supplier_org_id, revision)` |
| **Orders & Execution** | `PurchaseOrder`, `Sample`, `ProductionMilestone`, `EvidenceFile` | `PurchaseOrder.rfqId` unique (1 PO per RFQ); `Sample` unique `(purchase_order_id, version)`; `ProductionMilestone` unique `(purchase_order_id, code)` |
| **Catalog & Quality** | `Product`, `ProductMedia`, `InspectionReport` | `Product` linked to `Organization` (`supplierOrgId`) and `Industry`; `InspectionReport` linked to `Organization` and optional verifier `PlatformAccount` |
| **Messaging** | `MessageThread`, `Message`, `MessageRead` | `Message` unique `(thread_id, idempotency_key)`; `MessageRead` unique `(thread_id, account_id)` |
| **Escrow & Logistics** | `EscrowHold`, `EscrowCondition`, `EscrowLedgerEntry`, `Shipment`, `ShipmentEvent` | `EscrowHold.purchaseOrderId` unique; `EscrowHold.idempotencyKey` unique; `EscrowLedgerEntry.idempotencyKey` unique; `ShipmentEvent.idempotencyKey` unique |
| **Platform Ops** | `Notification`, `AuditEvent`, `OutboxEvent` | `Notification.dedupeKey` unique; `OutboxEvent` indexed on `(published_at, available_at, created_at)` |

---

## 3. Migration History (`prisma/migrations/`)

1. `20261001165000_init`: Initial legacy retail/storefront schema (subsequently replaced/adapted).
2. `20261111190000_b2b_platform_accounts`: Added `platform_accounts` table.
3. `20261119000000_b2b_core`: Core B2B tables (`organizations`, `memberships`, `supplier_profiles`, `industries`, `industry_schema_versions`, `rfqs`, `rfq_invitations`, `quotes`, `quote_lines`, `purchase_orders`, `samples`, `production_milestones`, `evidence_files`, `audit_events`, `outbox_events`).
4. `20261120180000_refresh_tokens`: Added `refresh_tokens`.
5. `20261129120000_catalog_and_verification`: Added `products`, `product_media`, `inspection_reports`, RFQ commercial fields (`category`, `target_unit_price_cents`, `incoterm`, `branding_requirements`), and extended `verification_status`, `sample_status`, `milestone_status` enums.
6. `20261129130000_messaging_and_rfq_attachments`: Added `rfq_attachments`, `message_threads`, `messages`, `message_reads`.
7. `20261129140000_escrow_shipping_and_notifications`: Added `escrow_holds`, `escrow_conditions`, `escrow_ledger_entries`, `shipments`, `shipment_events`, and replaced legacy `notifications` table.
8. `20261203120000_outbox_retries`: Added `available_at`, `last_error`, and retry index on `outbox_events`.

---

## 4. Schema Gaps & Structural Observations

1. **Missing Foreign Key Relations on `MessageThread` and `Shipment`:**
   - `MessageThread` stores `quoteId`, `purchaseOrderId`, `sampleId`, `inspectionReportId`, `escrowHoldId`, `shipmentId` as raw nullable UUIDs without Prisma `@relation` FKs (only `rfqId` and `organizationId` have FKs).
   - `Shipment.purchaseOrderId` is an indexed UUID without a Prisma `@relation` to `PurchaseOrder` (enforced only at application level in `shipments.ts`).
2. **Frontend/Backend Field Drift:**
   - `src/data/api.ts` expects `SupplierProfile` fields (`licenseNumber`, `floorAreaSqm`, `productionLines`, `rdStaffCount`, `annualCapacity`, `certifications`) and `Product` / `ProductMedia` fields (`customizationNotes`, `kind`, `caption`) that are **not present** in `prisma/schema.prisma`.
3. **Missing Entities for Target B2C/B2B/Wholesale/Industrial/AI Platform:**
   - No dedicated `Factory`, `FactoryDocument`, `FactoryVerification` (multi-step audit case/checklist), `WholesaleAccount` / `PriceTier`, `PrivateLabelProject` / `ManufacturingProject`, `BusinessOrder` (B2C + Wholesale + Industrial unified order & cart/checkout), `PaymentTransaction` / `PaymentProviderSession`, `LogisticsProvider` / `ShipmentTracking` carrier abstraction, `Certification`, `FinancialServiceListing` / `FinancialServiceRequest`, `EntrepreneurResource`, `MarketObservatoryMetric`, `LoyaltyAccount` / `RewardTransaction`, `Review`, or `AiConversation` / `AiMessage` / `AiUsageLog`.
4. **Role Granularity:**
   - `PlatformAccountType` (`BUYER`, `SUPPLIER`) and `MembershipRole` (`OWNER`, `ADMIN`, `MEMBER`, `QUALITY`) do not cover the 14 required roles (`Super Admin`, `Administrator`, `Customer`, `Trader`, `Wholesaler`, `Factory Owner`, `Factory Manager`, `Supplier`, `Manufacturer`, `Importer`, `Exporter`, `Logistics Provider`, `Quality Inspector`, `Support Agent`).
5. **Migration Integrity Note:**
   - Never drop or alter historical tables destructively; all new tables and columns must be added via incremental additive migrations (`prisma migrate diff` / manual SQL migrations tested with `prisma migrate deploy`).
