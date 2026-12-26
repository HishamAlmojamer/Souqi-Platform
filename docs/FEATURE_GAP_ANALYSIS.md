# Safeer Platform — Feature Gap Analysis

**Comparison Baseline:** Current repository vs. 30 Target Modules, 14 User Roles, Gemini AI Integration, Bilingual Arabic RTL + English LTR Enterprise UI, and MasnaaConnect-inspired Industrial/Wholesale Commerce Scope.

---

## Verification Update — 2026-12-16

The matrix below is the original pre-implementation baseline. It is kept for traceability, but several rows are now stale: Phases 4–10 in [`DEVELOPMENT_ROADMAP.md`](./DEVELOPMENT_ROADMAP.md) added real routes and screens for wholesale, private label, finance, entrepreneur center, Gemini AI, intelligent search, factory recommendations, market observatory and reviews; Phase 13 added the loyalty screen and admin earn endpoint; Phase 14 completed navigation/i18n hardening; Phase 15 added `/api/v1/*` aliases, integration status reporting, a themed 404 screen and EAS build profiles. The remaining verified gap is a true real-time messaging transport: negotiation currently uses REST with short polling (8s threads, 4s messages) and no WebSocket/SSE. External escrow, logistics, R2, Resend and Gemini integrations remain documented demo/sandbox/directory workflows unless provider credentials and webhook verification are configured; `GET /api/integrations/status` reports the active mode.

## 1. Module-by-Module Gap Matrix (30 Target Modules — historical baseline)

| # | Target Module | Current State in Repo | Gap & Required Implementation |
|---|---|---|---|
| 1 | **Factory Management** | Partial (`SupplierProfile` with basic fields) | Add dedicated `Factory` model (lines, floor area, capacity, OEM/ODM, locations, capabilities, license) + CRUD APIs & Factory Dashboard |
| 2 | **Industrial Marketplace** | Partial (`Product` + `Supplier` listing) | Unify public/authenticated Industrial Marketplace discovery across factories, products, wholesale offers, and industries |
| 3 | **B2B Wholesale** | Missing | Add `WholesaleAccount`, tiered MOQ/volume pricing (`WholesalePriceTier`), bulk cart/order flow, and Wholesale portal |
| 4 | **Supplier Management** | Existing (`suppliers.ts`, `organizations.ts`) | Extend with rich supplier profiles, factory links, capabilities catalog, and multi-role org management |
| 5 | **Factory Verification** | Partial (single `verificationStatus` enum on `SupplierProfile`) | Add `FactoryVerification` & `FactoryDocument` models, checklist/reviewer workflow, expiry tracking, and verification badges |
| 6 | **Product Manufacturing** | Partial (`Product`, `PurchaseOrder`, `ProductionMilestone`) | Extend with `ManufacturingProject`, BOM/spec templates, capacity matching, and production calendar |
| 7 | **Private Label** | Missing (only `Rfq.brandingRequirements` text) | Add `PrivateLabel` / OEM-ODM workflow (`ManufacturingProject` with `projectType = PRIVATE_LABEL`, packaging/branding specs, artwork attachments) |
| 8 | **Request for Quotation (RFQ)** | Existing (`rfqs.ts`, `/rfq/*`) | Fix post-mutation check & attachment org bug; add Private Label & Wholesale RFQ modes and AI-assisted RFQ drafting |
| 9 | **Quotation Management** | Existing (`quotes.ts`) | Fix quote revision bug (`invitation.status` check); add side-by-side comparison matrix UI, setup cost, and negotiation link |
| 10 | **Business Negotiations** | Partial (`MessageThread` + `offerJson`) | Add structured negotiation offer accept/counter/reject actions and convert accepted offer to quote/order |
| 11 | **Manufacturing Orders** | Partial (`PurchaseOrder`, `Sample`, `ProductionMilestone`) | Extend POs with `ManufacturingProject` milestones, change requests, and manufacturing order console |
| 12 | **Advanced Order Management** | Partial (`PurchaseOrder` only for RFQs) | Add `BusinessOrder` supporting `B2C_RETAIL`, `B2B_WHOLESALE`, `MANUFACTURING`, and `PRIVATE_LABEL` orders with line items & status timeline |
| 13 | **Payment Management** | Partial (Demo `EscrowHold` only; `STRIPE_SECRET_KEY` unused) | Add `PaymentTransaction` model, payment provider abstraction (Stripe Sandbox + Demo/Manual bank transfer), checkout intent & verified webhook |
| 14 | **Escrow Provider Integration** | Partial (`EscrowHold` in `DEMO` mode) | Fix party/role permissions, support provider abstraction (`DEMO` / `STRIPE_ESCROW` / manual), keep clear `DEMO`/sandbox labeling |
| 15 | **Logistics Management** | Partial (`Shipment` on PO) | Add `LogisticsProvider` profiles, shipping quotes/rates, customs/incoterm metadata, and Logistics Provider dashboard |
| 16 | **Shipment Tracking** | Partial (`Shipment` + `ShipmentEvent`) | Link `Shipment` to both `PurchaseOrder` and `BusinessOrder`; add carrier webhook/adapter interface & public/party tracking timeline |
| 17 | **Quality Inspection** | Partial (`InspectionReport` on Supplier) | Link `Inspection` to `PurchaseOrder`, `Factory`, `ManufacturingProject`; add `Quality Inspector` role queue & inspection checklists |
| 18 | **Certification Management** | Partial (`certifications: String[]` on `Product`) | Add `Certificate` model (ISO, SASO, SFDA, Halal, CE, etc.) with issuer, certificate number, document key, expiry alerts, admin verification |
| 19 | **Financial Services Directory** | Missing | Add `FinancialService` directory & `FinancialServiceRequest` workflow (supply-chain finance, LC, trade credit partners — explicitly non-live advisory/request workflow) |
| 20 | **Entrepreneur Center** | Missing | Add `EntrepreneurResource` / `EntrepreneurLaunchpad` (guides, cost calculators, Private Label launch checklist, readiness assessments) |
| 21 | **Gemini AI Assistant** | Missing | Integrate `@google/genai` or Gemini REST API securely on backend with provider abstraction, rate limiting, `AiConversation`/`AiMessage` history, token tracking, AR/EN grounded assistant |
| 22 | **Intelligent Product Search** | Missing (basic SQL `ILIKE` only) | Add semantic/intent-aware search service combining PostgreSQL filtering + Gemini query expansion/ranking with explainable reasons |
| 23 | **Factory Recommendation Engine** | Missing (spec'd in `docs/b2b-manufacturing-platform.md` §6.1) | Implement deterministic eligibility filter + explainable weighted scorer (`capability`, `capacity`, `MOQ`, `leadTime`, `geography`, `verifiedQuality`) + AI summary |
| 24 | **Market Observatory** | Missing | Add `MarketObservatory` analytics backed by real platform aggregations (demand by industry, lead-time trends, quote benchmarks, verified factory index) |
| 25 | **Rewards and Loyalty** | Implemented (`LoyaltyAccount`, `RewardTransaction`, `/api/loyalty*`, `/rewards`) | Admin award endpoint `POST /api/admin/loyalty/earn` now records idempotent `EARNED` entries, recalculates tier, writes audit events, and exposes an admin UI. Automatic accrual from completed orders/reviews remains a future hook. |
| 26 | **Real-time Messaging** | Partial (polling every 4–8s in `messages.ts`) | Enhance polling/SSE-compatible incremental sync (`after` cursor), unread badges, offer actions, and thread attachment/context linking |
| 27 | **Notification Center** | Existing (`notifications.ts`, `/notifications`) | Add notification preferences, deep links for all new modules, and Outbox handlers for new domain events |
| 28 | **Reviews and Reputation** | Missing | Add `Review` model (verified-transaction-gated ratings for factories, products, logistics, quality) with aggregated reputation scores |
| 29 | **Advanced Admin Dashboard** | Partial (9 tabs in `AdminDashboard.tsx`) | Extend with Factory Verification review, Wholesale approvals, Financial Requests, Certificates, AI usage/quotas, Support tickets, Market/Observatory config |
| 30 | **Analytics and Reporting** | Partial (basic counts in `/admin/overview`) | Add real DB-aggregated time-series & funnel metrics (RFQ->Quote->PO conversion, GMV, inspection pass rate, AI token usage) + CSV export |

---

## 2. Cross-Cutting Gaps

1. **Roles (Step 5):** Need all 14 roles modeled cleanly across platform-level roles (`Super Admin`, `Administrator`, `Support Agent`, `Quality Inspector`, `Logistics Provider`) and organization/business roles (`Customer`, `Trader`, `Wholesaler`, `Factory Owner`, `Factory Manager`, `Supplier`, `Manufacturer`, `Importer`, `Exporter`) while keeping existing `BUYER`/`SUPPLIER` & `OWNER`/`ADMIN`/`MEMBER`/`QUALITY` backward-compatible.
2. **Bilingual AR (RTL) + EN (LTR) (Step 8):** Current frontend hardcodes Arabic strings and `writingDirection: 'rtl'`. Need a clean i18n context (`ar` default RTL, `en` LTR toggle) across shared shell, navigation, and new/upgraded screens.
3. ~~**API Versioning & Modularity (Step 10)**~~ — **Resolved in Phase 15**: all domain routers are mounted at both `/api/v1/*` and `/api/*` by `mountApiRoutes()` in `server/index.ts`.
4. **Testing & CI (Step 11):** Fix `api.test.ts` failure on `/uploads/config`, add comprehensive unit + HTTP integration tests for all new modules, and verify `expo export -p web` + Vercel handler compatibility.
