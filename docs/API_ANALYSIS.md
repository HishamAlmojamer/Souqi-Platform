# Safeer Platform — API Analysis

**Evidence Source:** `server/index.ts`, `server/routes/*.ts` (25 routers), `server/validation.ts`, `server/http.ts`, `server/services/integrations.ts`, `api/index.ts`, `api/ping.js`

---

## 1. API Design & Conventions

- **Base Prefix:** `/api` (plus `/api/ping.js` static Vercel probe).
- **Versioning Status:** Every domain router is mounted at both `/api/*` (backward-compatible) and `/api/v1/*` (preferred public surface) by `mountApiRoutes()` in `server/index.ts`. Both prefixes share the same handlers, validation and rate limits; clients can migrate gradually.
- **Serialization:** `BigInt` values converted to strings globally via `app.set("json replacer", ...)` in `server/index.ts`.
- **Pagination:** `getPagination(req)` defaults `page=1`, `pageSize=20` (max `100`).
- **Validation:** Zod v4 schemas in `server/validation.ts` (`zod ^4.6.5`).
- **Cache Control:** `Cache-Control: no-store` applied to all `/api/*` responses.

---

## 2. Complete Existing Endpoint Inventory

### Health & Cron
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/health` | Public | `server/index.ts` | Checks DB connectivity (`SELECT 1`), returns `env`, `database`, `commit` |
| `GET /api/v1/health` | Public | `server/index.ts` | Versioned alias of `/api/health` |
| `GET /api/ping` | Public | `api/ping.js` | Vercel JS function readiness probe |
| `GET / POST /api/cron/outbox` | `CRON_SECRET` Bearer (required in prod) | `server/routes/jobs.ts` | Processes pending `OutboxEvent` batch |

### Authentication & Permissions
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `POST /api/auth/register` | Public (rate-limited `30/15m`) | `server/routes/auth.ts` | Create account + org + `OWNER` membership, issue JWT + refresh token |
| `POST /api/auth/login` | Public (rate-limited `30/15m`) | `server/routes/auth.ts` | Verify password with timing equalization and progressive lockout; issue session or a `twoFactorRequired` challenge |
| `POST /api/auth/refresh` | Public | `server/routes/auth.ts` | Rotate refresh token with reuse/device detection |
| `POST /api/auth/logout` | Public | `server/routes/auth.ts` | Revoke refresh token |
| `GET /api/auth/me` | `authenticate` | `server/routes/auth.ts` | Return account, highest role, permissions, memberships, organizations, verification and 2FA flags |
| `PATCH /api/auth/preferences` | `authenticate` | `server/routes/auth.ts` | Update `preferredLocale` (`ar` \| `en`) |
| `POST /api/auth/2fa/enroll` | Session or 2FA challenge | `server/routes/auth.ts` | Generate TOTP secret + otpauth URI |
| `POST /api/auth/2fa/confirm` | Session or 2FA challenge | `server/routes/auth.ts` | Verify first code, enable TOTP, return recovery codes (and session when completing a challenge) |
| `POST /api/auth/2fa/verify` | 2FA challenge | `server/routes/auth.ts` | Verify TOTP or recovery code, issue session |
| `POST /api/auth/2fa/disable` | `authenticate` | `server/routes/auth.ts` | Disable TOTP after password + code verification |
| `POST /api/auth/2fa/recovery-codes` | `authenticate` | `server/routes/auth.ts` | Regenerate recovery codes after password verification |
| `POST /api/auth/email/verify` | Public | `server/routes/auth.ts` | Consume a purpose-salted `verify` OTP and mark the email verified |
| `POST /api/auth/email/resend` | Public | `server/routes/auth.ts` | Resend verification code (uniform response, mail failures swallowed) |
| `POST /api/auth/password-reset/request` | Public | `server/routes/auth.ts` | Send a `reset` OTP (uniform response) |
| `POST /api/auth/password-reset/confirm` | Public | `server/routes/auth.ts` | Consume reset OTP, set strong password, reset lockout, revoke all sessions |
| `GET /api/auth/sessions` | `authenticate` | `server/routes/auth.ts` | List active sessions with device metadata |
| `DELETE /api/auth/sessions/:id` | `authenticate` | `server/routes/auth.ts` | Revoke one session owned by the caller |
| `POST /api/auth/sessions/revoke-others` | `authenticate` | `server/routes/auth.ts` | Revoke all sibling sessions after validating the presented refresh token |
| `GET /api/permissions` | `authenticate` | `server/routes/admin.ts` | Return `PERMISSION_CATALOG` and `ROLE_LABELS` |

### Account Verification (post-registration)
Shared field/document schemas live in `shared/verification-schema.ts` and cover all five `RegistrationAccountKind` values (`FACTORY`, `TRADING_COMPANY`, `SUPPLY_CHAIN`, `LOGISTICS`, `CONSULTING_OFFICE`). Lifecycle: `UNVERIFIED → DRAFT → SUBMITTED → IN_REVIEW → APPROVED | REJECTED | SUSPENDED`; only `UNVERIFIED`, `DRAFT` and `REJECTED` are editable. Documents are required only when `VERIFICATION_REQUIRE_DOCUMENTS=true` (default `false`) and object keys must be `${organizationId}/account-verification/…`.

| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/verification` | `authenticate` | `server/routes/verification.ts` | Kind, schema, org, current verification, storage/document requirements |
| `GET /api/verification/schema?kind=…` | `authenticate` (own kind or `PLATFORM_ADMIN`) | `server/routes/verification.ts` | Fetch the kind-specific schema |
| `PUT /api/verification/draft` | Org `manageOrganization` | `server/routes/verification.ts` | Save partial `data`, compute completeness, keep `DRAFT` |
| `POST /api/verification/submit` | Org `manageOrganization` | `server/routes/verification.ts` | Validate required fields + `declarationAccepted`, set `SUBMITTED`, write audit/outbox/notification |
| `POST /api/verification/documents` | Org `manageOrganization` | `server/routes/verification.ts` | Register an uploaded document (`201`), replace existing document of the same `(verification, kind)` |
| `DELETE /api/verification/documents/:documentId` | Org `manageOrganization` | `server/routes/verification.ts` | Remove a document from an editable verification |
| `GET /api/admin/verifications` | `PLATFORM_ADMIN` | `server/routes/verification.ts` | Review queue with optional `status` / `kind` filters |
| `PATCH /api/admin/verifications/:id` | `PLATFORM_ADMIN` | `server/routes/verification.ts` | `IN_REVIEW` / `APPROVED` / `REJECTED` / `SUSPENDED` with `decisionNotes`; approval syncs `SupplierProfile`, `Factory`/`FactoryDocument` or `LogisticsProvider` |

### Organizations & Suppliers
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/organizations` | `authenticate` | `server/routes/organizations.ts` | List caller's organizations (or all for platform admin) |
| `POST /api/organizations` | `authenticate` | `server/routes/organizations.ts` | Create organization with caller as `OWNER` |
| `GET /api/organizations/:id` | Org member (`organization.view`) | `server/routes/organizations.ts` | Org details + counts |
| `PATCH /api/organizations/:id` | `OWNER`/`ADMIN` (`organization.manage`) | `server/routes/organizations.ts` | Update org metadata |
| `POST /api/organizations/:id/members` | `OWNER`/`ADMIN` (`membership.manage`) | `server/routes/organizations.ts` | Add member by `accountId` |
| `PATCH /api/organizations/:id/members/:accountId` | `OWNER`/`ADMIN` (`membership.manage`) | `server/routes/organizations.ts` | Update role/status |
| `PUT /api/organizations/:id/supplier-profile` | `OWNER`/`ADMIN`/`QUALITY` (`supplierProfile.manage`) | `server/routes/organizations.ts` | Upsert supplier capabilities, MOQ, lead time, website |
| `POST /api/organizations/:id/verification` | `PLATFORM_ADMIN` | `server/routes/organizations.ts` | Update supplier verification status |
| `GET /api/organizations/:id/audit` | `OWNER`/`ADMIN` (`organization.audit`) | `server/routes/organizations.ts` | List org audit events |
| `GET /api/suppliers` | `authenticate` | `server/routes/suppliers.ts` | Filterable supplier directory |
| `GET /api/suppliers/:id` | `authenticate` | `server/routes/suppliers.ts` | Supplier profile + active products + approved inspection reports |

### Factories & Certificates (Phase 4)
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/factories` | `authenticate` | `server/routes/factories.ts` | Published factory directory with filters (q, industry, country, OEM/ODM/private label, MOQ, lead time, verifiedOnly) |
| `GET /api/factories/mine` | `authenticate` | `server/routes/factories.ts` | Factories owned by caller's active organizations |
| `GET /api/factories/:id` | `authenticate` | `server/routes/factories.ts` | Factory profile; documents/verifications only for owning org or platform admin |
| `POST /api/factories` | Supplier `OWNER`/`ADMIN`/`MEMBER` (`factory.manage`) | `server/routes/factories.ts` | Create factory profile (slug auto-generated when omitted) |
| `PATCH /api/factories/:id` | Supplier (`factory.manage`) | `server/routes/factories.ts` | Update factory profile |
| `POST /api/factories/:id/documents` | Supplier (`factory.manage`) | `server/routes/factories.ts` | Register a factory document (org-scoped `objectKey`) |
| `DELETE /api/factories/:id/documents/:documentId` | Supplier (`factory.manage`) | `server/routes/factories.ts` | Remove a factory document |
| `POST /api/factories/:id/verification` | Supplier (`factory.manage`) | `server/routes/factories.ts` | Submit verification request (requires ≥ 1 document) |
| `GET /api/admin/factories/verifications` | `PLATFORM_ADMIN` | `server/routes/factories.ts` | Verification review queue |
| `PATCH /api/admin/factories/verifications/:id` | `PLATFORM_ADMIN` | `server/routes/factories.ts` | Decide `IN_REVIEW`/`PENDING_AUDIT`/`APPROVED`/`REJECTED`; syncs factory status |
| `GET /api/certificates` | `authenticate` | `server/routes/factories.ts` | Certificate directory (verified by default; owning org/admin see all statuses) |
| `POST /api/certificates` | Supplier (`certificate.manage`) | `server/routes/factories.ts` | Add certificate linked to factory/product |
| `DELETE /api/certificates/:id` | Supplier (`certificate.manage`) | `server/routes/factories.ts` | Remove certificate |
| `PATCH /api/admin/certificates/:id` | `PLATFORM_ADMIN` | `server/routes/factories.ts` | Set `PENDING`/`VERIFIED`/`REJECTED`/`EXPIRED` |

### Marketplace, Reviews, Entrepreneur & Observatory (Phase 5)
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/reviews/:targetType/:targetId` | `authenticate` | `server/routes/marketplace.ts` | Published reviews for a target (`FACTORY`, `PRODUCT`, `ORGANIZATION`, `LOGISTICS_PROVIDER`) + summary (average, count, distribution) |
| `POST /api/reviews` | `authenticate` | `server/routes/marketplace.ts` | Create review (1–5); blocks self-review and duplicates; verifies purchase ownership when `purchaseOrderId`/`businessOrderId` is supplied |
| `DELETE /api/reviews/:id` | Reviewer or `PLATFORM_ADMIN` | `server/routes/marketplace.ts` | Delete review and refresh factory reputation |
| `GET /api/entrepreneur/resources` | `authenticate` | `server/routes/marketplace.ts` | Published entrepreneur resources (optional `category`) |
| `POST /api/entrepreneur/resources` | `PLATFORM_ADMIN` | `server/routes/marketplace.ts` | Create resource |
| `DELETE /api/entrepreneur/resources/:id` | `PLATFORM_ADMIN` | `server/routes/marketplace.ts` | Delete resource |
| `GET /api/entrepreneur/plans` | `authenticate` | `server/routes/marketplace.ts` | Caller's launch plans |
| `POST /api/entrepreneur/plans` | `authenticate` | `server/routes/marketplace.ts` | Create launch plan (budget, date, checklist) |
| `PATCH /api/entrepreneur/plans/:id` | Plan owner | `server/routes/marketplace.ts` | Update launch plan |
| `DELETE /api/entrepreneur/plans/:id` | Plan owner | `server/routes/marketplace.ts` | Delete launch plan |
| `GET /api/market-observatory` | `authenticate` | `server/routes/marketplace.ts` | Market indicators (filters: industryCode, region, limit) |
| `POST /api/market-observatory` | `PLATFORM_ADMIN` | `server/routes/marketplace.ts` | Publish market indicator |
| `DELETE /api/market-observatory/:id` | `PLATFORM_ADMIN` | `server/routes/marketplace.ts` | Delete market indicator |

### Wholesale & Quote Comparison (Phase 6)
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/wholesale/products` | `authenticate` (active member) | `server/routes/wholesale.ts` | Wholesale-enabled active products with tiered prices (filters: q, industryId, supplierOrgId, minQuantity) |
| `GET /api/wholesale/account` | `requireOrgAccess` (`manageOrder`) | `server/routes/wholesale.ts` | Current organization's wholesale account (or first active-membership account) |
| `POST /api/wholesale/accounts` | `requireOrgAccess` + `wholesale.manage` | `server/routes/wholesale.ts` | Apply for a buyer wholesale account (PENDING) |
| `GET /api/admin/wholesale/accounts` | `PLATFORM_ADMIN` | `server/routes/wholesale.ts` | List wholesale account applications (filters: status, organizationId) |
| `PATCH /api/admin/wholesale/accounts/:id` | `PLATFORM_ADMIN` | `server/routes/wholesale.ts` | Approve/reject/suspend account; set tier/credit limit |
| `PUT /api/products/:id/wholesale-tiers` | `requireOrgAccess` (`manageProduct`) + `product.manage` | `server/routes/wholesale.ts` | Replace a product's wholesale price tiers |
| `GET /api/wholesale/rfqs/:id/comparison` | buyer/invited supplier/admin | `server/routes/wholesale.ts` | RFQ quote comparison matrix (totals, sorted lowest-first) |

### Manufacturing & Quality Inspections (Phase 7)
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/manufacturing/projects` | active member (`scope=buyer/supplier/all`) | `server/routes/manufacturing.ts` | List manufacturing projects (filter: status, projectType) |
| `POST /api/manufacturing/projects` | `requireOrgAccess` (`manageManufacturing`) + `manufacturing.manage` | `server/routes/manufacturing.ts` | Create a private-label/OEM/ODM manufacturing project |
| `GET /api/manufacturing/projects/:id` | buyer/supplier member or admin | `server/routes/manufacturing.ts` | Project detail with factory, RFQ, order and inspections |
| `PATCH /api/manufacturing/projects/:id` | `manufacturing.manage` | `server/routes/manufacturing.ts` | Update specs, quantities, factory/supplier assignment |
| `POST /api/manufacturing/projects/:id/status` | `manufacturing.manage` | `server/routes/manufacturing.ts` | Lifecycle transition (`MANUFACTURING_PROJECT_TRANSITIONS`) |
| `POST /api/manufacturing/projects/:id/inspections` | `requireOrgAccess` (`manageInspection`) + `qualityInspection.manage` | `server/routes/manufacturing.ts` | Request a quality inspection for a project |
| `GET /api/quality-inspections` | active member (filter: status, mine) | `server/routes/manufacturing.ts` | List quality inspections for my organizations |
| `GET /api/admin/quality-inspections` | `PLATFORM_ADMIN` | `server/routes/manufacturing.ts` | Global quality inspection queue |
| `PATCH /api/quality-inspections/:id` | `requireOrgAccess` (`manageInspection`) + `qualityInspection.manage` | `server/routes/manufacturing.ts` | Assign/start/complete inspection (`QUALITY_INSPECTION_TRANSITIONS`) |

### Business Orders, Payments, Finance & Loyalty (Phase 8)
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/business-orders` | active member (`scope=buyer/seller/all`) | `server/routes/business.ts` | List business orders (filter: status, orderType) |
| `POST /api/business-orders` | `requireOrgAccess` (`manageOrder`) + `businessOrder.manage` | `server/routes/business.ts` | Create order with line items, totals and optional factory/PO link |
| `GET /api/business-orders/:id` | buyer/seller member or admin | `server/routes/business.ts` | Order detail with items, payments, shipments |
| `POST /api/business-orders/:id/status` | `requireOrgAccess` (`manageOrder`) + `businessOrder.manage` | `server/routes/business.ts` | Lifecycle transition (`BUSINESS_ORDER_TRANSITIONS`) |
| `POST /api/business-orders/:id/payment-intents` | buyer or admin | `server/routes/business.ts` | Create DEMO/sandbox payment intent (`PENDING`) |
| `GET /api/payments` | payer/seller member or admin | `server/routes/business.ts` | Payment transaction list (filter: status) |
| `PATCH /api/payments/:id` | payer or admin | `server/routes/business.ts` | Capture/fail/cancel/refund; capture confirms the order |
| `GET /api/logistics/providers` | active member | `server/routes/finance.ts` | Active logistics provider directory (filter: mode, region) |
| `POST /api/admin/logistics/providers` | `PLATFORM_ADMIN` | `server/routes/finance.ts` | Register logistics provider |
| `PATCH /api/admin/logistics/providers/:id` | `PLATFORM_ADMIN` | `server/routes/finance.ts` | Update provider capabilities |
| `GET /api/financial-services` | active member | `server/routes/finance.ts` | Active financial services directory (filter: serviceType) |
| `POST /api/admin/financial-services` | `PLATFORM_ADMIN` | `server/routes/finance.ts` | Publish financial service offering |
| `POST /api/financial-services/requests` | `requireOrgAccess` (`manageOrder`) + `financialService.request` | `server/routes/finance.ts` | Submit financing request within service amount limits |
| `GET /api/financial-services/requests` | organization member or admin | `server/routes/finance.ts` | List financing requests (filter: status, organizationId) |
| `GET /api/admin/financial-services/requests` | `PLATFORM_ADMIN` | `server/routes/finance.ts` | Global financing review queue (paginated) |
| `PATCH /api/admin/financial-services/requests/:id` | `PLATFORM_ADMIN` | `server/routes/finance.ts` | Move request to `IN_REVIEW`/`APPROVED`/`DECLINED` |
| `GET /api/loyalty` | active member | `server/routes/finance.ts` | Loyalty account with recent reward transactions |
| `POST /api/admin/loyalty/earn` | `PLATFORM_ADMIN` | `server/routes/finance.ts` | Award points with idempotency key, tier recalculation, balance update, audit event, and transaction ledger entry |
| `POST /api/loyalty/redeem` | active member | `server/routes/finance.ts` | Redeem points with balance guard |

### AI Assistant, Search & Recommendations (Phase 9)
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/ai/status` | authenticated | `server/routes/ai.ts` | Active provider/model/configured status (no secrets) |
| `GET /api/ai/conversations` | authenticated | `server/routes/ai.ts` | List the account's recent AI conversations |
| `POST /api/ai/conversations` | authenticated + optional `requireOrgAccess` | `server/routes/ai.ts` | Create a conversation scoped to an organization/context |
| `GET /api/ai/conversations/:id` | owner | `server/routes/ai.ts` | Conversation with message history |
| `DELETE /api/ai/conversations/:id` | owner | `server/routes/ai.ts` | Delete an owned conversation |
| `POST /api/ai/conversations/:id/messages` | owner + AI rate limit | `server/routes/ai.ts` | Send a message; builds authorized context/citations, calls Gemini or fallback, logs token usage |
| `POST /api/ai/search` | authenticated | `server/routes/ai.ts` | Keyword search products/factories/suppliers with match data |
| `GET /api/ai/recommendations/factories` | authenticated | `server/routes/ai.ts` | Rank factories by verification, country, industry, capabilities, private label, rating and lead time |

### Administration & Analytics (Phase 10)
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/admin/analytics?days=N` | `PLATFORM_ADMIN` | `server/routes/admin.ts` | Real-query analytics: counts, per-day trends, status breakdowns, AI provider breakdown |
| `GET /api/admin/ai-usage` | `PLATFORM_ADMIN` | `server/routes/admin.ts` | Paginated AI usage logs with account/organization, provider, model, action, tokens, success |
| `GET /api/admin/analytics/export?dataset=summary|rfqs|orders|ai-usage&days=N` | `PLATFORM_ADMIN` | `server/routes/admin.ts` | CSV export attachment |

### Industries, Schemas & Products
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/industries` | Public | `server/routes/industries.ts` | List active industries |
| `POST /api/industries` | `PLATFORM_ADMIN` | `server/routes/industries.ts` | Create industry |
| `GET /api/industries/:id/schemas` | Public | `server/routes/industries.ts` | List schema versions |
| `POST /api/industries/:id/schemas` | `PLATFORM_ADMIN` | `server/routes/industries.ts` | Create schema version |
| `GET /api/schema-versions/:id` | Public | `server/routes/industries.ts` | Get specific schema version |
| `POST /api/schema-versions/:id/publish` | `PLATFORM_ADMIN` | `server/routes/industries.ts` | Publish schema version |
| `GET /api/products` | `authenticate` | `server/routes/products.ts` | Search active products |
| `GET /api/products/:id` | `authenticate` (+ org check if non-ACTIVE) | `server/routes/products.ts` | Product detail |
| `POST /api/products` | Supplier `OWNER`/`ADMIN` (`product.manage`) | `server/routes/products.ts` | Create product |
| `POST /api/products/:id/status` | Supplier `OWNER`/`ADMIN` (`product.manage`) | `server/routes/products.ts` | Transition product status |

### RFQs, Quotes, Purchase Orders, Samples, Milestones, Evidence, Inspections
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET /api/rfqs` | `authenticate` (org-scoped) | `server/routes/rfqs.ts` | List buyer RFQs or invited published RFQs |
| `POST /api/rfqs` | Buyer `OWNER`/`ADMIN`/`MEMBER` (`rfq.create`) | `server/routes/rfqs.ts` | Create RFQ validated against published schema |
| `GET /api/rfqs/:id` | Buyer org or invited supplier or admin | `server/routes/rfqs.ts` | RFQ detail |
| `PATCH /api/rfqs/:id` | Buyer org (`rfq.manage`, `DRAFT` only) | `server/routes/rfqs.ts` | Update draft RFQ |
| `POST /api/rfqs/:id/status` | Buyer `OWNER`/`ADMIN` | `server/routes/rfqs.ts` | Publish / Close / Cancel RFQ |
| `POST /api/rfqs/:id/invitations` | Buyer (`rfq.invite`) | `server/routes/rfqs.ts` | Invite `APPROVED` suppliers to published RFQ |
| `GET /api/rfqs/:id/invitations` | Buyer (`rfq.view`) | `server/routes/rfqs.ts` | List invitations |
| `GET /api/supplier-invitations` | `authenticate` | `server/routes/rfqs.ts` | List invitations for caller's orgs |
| `GET / POST / DELETE /api/rfqs/:id/attachments*` | Buyer / invited supplier (mutating: buyer `DRAFT` only) | `server/routes/rfqs.ts` | Manage RFQ attachment metadata |
| `GET /api/rfqs/:id/quotes` | Buyer org or invited supplier (supplier sees own only) | `server/routes/quotes.ts` | List quotes |
| `POST /api/quotes` | Invited, approved supplier (`quote.create`) | `server/routes/quotes.ts` | Submit quote + lines |
| `GET /api/quotes/:id` | Buyer org or quote supplier org | `server/routes/quotes.ts` | Quote detail |
| `POST /api/quotes/:id/status` | Supplier (`quote.manage`) | `server/routes/quotes.ts` | Transition quote status |
| `POST /api/rfqs/:id/award` | Buyer `OWNER`/`ADMIN` (`rfq.award`) | `server/routes/quotes.ts` | Atomically award quote -> create PO, close RFQ, mark others `LOST` |
| `GET / POST / PATCH /api/purchase-orders*` | PO party | `server/routes/purchaseOrders.ts` | List/read POs, transition PO status |
| `POST /api/purchase-orders/:id/samples`, `POST /api/samples/:id/status` | Supplier / Buyer per transition | `server/routes/purchaseOrders.ts` | Sample lifecycle |
| `POST /api/purchase-orders/:id/milestones`, `POST /api/milestones/:id/status` | Supplier (`milestone.manage`) | `server/routes/purchaseOrders.ts` | Production milestones |
| `POST /api/evidence` | Org member (`evidence.upload`) | `server/routes/purchaseOrders.ts` | Register evidence metadata |
| `GET / POST /api/inspection-reports*`, `GET /api/suppliers/:id/inspection-reports` | Supplier / Admin | `server/routes/inspections.ts` | Inspection reports lifecycle |

### Messaging, Escrow, Shipments, Notifications, Uploads, Admin
| Method & Path | Auth | Handler | Purpose |
|---|---|---|---|
| `GET / POST /api/message-threads*`, `GET / POST /api/message-threads/:id/messages`, `POST /api/message-threads/:id/read`, `POST /api/message-threads/:id/status` | Thread participant orgs | `server/routes/messages.ts` | Negotiation threads & offer cards; `GET .../messages` is the polling cursor (REST only, no WebSocket) |
| `GET / POST /api/purchase-orders/:id/escrow`, `POST /api/escrow/:id/{fund,conditions/:cid/met,release}`, `GET /api/escrow/:id/ledger` | PO parties (`DEMO` mode enforced) | `server/routes/escrow.ts` | Demo escrow ledger |
| `GET / POST /api/purchase-orders/:id/shipments`, `POST /api/shipments/:id/{events,deliver}` | PO parties | `server/routes/shipments.ts` | Shipment tracking & delivery confirmation |
| `GET /api/notifications`, `POST /api/notifications/:id/read`, `POST /api/notifications/read-all` | `authenticate` | `server/routes/notifications.ts` | Account notifications |
| `GET /api/uploads/config`, `POST /api/uploads/presign` | `config` public; `presign` `authenticate` + purpose permission | `server/routes/uploads.ts` | R2 upload config & presigned URLs (purposes: rfq-attachments, evidence, product-media, inspection-reports, factory-documents, account-verification) |
| `GET /api/integrations/status` | `authenticate` | `server/routes/integrations.ts` | Declares demo/sandbox/live/internal mode for payments, storage, email, AI, messaging and logistics |
| `GET / POST / PATCH / DELETE /api/admin/*` | `PLATFORM_ADMIN` | `server/routes/admin.ts`, `inspections.ts`, `verification.ts` | Overview, accounts, orgs, members, verification, industries, audit, outbox, inspection queue, account verification reviews |

---

## 3. Observed API Defects / Friction Points

1. ~~**`GET /api/uploads/config` gated by `authenticate`**~~ — **Resolved in Phase 3**: config is now public.
2. ~~**Quote revisions blocked after 1st quote**~~ — **Resolved in Phase 3**: revisions accept `PENDING` and `ACCEPTED` invitations.
3. ~~**Permission check executed after DB mutation**~~ — **Resolved in Phase 3**: permission is checked before mutation.
4. ~~**Supplier verification check excludes `AUDITED_SUPPLIER`**~~ — **Resolved in Phase 3**.
5. ~~**No `/api/v1` router namespace yet**~~ — **Resolved in Phase 15**: all domain routers are mounted at both `/api/v1/*` and `/api/*`; the unversioned prefix remains for backward compatibility.
6. **Negotiation messaging is REST + short polling, not real-time** — the RFQ thread screen polls `GET /api/message-threads` every 8s and `GET /api/message-threads/:id/messages` every 4s; unread state is updated via `POST /api/message-threads/:id/read`. A WebSocket/SSE transport is still a future enhancement.
7. **External providers remain documented demo/sandbox paths** — `GET /api/integrations/status` reports the active mode; Stripe, R2, Resend and Gemini are only used when their credentials are configured.
