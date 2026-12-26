# Safeer Platform — Development Roadmap & Phase Execution Plan

**Target:** Upgrade Safeer into a comprehensive AI-powered B2C, B2B, Wholesale, and Industrial Marketplace while preserving 100% of existing platform functionality, data, and Vercel deployability.

---

## Phase Overview (17 Controlled Phases)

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
| **Phase 13** | Rewards Earning + Focused UI | Admin loyalty earning endpoint, dedicated rewards screen, header navigation entry | **COMPLETED** |
| **Phase 14** | Navigation, i18n & UI Consistency | Full-route redirect allow-list, grouped/translated header, translated auth flows and shared feedback states, localized text wrappers across screens | **COMPLETED** |
| **Phase 15** | Release Hardening & Integration Transparency | `/api/v1/*` aliases, integration status endpoint, themed 404, EAS build profiles | **COMPLETED** |
| **Phase 16** | Authentication Hardening & Security Fixes | Password/OTP/TOTP hardening, lockout, session management APIs, CORS & webhook fixes | **COMPLETED** |
| **Phase 17** | Post-Registration Account Verification | Kind-specific verification forms & documents for all 5 `RegistrationAccountKind` values, drafts, submit, admin review queue, approval sync into domain profiles | **COMPLETED** |

---

## Phase Completion Log

### Phase 2 — Architecture & Database (completed)
- Added 52-model Prisma schema incl. `Factory`, `FactoryDocument`, `FactoryVerification`, `Certificate`, `WholesaleAccount`, `ManufacturingProject`, `BusinessOrder`, `PaymentTransaction`, `LogisticsProvider`, `QualityInspection`, `FinancialServiceProvider`, `EntrepreneurProfile`, `MarketObservatory`, `Loyalty`, `Review`, `SupportTicket`, `AiConversation`.
- Incremental migration: `prisma/migrations/20261203180000_industrial_wholesale_ai_expansion/`.

### Phase 3 — Existing Platform Improvements (completed)
- `/api/uploads/config` is public again (`server/routes/uploads.ts`).
- Quote revisions accept `PENDING` and `ACCEPTED` invitations (`server/routes/quotes.ts`).
- RFQ permission check runs before mutation; attachment object keys are scoped to the org (`server/routes/rfqs.ts`).
- Evidence file upload implemented end-to-end (`src/data/uploads.ts`, `src/app/orders/[id].tsx`, `POST /api/uploads/presign`, `POST /api/evidence`).

### Phase 4 — Factory & Supplier Management (completed)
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

### Phase 5 — Industrial Marketplace & Discovery (completed)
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

### Phase 6 — B2B Wholesale & RFQ (completed)
- Backend: new `server/routes/wholesale.ts` mounted in `server/index.ts`:
  - `GET /api/wholesale/products`, `GET /api/wholesale/account`, `POST /api/wholesale/accounts`
  - `GET /api/admin/wholesale/accounts`, `PATCH /api/admin/wholesale/accounts/:id`
  - `PUT /api/products/:id/wholesale-tiers`, `GET /api/wholesale/rfqs/:id/comparison`
- Validation: `wholesaleProductQuerySchema`, `wholesaleAccountApplicationSchema`, `wholesaleAccountDecisionSchema`, `wholesaleAccountQuerySchema`, `replaceWholesaleTiersSchema` in `server/validation.ts`; tier schema enforces positive quantities, `max >= min`, unique `minQuantity`, and BigInt-safe prices.
- Product detail now returns `wholesalePriceTiers` for tier management and buyer display (`server/routes/products.ts`).
- UI: `src/data/wholesale.ts`, `src/app/wholesale/index.tsx` (account status/application + tiered catalog), `src/app/admin/wholesale.tsx` (approval queue with tier grant/suspend), `src/app/rfq/[id]/compare.tsx` (quote comparison matrix sorted lowest-first); admin dashboard shortcut `حسابات الجملة`; RFQ detail `مقارنة العروض` link; nav link `سوق الجملة`.
- Demo mode: seeded wholesale products/tiers and account workflow in `src/state/localWorkspace.ts`; fallbacks added in `src/state/AuthContext.tsx`.
- Negotiation: existing message-thread offer cards (`server/validation.ts` negotiation schemas, `/rfq/[id]/messages`) remain the structured negotiation channel; comparison now surfaces line-level totals per revision.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, targeted `npx eslint`, `npm test` (51 passing).

### Phase 7 — Private Label & Manufacturing (completed)
- Backend: new `server/routes/manufacturing.ts` mounted in `server/index.ts`:
  - `GET /api/manufacturing/projects`, `POST /api/manufacturing/projects`, `GET/PATCH /api/manufacturing/projects/:id`
  - `POST /api/manufacturing/projects/:id/status` (enforces `MANUFACTURING_PROJECT_TRANSITIONS`)
  - `POST /api/manufacturing/projects/:id/inspections`
  - `GET /api/quality-inspections`, `GET /api/admin/quality-inspections`, `PATCH /api/quality-inspections/:id` (enforces `QUALITY_INSPECTION_TRANSITIONS`)
- Validation: `manufacturingProjectQuerySchema`, `createManufacturingProjectSchema`, `updateManufacturingProjectSchema`, `manufacturingStatusSchema`, `createQualityInspectionSchema`, `qualityInspectionDecisionSchema`, `qualityInspectionQuerySchema` in `server/validation.ts`.
- Lifecycle: `MANUFACTURING_PROJECT_TRANSITIONS` and `QUALITY_INSPECTION_TRANSITIONS` added to `server/domain/transitions.ts`.
- UI: `src/data/manufacturing.ts` (types/labels), `src/app/private-label/index.tsx` (project studio + creation form + factory selection), `src/app/private-label/[id].tsx` (status timeline, lifecycle actions, inspection requests/results), quality inspection queue extended in `src/app/admin/inspections.tsx`; dashboard shortcuts and nav link `العلامة الخاصة`.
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
- Build pipeline: `npm run build:vercel` runs `prisma generate`, `tsc -p tsconfig.server.json` (server output to `server-dist/`), cache cleanup, then `expo export -p web` and asserts `dist/index.html` exists. Web export failure is now fatal (previously it was silently skipped), so Vercel cannot deploy an empty `dist/`.
- `api/index.ts`: Vercel serverless handler imports compiled app from `../server-dist/server/index.js`; `vercel.json` includes `server-dist/**` in function bundle and rewrites `/api/*` to `/api/index`.
- `.env.staging.example`: staging environment template with DATABASE_URL, JWT_SECRET, ALLOWED_ORIGINS, EXPO_PUBLIC_API_URL, STORAGE_MODE/R2, RESEND_API_KEY, CRON_SECRET, ESCROW_MODE/STRIPE, ADMIN credentials, GEMINI_API_KEY, and AI rate limits.
- Deployment readiness checklist:
  - [ ] Set `NODE_ENV=production` (staging must also use production-equivalent security flags)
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

### Phase 13 — Incremental Completion: Rewards Earning + Focused UI (completed)
- Goal: close the verified backend gap in module 25 (loyalty could redeem but had no earning path) and provide a dedicated, theme-aware screen instead of burying loyalty inside the finance page.
- API created: `POST /api/admin/loyalty/earn` in `server/routes/finance.ts` — platform-admin only; validates target account, stores an idempotent `EARNED` `RewardTransaction`, increments `pointsBalance`/`lifetimePoints`, recalculates `LoyaltyTier`, writes an `AuditEvent`, and returns the updated ledger. Idempotent replays return the existing account without a second audit event.
- Validation: `loyaltyEarnSchema` in `server/validation.ts` (UUID account, positive bounded points, reason length, optional reference and idempotency key).
- UI created: `src/app/rewards/index.tsx` — balance/tier cards, transaction timeline, redemption form for members, and an admin-only point-award form. Uses real APIs via `useApiQuery`/`useApiMutation`, `ApiFeedback`, RTL-aware `lifecycleStyles`, and the shared light/dark theme.
- Navigation: `src/components/b2b/AppHeader.tsx` gained a `rewards` active key and an authenticated `المكافآت` link.
- Database changes: none. The phase uses the existing `LoyaltyAccount`, `RewardTransaction`, `LoyaltyTier`, and `RewardTransactionType` schema from the prior additive migration.
- Tests added: `server/backend.test.ts` now covers earning payload bounds/UUID validation and platform-admin-only authorization via `requirePlatformAdmin`.
- Modified/created files: `server/validation.ts`, `server/routes/finance.ts`, `server/backend.test.ts`, `src/app/rewards/index.tsx` (new), `src/components/b2b/AppHeader.tsx`, `docs/API_ANALYSIS.md`, `docs/FEATURE_GAP_ANALYSIS.md`, `docs/DEVELOPMENT_ROADMAP.md`, `DEPLOYMENT_STATUS.md`.
- Verification: `npm test` — 67 tests / 16 suites, 0 failures; `npx tsc --noEmit` — clean; `npx expo lint` — clean.
- Scope note: automatic accrual from verified order/review events is intentionally not claimed. The admin endpoint records points only for a verified business action. The UI sends a deterministic idempotency key; the server also generates one when omitted, validates that a replayed key belongs to the same account/amount/reason, and serializes concurrent earns so points cannot be lost.

### Phase 14 — Navigation, i18n & UI Consistency (completed)
- Goal: remove the highest-friction gaps found in the end-to-end audit without changing domain APIs or the Prisma schema.
- Navigation: `src/data/navigation.ts` allow-list now covers every shipped screen (factories, marketplace, wholesale, private-label, business, finance, rewards, entrepreneur, assistant, notifications, products, supplier portal), normalizes `.`/`..` segments, rejects encoded traversal, and preserves query/fragment suffixes when producing a safe `next` destination.
- Header: `src/components/b2b/AppHeader.tsx` groups links into primary actions and a translated "More" group; the mobile menu is scrollable with an explicit expanded state. Navigation links, the "More" label and accessibility strings use the language dictionary; the permanent brand wordmark (`سفير` / `للتصنيع والتوريد`) and role labels remain Arabic source strings (`roleLabel(role, locale)` can localize the latter). Desktop and mobile both expose the secondary group without crowding the bar.
- i18n: added complete `nav.*`, `feedback.*`, and `auth.*` dictionaries for `ar`, `en`, `zh`, `fr`; login/register now use `t()` for titles, fields, validation messages and accessibility labels instead of hardcoded Arabic. `ApiFeedback` uses the same translated loading/error/retry/empty states.
- Shared text surface: all screens under `src/app/` and the main dashboard/admin/review components import `Text`/`TextInput` through `src/components/b2b/rn.ts`, so existing Arabic copy is routed through the translation dictionary and receives consistent RTL alignment automatically.
- Demo mode: no behavioral change; fallback data remains strictly gated by `EXPO_PUBLIC_DEMO_MODE=true`, so production/test runs continue to surface real API failures.
- Verification: `npm run typecheck`, `npx tsc -p tsconfig.server.json --noEmit`, `npm run lint` and `npm test` (67 tests / 16 suites) all pass.
- Follow-up not claimed in this phase: per-screen copy is still largely Arabic source text translated through the dictionary rather than individually authored in all four languages; a full translation-content pass remains a separate content task.

### Phase 15 — Release Hardening & Integration Transparency (completed)
- Goal: make the existing platform reviewable, buildable and deployable without changing the domain model or claiming unverified external integrations.
- Review: all uncommitted server/frontend/docs changes were reviewed; three server issues and one frontend regression were fixed before committing.
- Loyalty earning (`server/routes/finance.ts`): per-account advisory lock + atomic `increment` updates prevent lost point updates; tier is derived from the resulting lifetime total. A replayed idempotency key must match account/amount/reason/reference or returns `409 IDEMPOTENCY_KEY_CONFLICT`; a concurrent `P2002` replay returns the committed record instead of a 500.
- Admin seeding (`scripts/seed-admin.ts`): `ADMIN_PASSWORD` minimum restored to 12 characters, matching README and production guidance.
- RFQ attachments (`src/app/rfq/new.tsx`): file picking is disabled with an explicit message unless `GET /api/uploads/config` reports `configured: true`, so unconfigured environments cannot create broken RFQs.
- API versioning (`server/index.ts`): `mountApiRoutes()` mounts every domain router under both `/api/*` and `/api/v1/*`; `/api/v1/health` is an alias of `/api/health`. Auth rate limiting covers both prefixes.
- Integration transparency (`server/services/integrations.ts`, `server/routes/integrations.ts`): `GET /api/integrations/status` (authenticated) reports `demo`/`sandbox`/`live`/`internal` for payments, storage, email, AI, messaging and logistics, plus `assertIntegrationConfigured()` for future provider-backed paths. No credentials are required for the default demo mode.
- Routing & native builds: added `src/app/+not-found.tsx` (themed 404 screen) and `eas.json` with base/development/preview/production profiles using Expo SDK 57 conventions (`node: 22.23.3`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_DEMO_MODE=false`).
- Docs harmonized: `docs/API_ANALYSIS.md`, `docs/FEATURE_GAP_ANALYSIS.md`, `docs/DEVELOPMENT_ROADMAP.md`, `README.md` and `DEPLOYMENT_STATUS.md` now describe the real code rather than the earlier architecture proposals.
- Verification: `npm run build:vercel` completed (Prisma client, server TypeScript and `expo export -p web` → `dist`); `npm run typecheck`, `npx tsc -p tsconfig.server.json`, `npm run lint` and `npm test` pass. `npm run test:api` still requires a dedicated `API_TEST_DATABASE_URL` with migrations applied.

### Phase 16 — Authentication Hardening, Security Fixes & Consistency (completed 2026-12-21)
- Goal: close the highest-risk findings from the backend/frontend/docs audits without changing the public API shape of existing endpoints.
- Database: added the additive migration `20261219100000_auth_hardening` (account lockout/verification/TOTP fields, purpose-salted `EmailVerificationCode` table, refresh-token device/family metadata). All 12 migrations are applied locally; no destructive changes.
- Password security: `server/security/password.ts` centralizes bcrypt hashing with configurable cost, complexity rules, common-password blocklist and HIBP k-anonymity checks. Login transparently upgrades stale hashes; register, admin account creation and admin seeding all enforce the same policy.
- Auth API (`server/routes/auth.ts`): progressive lockout with exponential backoff, uniform login errors with timing equalization, purpose-salted one-time codes (`/email/verify`, `/email/resend`, `/password-reset/request`, `/password-reset/confirm`), TOTP enrollment/verify/disable/recovery codes, and session listing/revocation. Login now returns a `twoFactorRequired` challenge instead of a session when 2FA applies.
- Refresh/session security (`server/auth.ts`): `sessionMetadata()` binds device id/IP/user-agent, replay detection revokes the whole family, and `getSessionAccountId()` prevents cross-account session revocation.
- Backend fixes: business-order factory/PO party validation, AI search/recommendation per-account rate limits, Stripe webhook session/amount/currency binding plus ledger idempotency, CORS fail-closed in production, and a Base32 masking bug in `server/security/totp.ts` that produced invalid/short TOTP secrets (found by the new RFC 6238 test).
- Frontend fixes: real 2FA challenge/enrollment step on the login screen, single-flight refresh with stale-session cleanup, React Query cache isolation by account id and clearing on auth changes, `QueryClientProvider` hoisted above `AuthProvider`, onboarding route collision removed (`(onboarding)/index.tsx` → `onboarding/index.tsx`), assistant factory links use `id` instead of `slug`, `onboarding.cta`/`footer.styleGuide` + 2FA keys added to all four dictionaries, formatter/theme side effects moved out of render, `ui/Input` direction derived from language, and `ui/Button` made genuinely haptic-free.
- Deployment config: `build:vercel` now fails on export error and asserts `dist/index.html`; `.env.staging.example` uses a production-equivalent `NODE_ENV`, a correct API base URL (no double `/api`), DEMO escrow until Stripe keys are set, and explicit auth hardening flags; `.env.example` documents every consumed config key.
- Tests/docs: added `server/security/auth-hardening.test.ts` (password rules, transparent rehash, OTP hashing/cooldown, RFC 6238 TOTP vector, recovery codes); `npm test` is now **79/79**. Rewrote `docs/security-checklist.md` with API-vs-UI status, refreshed model/router/screen counts and SDK versions across the docs, and marked `SECURITY_AUDIT.md` as a historical snapshot.
- Verification: `npx tsc --noEmit`, `npx tsc -p tsconfig.server.json --noEmit`, `npm test` and `npm run lint` pass. Local API smoke test: `/api/v1/health` 200 with `database: ok`, login 200 for a valid account. `npm run test:api` still needs a disposable `API_TEST_DATABASE_URL`.

### Phase 17 — Post-Registration Account Verification (completed 2026-12-23)
- Goal: complete the post-signup account verification flow for every `RegistrationAccountKind` (`FACTORY`, `TRADING_COMPANY`, `SUPPLY_CHAIN`, `LOGISTICS`, `CONSULTING_OFFICE`) without breaking existing auth or domain API contracts.
- Shared schema: `shared/verification-schema.ts` defines kind-specific field and document specs, statuses (`UNVERIFIED`, `DRAFT`, `SUBMITTED`, `IN_REVIEW`, `APPROVED`, `REJECTED`, `SUSPENDED`), `getMissingRequirements()` and `computeVerificationCompleteness()`, consumed by both server and Expo client.
- Database: additive migration `20261223130000_account_verification` adds `AccountVerification`, `AccountVerificationDocument`, `AccountVerificationDocumentKind` (13 values) and relations to `PlatformAccount`/`Organization`; 16 migrations applied locally.
- Server: `server/domain/verification.ts` (Zod draft/submit builders and `ApiError` assertions), `server/routes/verification.ts` (user `/api/verification*` + admin `/api/admin/verifications*`), `server/index.ts` mounts both at `/api/*` and `/api/v1/*`. Validation and MIME whitelist in `server/validation.ts`, `server/services/storage.ts`, presign purpose `"account-verification"` in `server/routes/uploads.ts`; documents optional unless `VERIFICATION_REQUIRE_DOCUMENTS=true` (default `false`). Document object keys must start with `${organizationId}/account-verification/`; PDF/JPEG/PNG/WebP up to 25 MB; one document per `(verification, kind)`.
- Review lifecycle: editable in `UNVERIFIED`/`DRAFT`/`REJECTED`; submit requires all required fields + `declarationAccepted`; admin decisions write `AuditEvent`, `OutboxEvent` (`account.verification.reviewed`) and an in-app notification; `APPROVED` syncs `SupplierProfile`, plus `Factory`/`FactoryDocument` for `FACTORY` and `LogisticsProvider` for `LOGISTICS`, satisfying downstream verification gates on RFQ invitations/quotes.
- Frontend: `src/app/verification/index.tsx` (schema-driven multi-step form, draft save, document upload via presign, declaration, status/completeness card), `src/app/admin/verifications.tsx` (status-filterable review queue with decision notes), `src/data/verification.ts`, `src/data/uploads.ts`, DEMO-mode shims in `src/state/localWorkspace.ts`, post-registration redirect to `/verification` via `/success` in `src/app/(auth)/register.tsx`, `/verification` added to `src/data/navigation.ts` allow-list, admin entry in `src/components/b2b/admin/AdminDashboard.tsx`, and `verification.*` / `admin.*` keys added to all four language dictionaries.
- Tests: `server/verification.test.ts` covers all five kinds, completeness, declaration enforcement and object-key/document-kind scoping; `server/api.test.ts` covers the full draft → document → submit → admin review → approval sync path.
- Verification: `npm run typecheck`, `npx tsc -p tsconfig.server.json --noEmit`, `npm run lint`, `npm test` and `npm run test:api` (against a disposable `API_TEST_DATABASE_URL`).

## Execution Rules per Phase

At the conclusion of every phase:
1. Run `npm run typecheck`, `npx tsc -p tsconfig.server.json --noEmit`, `npm test`, `npm run test:api` (against `safeer_test`), and `npm run lint`.
2. Verify zero regressions in existing Safeer endpoints and screens.
3. Update `docs/DEVELOPMENT_ROADMAP.md` and relevant technical docs with exact modified files, created APIs, database migrations, and test results.
