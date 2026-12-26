# Safeer Platform — Existing Features Inventory

**Evidence Source:** `server/routes/*.ts`, `src/app/**/*.tsx`, `src/components/b2b/**/*.tsx`

All features below are implemented in code today and verified by codebase inspection.

---

## 1. Authentication, Accounts & Multi-Tenant Organizations
- **Registration & Login (`/register`, `/login`, `POST /api/auth/register`, `/login`, `/refresh`, `/logout`, `GET /api/auth/me`):**
  - Registers `PlatformAccount` (`BUYER` or `SUPPLIER`, also accepts `customer`/`merchant` aliases in `validation.ts`), auto-creates an `Organization` (`countryCode: "SA"`), and assigns `OWNER` `Membership` inside a Prisma transaction (`server/routes/auth.ts`).
  - Access JWT (15m) + rotating refresh token (30d) persisted in `AsyncStorage` (`src/state/AuthContext.tsx`).
- **Organizations & Memberships (`server/routes/organizations.ts`):**
  - List user organizations (`GET /api/organizations`), create organization (`POST /api/organizations`), inspect/update org (`GET/PATCH /api/organizations/:id`), add/update members (`POST /:id/members`, `PATCH /:id/members/:accountId`), view org audit log (`GET /:id/audit`).
  - Roles: `PLATFORM_ADMIN`, `OWNER`, `ADMIN`, `MEMBER`, `QUALITY` with 37 granular permission keys (`server/domain/permissions.ts`).

## 2. Supplier Directory, Profiles & Verification
- **Supplier Profile (`PUT /api/organizations/:id/supplier-profile`):** Stores `capabilities` JSON, `minOrderQuantity`, `leadTimeDays`, `website`.
- **Supplier Directory & Profile Views (`/suppliers`, `/suppliers/[id]`, `GET /api/suppliers`, `GET /api/suppliers/:id`):** Search by text, filter by `verifiedOnly`, `minOrderQuantity`, `maxLeadTimeDays`, `category`, `industryId`.
- **Supplier Portal (`/supplier`, `/supplier/rfqs/[id]`):** Displays `RfqInvitation` queue and quote submission editor.
- **Verification Queue (`/admin` approvals tab, `PATCH /api/admin/organizations/:id/verification`):** Platform Admin sets supplier verification status (`DRAFT`, `SUBMITTED`, `IN_REVIEW`, `APPROVED`, `REJECTED`, `SUSPENDED`).

## 3. Industry Schemas & Dynamic RFQs
- **Industry & Schema Registry (`server/routes/industries.ts`):** Public listing of active industries (`GET /api/industries`) and schema versions (`GET /api/industries/:id/schemas`, `GET /api/schema-versions/:id`); Admin creation & publishing (`POST /api/industries`, `POST /api/industries/:id/schemas`, `POST /api/schema-versions/:id/publish`).
- **Dynamic RFQ Creation & Lifecycle (`/rfq/new`, `/rfq/[id]`, `/rfq/[id]/edit`, `/orders`, `server/routes/rfqs.ts`):**
  - Renders dynamic fields from `IndustrySchemaVersion.schemaJson` (`schemaFields` in `src/data/api.ts`).
  - Supports `category`, `targetUnitPriceCents`, `incoterm` (`EXW`, `FOB`, `CIF`, `DDP`), `brandingRequirements`, `targetDate`, `requirements` JSONB.
  - Lifecycle: `DRAFT` -> `PUBLISHED` -> `CLOSED` / `CANCELLED`.
  - RFQ Attachments (`GET/POST/DELETE /api/rfqs/:id/attachments`) with classification & confidentiality metadata.
  - Supplier Invitations (`POST/GET /api/rfqs/:id/invitations`, `GET /api/supplier-invitations`).

## 4. Quotations & Awarding
- **Quotes (`server/routes/quotes.ts`):**
  - Invited, approved suppliers submit multi-line quotes (`Quote` + `QuoteLine`) with `revision`, `currency`, `leadTimeDays`, `validUntil`, `notes`.
  - Buyer compares quotes on `/rfq/[id]` and awards one quote (`POST /api/rfqs/:id/award`), atomically creating a `PurchaseOrder` with `agreedTermsSnapshot`, marking competing `SUBMITTED` quotes as `LOST`, and closing the RFQ.

## 5. Purchase Orders, Samples, Production Milestones & Evidence
- **Order Tracking (`/orders/[id]`, `/production`, `server/routes/purchaseOrders.ts`):**
  - PO lifecycle (`ACTIVE` -> `IN_PROGRESS` -> `COMPLETED` / `CANCELLED`).
  - Versioned `Sample` tracking (`REQUESTED` -> `IN_PREPARATION` -> `SHIPPED` -> `RECEIVED` -> `APPROVED`/`REJECTED`/`REVISION_REQUESTED`).
  - Ordered `ProductionMilestone` tracking (`PENDING` -> `RAW_MATERIALS_READY` -> `IN_PRODUCTION` -> `ACTIVE` -> `QUALITY_CHECK` -> `PACKAGING` -> `READY_TO_SHIP` -> `DONE` / `BLOCKED`).
  - `EvidenceFile` registration (`POST /api/evidence`) scoped by `organizationId` prefix.

## 6. Product Catalog & Inspection Reports
- **Products (`/products`, `/products/[id]`, `server/routes/products.ts`):**
  - Suppliers create products (`DRAFT` -> `ACTIVE` -> `PAUSED` / `ARCHIVED`) with `sku`, `specifications` JSONB, `minOrderQuantity`, `leadTimeDays`, `productionCapacity`, `certifications[]`, `priceCents`.
  - Public/authenticated catalog search by `q`, `category`, `industryId`, `supplierOrgId`, `verifiedOnly`.
- **Inspection Reports (`/admin/inspections`, `server/routes/inspections.ts`):**
  - Suppliers create `InspectionReport` (`FACTORY_AUDIT`, `PRE_SHIPMENT`, `SAMPLE`, `LABORATORY`, `DOCUMENT`).
  - Platform Admin approves/rejects reports (`POST /api/inspection-reports/:id/status`). Approved reports are visible to buyers on product and supplier detail pages.

## 7. Messaging, Escrow (Demo), Shipments, Notifications & Storage
- **Negotiation Messaging (`/rfq/[id]/messages`, `server/routes/messages.ts`):**
  - Multi-org `MessageThread` linked to RFQ/Quote/PO/Sample/Escrow/Shipment, idempotent `Message` creation with optional structured `offerJson` negotiation cards, and `MessageRead` tracking.
- **Escrow (`DEMO` or `STRIPE_SANDBOX`, `/orders/[id]/escrow`, `server/routes/escrow.ts`):**
  - `EscrowHold` + percentage-sum-100 `EscrowCondition` milestones + append-only `EscrowLedgerEntry` (`HOLD_CREATED`, `CONDITION_MET`, `RELEASED`, `REFUNDED`, `DISPUTED`). DEMO mode is fully local; `STRIPE_SANDBOX` adds a verified webhook and idempotent ledger binding (production/live mode is not enabled).
- **Shipments (`/orders/[id]/escrow`, `server/routes/shipments.ts`):**
  - `Shipment` creation (`carrier`, `trackingNumber`, `origin`, `destination`) and idempotent `ShipmentEvent` timeline (`CREATED` -> `PICKED_UP` -> `IN_TRANSIT` -> `DELIVERED` / `EXCEPTION`), plus buyer delivery confirmation (`POST /api/shipments/:id/deliver`).
- **Notifications & Outbox (`/notifications`, `server/routes/notifications.ts`, `server/services/outbox.ts`):**
  - In-app `Notification` feed with unread counter in `AppHeader`, mark-one/mark-all read, and transactional `OutboxEvent` fan-out to in-app notifications + Resend/console emails.
- **Object Storage Presigning (`server/routes/uploads.ts`, `server/services/storage.ts`):**
  - Cloudflare R2 presigned PUT upload URLs scoped to `${organizationId}/${purpose}/...` when `STORAGE_MODE=r2`.

## 8. Platform Administration (`/admin`, `src/components/b2b/admin/AdminDashboard.tsx`, `server/routes/admin.ts`)
- 9 tabs backed by real queries: Overview metrics, Accounts management (create, promote/demote platform admin), Organizations management (create, suspend/activate), Memberships (add by email, change role/status, remove while guarding last owner), Supplier Verification approvals, Industries & Schema Version publishing, Audit Log viewer with filters, Outbox Event monitor, and Permission Matrix inspector, plus `/admin/inspections` queue.
