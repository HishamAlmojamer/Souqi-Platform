# Souqi Platform — Current Project Audit

**Audit Date:** 2026-12-03  
**Repository:** `https://github.com/HishamAlmojamer/Souqi-Platform.git`  
**Base Commit:** `d714fab` (`Fix Vercel API handler runtime compatibility`) + local working tree enhancements  
**Production Reference:** `https://souqi-platform-8imq.vercel.app/` (`.env.production` configures `EXPO_PUBLIC_API_URL=https://souqi-platform.vercel.app`)

---

## 1. Executive Summary

Souqi (`souqi` v1.0.3 in `package.json`) is an Arabic-first RTL Expo/React Native + Express + PostgreSQL/Prisma B2B sourcing and contract-manufacturing platform. Contrary to early architectural proposals (`docs/b2b-manufacturing-platform.md` and `docs/souqi-platform-development-plan.md`), the repository already implements a substantial multi-organization B2B backend (`server/`) and a multi-screen Expo Router frontend (`src/app/`), backed by 30 Prisma models across 8 applied migrations (`prisma/migrations/`).

The workspace also contains active uncommitted hardening changes on top of `d714fab`:
- Removal of legacy in-memory/mock backend (`server/memory-api.ts`) and legacy Zustand demo store (`src/state/useB2bDemoStore.ts`).
- Addition of transactional outbox worker & cron endpoint (`server/services/outbox.ts`, `server/routes/jobs.ts`), Resend/console email delivery (`server/services/email.ts`), Cloudflare R2 presigned object storage (`server/services/storage.ts`, `server/routes/uploads.ts`), purchase-order party access helper (`server/access.ts`), migration `20261203120000_outbox_retries`, CI workflow (`.github/workflows/ci.yml`), and HTTP API integration tests (`server/api.test.ts`, `server/storage.test.ts`).

---

## 2. Repository Directory & File Inventory

| Path | Purpose | Evidence / Key Files |
|---|---|---|
| `src/app/` | Expo Router file-based screens (23 route files) | `_layout.tsx`, `index.tsx`, `(auth)/login.tsx`, `(auth)/register.tsx`, `dashboard/index.tsx`, `workspace/index.tsx`, `admin/index.tsx`, `admin/inspections.tsx`, `rfq/new.tsx`, `rfq/[id].tsx`, `rfq/[id]/edit.tsx`, `rfq/[id]/messages.tsx`, `orders/index.tsx`, `orders/[id].tsx`, `orders/[id]/escrow.tsx`, `production/index.tsx`, `products/index.tsx`, `products/[id].tsx`, `suppliers/index.tsx`, `suppliers/[id].tsx`, `supplier/index.tsx`, `supplier/rfqs/[id].tsx`, `notifications/index.tsx` |
| `src/components/b2b/` | Design system, navigation header, dashboards, motion primitives | `AppHeader.tsx`, `AuthLayout.tsx`, `BrandMark.tsx`, `RoleDashboard.tsx`, `StatusPill.tsx`, `ApiFeedback.tsx`, `palette.ts`, `typography.ts`, `responsive.ts`, `motion.tsx`, `lifecycleStyles.ts`, `admin/AdminDashboard.tsx` |
| `src/state/` | Client authentication, permissions, offline demo fallback | `AuthContext.tsx`, `permissions.ts`, `localWorkspace.ts` |
| `src/data/` | React Query hooks, formatters, navigation guards, demo seed data | `api.ts`, `navigation.ts`, `b2bDemo.ts` |
| `src/hooks/` | Aggregated overview data hook | `usePlatformOverview.ts` |
| `server/` | Express 5 TypeScript REST API & domain logic | `index.ts`, `config.ts`, `db.ts`, `auth.ts`, `access.ts`, `http.ts`, `validation.ts` |
| `server/domain/` | Permissions, state transitions, JSON schema validation, audit/outbox writers | `permissions.ts`, `transitions.ts`, `rules.ts`, `events.ts` |
| `server/routes/` | 14 modular Express routers | `auth.ts`, `organizations.ts`, `industries.ts`, `rfqs.ts`, `quotes.ts`, `purchaseOrders.ts`, `suppliers.ts`, `products.ts`, `inspections.ts`, `messages.ts`, `escrow.ts`, `shipments.ts`, `notifications.ts`, `uploads.ts`, `jobs.ts`, `admin.ts` |
| `server/services/` | Infrastructure services | `email.ts`, `outbox.ts`, `storage.ts` |
| `api/` | Vercel serverless entrypoints | `index.ts` (imports compiled `server-dist/server/index.js`), `ping.js` |
| `prisma/` | PostgreSQL schema & incremental SQL migrations | `schema.prisma` (30 models, 25 enums), 8 migration folders |
| `scripts/` | Seeders and roadmap PDF/mockup generators | `seed-admin.ts`, `seed-demo.ts`, `generate-platform-mockups.mjs`, `generate-platform-plan-pdf.mjs` |
| `docs/` | Architecture specifications, Arabic development plan, concept mockups | `b2b-manufacturing-platform.md`, `souqi-platform-development-plan.md`, `souqi-project-guide-ar.pdf`, `souqi-future-interface-concepts/` |

---

## 3. Baseline Verification Results (Observed 2026-12-03)

All checks were executed directly against the inspected repository and local Docker `postgis/postgis:16-3.5` instance (`souqi-postgres` on `127.0.0.1:15433`):

| Check | Command | Outcome | Notes |
|---|---|---|---|
| TypeScript (Full) | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) | Covers `src/`, `server/`, `api/` |
| TypeScript (Server) | `npx tsc -p tsconfig.server.json --noEmit` | **PASS** (0 errors) | Outputs to `server-dist/` during build |
| Unit & Domain Tests | `npm test` (`server/backend.test.ts`, `server/storage.test.ts`) | **38 / 38 PASS** | 9 suites (transitions, permissions, rules, validation, storage keys, email escaping) |
| ESLint | `npm run lint` (`expo lint`) | **PASS** | Uses `eslint-config-expo/flat` |
| DB Migration Status | `npm run db:status` | **PASS** | 8 migrations applied to `souqi_dev` |
| API Integration Tests | `npm run test:api` (`server/api.test.ts` on `souqi_test`) | **15 / 16 PASS, 1 FAIL** | Fails on `GET /api/uploads/config` returning `401` instead of `200` because `uploadsRouter.use(authenticate)` precedes the `/uploads/config` route |

---

## 4. Critical Preserved Assets & Invariants

Per project requirements, the following existing assets MUST be preserved and extended non-destructively:
1. **Souqi Visual Identity**: `src/components/b2b/palette.ts` (Obsidian `#0B0C0F`, Gold `#D6B26B`, Cream `#F8F6F1`, Green `#1E7A5C`, IBM Plex Sans Arabic typography in `assets/fonts/`), `BrandMark.tsx`, `AppHeader.tsx`, and motion language (`motion.tsx`).
2. **Working Screens & Routes**: All 23 existing routes under `src/app/` and existing deep links (`/rfq/[id]`, `/orders/[id]`, `/orders/[id]/escrow`, `/suppliers/[id]`, `/products/[id]`, `/admin`, `/dashboard`, `/workspace`).
3. **Authentication & Session Model**: `PlatformAccount`, `RefreshToken` rotation (`server/auth.ts`), `bcryptjs` hashing, `jose` HS256 JWTs, and `AuthContext.tsx` session persistence.
4. **Core Data & Relationships**: All 30 existing PostgreSQL tables and 8 applied migrations; zero destructive column/table drops.
5. **Existing API Compatibility**: All `/api/*` endpoints currently consumed by `src/` and `server/api.test.ts`, while introducing versioned `/api/v1/*` routes or backward-compatible extensions for new modules.
6. **Vercel Deployment Model**: Static web build to `dist/` + serverless Express wrapper via `api/index.ts` and `server-dist/` + Vercel cron `/api/cron/outbox`.
