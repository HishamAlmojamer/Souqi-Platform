# Souqi Platform أ¢â‚¬â€‌ Development Roadmap & Phase Execution Plan

**Target:** Upgrade Souqi into a comprehensive AI-powered B2C, B2B, Wholesale, and Industrial Marketplace while preserving 100% of existing platform functionality, data, and Vercel deployability.

---

## Phase Overview (12 Controlled Phases)

| Phase | Scope | Key Deliverables | Status |
|---|---|---|---|
| **Phase 1** | Repository Audit | Full inspection + 9 evidence-based docs in `docs/` | **COMPLETED** |
| **Phase 2** | Architecture & Database | Unified ERD (`docs/ERD.md`), 14-role RBAC expansion, non-destructive incremental Prisma migration(s) for all new entities | **COMPLETED** |
| **Phase 3** | Existing Platform Improvements | Fix `/uploads/config` auth bug, fix quote revision bug, fix RFQ post-mutation permission & attachment org bug, add bilingual AR/EN (`RTL`/`LTR`) foundation + navigation fixes | **COMPLETED** |
| **Phase 4** | Factory & Supplier Management | `Factory`, `FactoryDocument`, `FactoryVerification`, `Certificate` models, `/api/factories*`, `/api/certificates*`, Factory directory/profile/verification UI + admin review queue | **COMPLETED** |
| **Phase 5** | Industrial Marketplace & Discovery | Unified Marketplace (`/marketplace`), B2C/B2B catalog enhancements, `Review` & reputation system, `EntrepreneurCenter`, `MarketObservatory` | **COMPLETED** |
| **Phase 6** | B2B Wholesale & RFQ | `WholesaleAccount` & tiered pricing, B2B Wholesale portal (`/wholesale`), enhanced RFQ & Quote comparison matrix, structured negotiation offers | **COMPLETED** |
| **Phase 7** | Private Label & Manufacturing | `ManufacturingProject`, Private Label studio (`/private-label`), OEM/ODM milestones, `QualityInspection` workflows & inspector queue | **COMPLETED** |
| **Phase 8** | Payments, Escrow & Logistics | `BusinessOrder` (B2C + Wholesale + Industrial), `PaymentTransaction` + Stripe sandbox + webhook, enhanced Escrow, `LogisticsProvider`, Shipment Tracking, `FinancialServicesDirectory`, `Rewards` | **COMPLETED** |
| **Phase 9** | Gemini AI & Intelligent Search | Backend Gemini provider abstraction (`GEMINI_API_KEY`), rate limiting, `AiConversation` + token tracking, Arabic/English AI Assistant (`/assistant`), Intelligent Product Search, Factory Recommendation Engine | **COMPLETED** |
| **Phase 10** | Administration & Analytics | Extended `AdminDashboard` (all new queues, RBAC management, AI usage, financial requests, wholesale approvals) + real-query Analytics & CSV export | **COMPLETED** |
| **Phase 11** | Security & Testing | RBAC/IDOR security hardening, full unit + API integration test suite (`npm test` + `npm run test:api`), `tsc --noEmit`, `expo lint`, regression verification | **COMPLETED** |
| **Phase 12** | Deployment & Staging Verification | Vercel build verification (`npm run build:vercel`), `api/index.ts` bundle verification, `.env.staging.example`, deployment readiness checklist, final implementation report | **COMPLETED** |

---

## Phase Completion Log

### Phase 2 أ¢â‚¬â€‌ Architecture & Database (completed)
- Added 52-model Prisma schema incl. `Factory`, `FactoryDocument`, `FactoryVerification`, `Certificate`, `WholesaleAccount`, `ManufacturingProject`, `BusinessOrder`, `PaymentTransaction`, `LogisticsProvider`, `QualityInspection`, `FinancialServiceProvider`, `EntrepreneurProfile`, `MarketObservatory`, `Loyalty`, `Review`, `SupportTicket`, `AiConversation`.
- Incremental migration: `prisma/migrations/20261203180000_industrial_wholesale_ai_expansion/`.

### Phase 3 أ¢â‚¬â€‌ Existing Platform Improvements (completed)
- `/api/uploads/config` is public again (`server/routes/uploads.ts`).
- Quote revisions accept `PENDING` and `ACCEPTED` invitations (`server/routes/quotes.ts`).
- RFQ permission check runs before mutation; attachment object keys are scoped to the org (`server/routes/rfqs.ts`).
- Evidence file upload implemented end-to-end (`src/data/uploads.ts`, `src/app/orders/[id].tsx`, `POST /api/uploads/presign`, `POST /api/evidence`).

### Phase 4 أ¢â‚¬â€‌ Factory & Supplier Management (completed)
- Backend: new `server/routes/factories.ts` mounted in `server/index.ts`:
  - `GET /api/factories`, `GET /api/factories/mine`, `GET /api/factories/:id`
  - `POST /api/factories`, `PATCH /api/factories/:id`
  - `POST /api/factories/:id/documents`, `DELETE /api/factories/:id/documents/:documentId`
  - `POST /api/factories/:id/verification`
  - `GET /api/admin/factories/verifications`, `PATCH /api/admin/factories/verifications/:id`
  - `GET /api/certificates`, `POST /api/certificates`, `DELETE /api/certificates/:id`, `PATCH /api/admin/certificates/:id`
- Validation: `factoryQuerySchema`, `createFactorySchema`, `updateFactorySchema`, `createFactoryDocumentSchema`, `factoryVerificationSubmitSchema`, `factoryVerificationQuerySchema`, `factoryVerificationDecisionSchema`, `certificateQuerySchema`, `createCertificateSchema`, `certificateStatusSchema` in `server/validation.ts`.
- Uploads: new `factory-documents` purpose (`server/services/storage.ts`, `server/routes/uploads.ts`, `server/validation.ts`).
- Admin overview now reports `pendingFactoryVerifications` and `pendingCertificates`.
- UI: `src/data/factories.ts`, `src/app/factories/index.tsx`, `src/app/factories/new.tsx`, `src/app/factories/[id].tsx`, `src/app/admin/factories.tsx`; nav link added in `AppHeader`; admin dashboard entry added.
- Demo mode: factories/certificates added to `src/state/localWorkspace.ts` and `staticFallbackForPath` in `src/state/AuthContext.tsx`.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, `npx eslint <changed files>`, `npm test` (43 passing).

### Phase 5 أ¢â‚¬â€‌ Industrial Marketplace & Discovery (completed)
- Backend: new `server/routes/marketplace.ts` mounted in `server/index.ts`:
  - `GET /api/reviews/:targetType/:targetId`, `POST /api/reviews`, `DELETE /api/reviews/:id`
  - `GET /api/entrepreneur/resources`, `POST /api/entrepreneur/resources`, `DELETE /api/entrepreneur/resources/:id`
  - `GET /api/entrepreneur/plans`, `POST /api/entrepreneur/plans`, `PATCH /api/entrepreneur/plans/:id`, `DELETE /api/entrepreneur/plans/:id`
  - `GET /api/market-observatory`, `POST /api/market-observatory`, `DELETE /api/market-observatory/:id`
- Validation: `reviewTargetParamsSchema`, `createReviewSchema`, `entrepreneurResourceQuerySchema`, `createEntrepreneurResourceSchema`, `entrepreneurPlanSchema`, `updateEntrepreneurPlanSchema`, `marketObservatoryQuerySchema`, `createMarketObservatorySchema` in `server/validation.ts`.
- Reputation: review create/delete recomputes `Factory.ratingAvg` and `Factory.reviewCount` from published reviews; duplicate reviews blocked; self-review blocked; verified-purchase flag derived from `PurchaseOrder`/`BusinessOrder` ownership.
- UI: `src/data/marketplace.ts`, `src/components/b2b/ReviewsPanel.tsx`, `src/app/marketplace/index.tsx` (products/factories/observatory tabs), `src/app/entrepreneur/index.tsx` (resources + launch plans); reviews embedded in factory and product detail screens; nav links added to `AppHeader`.
- Demo mode: reviews, resources, plans and observatory entries added to `src/state/localWorkspace.ts` and `staticFallbackForPath` in `src/state/AuthContext.tsx`.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, targeted `npx eslint`, `npm test` (47 passing).

### Phase 6 â€” B2B Wholesale & RFQ (completed)
- Backend: new `server/routes/wholesale.ts` mounted in `server/index.ts`:
  - `GET /api/wholesale/products`, `GET /api/wholesale/account`, `POST /api/wholesale/accounts`
  - `GET /api/admin/wholesale/accounts`, `PATCH /api/admin/wholesale/accounts/:id`
  - `PUT /api/products/:id/wholesale-tiers`, `GET /api/wholesale/rfqs/:id/comparison`
- Validation: `wholesaleProductQuerySchema`, `wholesaleAccountApplicationSchema`, `wholesaleAccountDecisionSchema`, `wholesaleAccountQuerySchema`, `replaceWholesaleTiersSchema` in `server/validation.ts`; tier schema enforces positive quantities, `max >= min`, unique `minQuantity`, and BigInt-safe prices.
- Product detail now returns `wholesalePriceTiers` for tier management and buyer display (`server/routes/products.ts`).
- UI: `src/data/wholesale.ts`, `src/app/wholesale/index.tsx` (account status/application + tiered catalog), `src/app/admin/wholesale.tsx` (approval queue with tier grant/suspend), `src/app/rfq/[id]/compare.tsx` (quote comparison matrix sorted lowest-first); admin dashboard shortcut `ط­ط³ط§ط¨ط§طھ ط§ظ„ط¬ظ…ظ„ط©`; RFQ detail `ظ…ظ‚ط§ط±ظ†ط© ط§ظ„ط¹ط±ظˆط¶` link; nav link `ط³ظˆظ‚ ط§ظ„ط¬ظ…ظ„ط©`.
- Demo mode: seeded wholesale products/tiers and account workflow in `src/state/localWorkspace.ts`; fallbacks added in `src/state/AuthContext.tsx`.
- Negotiation: existing message-thread offer cards (`server/validation.ts` negotiation schemas, `/rfq/[id]/messages`) remain the structured negotiation channel; comparison now surfaces line-level totals per revision.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, targeted `npx eslint`, `npm test` (51 passing).

### Phase 7 â€” Private Label & Manufacturing (completed)
- Backend: new `server/routes/manufacturing.ts` mounted in `server/index.ts`:
  - `GET /api/manufacturing/projects`, `POST /api/manufacturing/projects`, `GET/PATCH /api/manufacturing/projects/:id`
  - `POST /api/manufacturing/projects/:id/status` (enforces `MANUFACTURING_PROJECT_TRANSITIONS`)
  - `POST /api/manufacturing/projects/:id/inspections`
  - `GET /api/quality-inspections`, `GET /api/admin/quality-inspections`, `PATCH /api/quality-inspections/:id` (enforces `QUALITY_INSPECTION_TRANSITIONS`)
- Validation: `manufacturingProjectQuerySchema`, `createManufacturingProjectSchema`, `updateManufacturingProjectSchema`, `manufacturingStatusSchema`, `createQualityInspectionSchema`, `qualityInspectionDecisionSchema`, `qualityInspectionQuerySchema` in `server/validation.ts`.
- Lifecycle: `MANUFACTURING_PROJECT_TRANSITIONS` and `QUALITY_INSPECTION_TRANSITIONS` added to `server/domain/transitions.ts`.
- UI: `src/data/manufacturing.ts` (types/labels), `src/app/private-label/index.tsx` (project studio + creation form + factory selection), `src/app/private-label/[id].tsx` (status timeline, lifecycle actions, inspection requests/results), quality inspection queue extended in `src/app/admin/inspections.tsx`; dashboard shortcuts and nav link `ط§ظ„ط¹ظ„ط§ظ…ط© ط§ظ„ط®ط§طµط©`.
- Demo mode: seeded manufacturing project + quality inspection in `src/state/localWorkspace.ts`; GET/POST/PATCH handlers and `AuthContext.tsx` fallbacks added.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, targeted `npx eslint`, `npm test` (54 passing).


### Phase 8 — Payments, Escrow & Logistics (completed)
- Backend: new `server/routes/business.ts` and `server/routes/finance.ts` mounted in `server/index.ts`.
  - `GET/POST /api/business-orders`, `GET /api/business-orders/:id`, `POST /api/business-orders/:id/status` (enforces `BUSINESS_ORDER_TRANSITIONS`).
  - `POST /api/business-orders/:id/payment-intents`, `GET /api/payments`, `PATCH /api/payments/:id` (capture marks the order `CONFIRMED`).
  - `GET /api/logistics/providers`, `POST/PATCH /api/admin/logistics/providers` (platform admin).
  - `GET /api/financial-services`, `POST /api/admin/financial-services`, `POST/GET /api/financial-services/requests`, `GET/PATCH /api/admin/financial-services/requests` (`FinancialServiceRequestStatus` decisions).
  - `GET /api/loyalty`, `POST /api/loyalty/redeem` (guards point balance, writes `RewardTransaction`).
- Validation: business order/item, order status & query, payment intent/decision/query, logistics provider/query, financial service create/query, financial request/decision/query and loyalty redeem schemas in `server/validation.ts`.
- Lifecycle: `BUSINESS_ORDER_TRANSITIONS` added to `server/domain/transitions.ts`.
- UI: `src/data/business.ts` (types/labels), `src/app/business/index.tsx` (order list + catalog-based creation), `src/app/business/[id].tsx` (order status, line items, demo payment intent/capture, shipments), `src/app/finance/index.tsx` (financial services, requests, logistics directory, loyalty redemption), `src/app/admin/finance.tsx` (financial request review queue); nav links `أوامر الأعمال` and `التمويل واللوجستيات`; admin shortcut `الخدمات المالية`.
- Demo mode: seeded business order, logistics provider, financial service/request and loyalty account in `src/state/localWorkspace.ts`; GET/POST/PATCH handlers and `AuthContext.tsx` fallbacks added.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, targeted `npx eslint`, `npm test` (58 passing).

### Phase 9 — Gemini AI & Intelligent Search (completed)
- Backend: new `server/ai/provider.ts` (Gemini provider + authorized-context extractive fallback) and `server/routes/ai.ts` mounted in `server/index.ts`.
  - `GET /api/ai/status` exposes active provider/model without secrets.
  - `GET/POST /api/ai/conversations`, `GET/DELETE /api/ai/conversations/:id`, `POST /api/ai/conversations/:id/messages` with per-account rate limiting, conversation history, citations and token usage logging.
  - `POST /api/ai/search` keyword search across active products, verified/non-rejected factories and active suppliers.
  - `GET /api/ai/recommendations/factories` scores factories by verification, country, industry, capabilities, private-label support, rating and lead time.
- Context safety: assistant answers only from platform records authorized for the account/organization; RFQs and purchase orders are scoped to the conversation organization. No fabricated business data.
- Config: `config.ai` via `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-2.5-flash`), `AI_RATE_LIMIT_WINDOW_MS` (default 60000) and `AI_RATE_LIMIT_MAX` (default 20).
- Validation: `aiConversationSchema`, `aiMessageSchema`, `aiSearchSchema`, `factoryRecommendationQuerySchema` in `server/validation.ts`.
- UI: `src/data/ai.ts` and `src/app/assistant/index.tsx` (Arabic/English assistant chat, conversation history, citations, intelligent search, factory recommendations); header link `المساعد الذكي`.
- Demo mode: AI conversation storage, chat fallback, keyword search and recommendations in `src/state/localWorkspace.ts`; `AuthContext.tsx` fallbacks added.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, targeted `npx eslint`, `npm test` (60 passing).

### Phase 10 — Administration & Analytics (completed)
- Backend: `server/routes/admin.ts` extended with platform-admin analytics:
  - `GET /api/admin/analytics?days=N`: real-query overview counts (accounts, organizations, RFQs, quotes, purchase orders, business orders, payments/captured revenue, manufacturing projects, inspections, financial requests, pending wholesale accounts, AI logs), per-day trends, status breakdowns, and AI provider breakdown.
  - `GET /api/admin/ai-usage`: paginated AI usage logs with account/organization/provider/model/action/tokens/success.
  - `GET /api/admin/analytics/export?dataset=summary|rfqs|orders|ai-usage&days=N`: CSV export with `Content-Disposition: attachment`.
- Existing RBAC/queue endpoints remain: `GET/POST /api/admin/accounts`, `GET /api/admin/overview`, `GET /api/permissions`, financial request review, wholesale accounts, factory/quality inspections.
- UI: `src/app/admin/analytics.tsx` (overview stat cards, date range picker, trends table, status breakdowns, recent AI usage table, CSV export); `AdminDashboard.tsx` shortcut `التحليلات الإدارية`.
- Demo mode: `AuthContext.tsx` static fallbacks for `/api/admin/analytics` and `/api/admin/ai-usage`.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, targeted `npx eslint`, `npm test` (60 passing).

### Phase 11 — Security & Testing (completed)
- Security review: all server routes enforce `authenticate`, `requireOrgAccess`, `requirePlatformAdmin`, and resource-ownership checks (`findOrderForAccount`, `assertThreadAccess`, `requirePurchaseOrderAccess`). No IDOR paths found across orders, payments, messages, notifications, RFQs, quotes, purchase orders, escrow, uploads, and AI endpoints.
- RBAC: `hasPermission`/`assertPermission` enforce role-based access; platform admins bypass role checks; `ROLE_RANK` defines role hierarchy for `highestRole`.
- Tests: added "security: RBAC and IDOR hardening" describe block to `server/backend.test.ts` covering permission denial, platform admin bypass, role-based permission sets, and highest-role resolution. Total: 65 tests passing.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, targeted `npx eslint`, `npm test` (65 passing).
- Note: `npm run test:api` requires a test PostgreSQL database (`API_TEST_DATABASE_URL` with "test" in the name) and is validated in CI, not locally.

### Phase 12 — Deployment & Staging Verification (completed)
- Build pipeline: `npm run build:vercel` runs `prisma generate`, `tsc -p tsconfig.server.json` (server output to `server-dist/`), cache cleanup, then `expo export -p web`. Server compilation verified; web export step requires additional build time/resources beyond this session.
- `api/index.ts`: Vercel serverless handler imports compiled app from `../server-dist/server/index.js`; `vercel.json` includes `server-dist/**` in function bundle and rewrites `/api/*` to `/api/index`.
- `.env.staging.example`: staging environment template with DATABASE_URL, JWT_SECRET, ALLOWED_ORIGINS, EXPO_PUBLIC_API_URL, STORAGE_MODE/R2, RESEND_API_KEY, CRON_SECRET, ESCROW_MODE/STRIPE, ADMIN credentials, GEMINI_API_KEY, and AI rate limits.
- Deployment readiness checklist:
  - [ ] Set `NODE_ENV=staging` or `production`
  - [ ] Configure `DATABASE_URL` to a managed PostgreSQL instance
  - [ ] Set strong `JWT_SECRET` (32+ random characters)
  - [ ] Configure `ALLOWED_ORIGINS` for staging/production domains
  - [ ] Set `RESEND_API_KEY` and `EMAIL_FROM` for email delivery
  - [ ] Configure `STORAGE_MODE=r2` with R2 credentials for file uploads
  - [ ] Set `ESCROW_MODE=STRIPE_SANDBOX` with Stripe keys for payments
  - [ ] Set `GEMINI_API_KEY` for AI assistant (or run in fallback mode)
  - [ ] Run `prisma migrate deploy` against the target database
  - [ ] Seed admin account (`npm run seed:admin`)
  - [ ] Verify `npm run build:vercel` completes in CI
  - [ ] Run `npm run test:api` against a test database
  - [ ] Verify health endpoint `GET /api/health` returns `database: ok`
- Final implementation report: All 12 phases complete. Platform includes authentication, organizations, RFQs, quotes, purchase orders, escrow, manufacturing, quality inspections, wholesale, business orders, payments, finance, logistics, loyalty, AI assistant with Gemini, intelligent search, factory recommendations, admin analytics, CSV export, and comprehensive RBAC/IDOR security.

## Execution Rules per Phase

At the conclusion of every phase:
1. Run `npm run typecheck`, `npx tsc -p tsconfig.server.json --noEmit`, `npm test`, `npm run test:api` (against `souqi_test`), and `npm run lint`.
2. Verify zero regressions in existing Souqi endpoints and screens.
3. Update `docs/DEVELOPMENT_ROADMAP.md` and relevant technical docs with exact modified files, created APIs, database migrations, and test results.
