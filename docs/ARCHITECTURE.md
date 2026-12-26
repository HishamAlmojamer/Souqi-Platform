# Safeer Platform — Current Architecture

**Evidence Source:** `server/index.ts`, `api/index.ts`, `vercel.json`, `src/app/_layout.tsx`, `src/state/AuthContext.tsx`, `server/domain/*`, `server/services/*`

---

## 1. High-Level System Architecture

Safeer operates as a **Modular Monolith** where an Expo/React Native single-page application (`dist/`) communicates over HTTPS/JSON with a single Express 5 API (`server/index.ts`), packaged for Vercel Serverless via `api/index.ts` and backed by PostgreSQL (`prisma/schema.prisma`).

```mermaid
flowchart TB
    subgraph Client["Expo SDK 57 Client (Web / iOS / Android)"]
        UI["Expo Router Screens (src/app/)"]
        AUTH["AuthContext + AsyncStorage"]
        RQ["React Query (src/data/api.ts)"]
        UI --> AUTH
        UI --> RQ
        RQ --> AUTH
    end

    subgraph Vercel["Vercel Edge & Serverless"]
        STATIC["Static SPA (dist/index.html)"]
        REWRITE["vercel.json Rewrites (/api/* -> /api/index)"]
        FN["api/index.ts -> server-dist/server/index.js"]
        CRON["Vercel Cron (0 6 * * * -> /api/cron/outbox)"]
    end

    subgraph Backend["Express 5 Modular Monolith (server/)"]
        MW["Helmet + CORS + Rate Limit + JSON + RequestId"]
        ROUTES["24 Express Routers (server/routes/*)"]
        DOMAIN["Domain Rules, Transitions, Permissions, Events"]
        SERVICES["Services: storage.ts (R2), email.ts (Resend), outbox.ts"]
        MW --> ROUTES --> DOMAIN
        ROUTES --> SERVICES
    end

    subgraph Data["External & Persistence Layer"]
        PG[("PostgreSQL 16 + PostGIS (Prisma ORM)")]
        R2["Cloudflare R2 (Presigned S3)"]
        RESEND["Resend Email API"]
    end

    Client --> STATIC
    Client --> REWRITE --> FN --> MW
    CRON --> FN
    ROUTES --> PG
    SERVICES --> PG
    SERVICES --> R2
    SERVICES --> RESEND
```

---

## 2. Backend Module Boundaries (`server/`)

1. **Bootstrap & Middleware (`server/index.ts`, `server/config.ts`, `server/http.ts`)**
   - Disables `x-powered-by`, trusts 1 proxy hop (`trust proxy: 1`), attaches `X-Request-Id` UUID, converts `BigInt` to string in JSON serialization.
   - Configures `helmet`, strict origin-based `cors` (rejects unknown origins in production when `ALLOWED_ORIGINS` is empty, while collecting `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_BRANCH_URL`, `VERCEL_URL`), and dual rate limiters (`/api`, `/api/auth`).
   - Sets `Cache-Control: no-store` on all `/api` responses.
   - Central `errorHandler` maps `ApiError`, `ZodError`, `SyntaxError`, and Prisma error codes (`P2002`, `P2003`, `P2025`, `P1001/P1002/P2021/P2022`) to localized Arabic error payloads with `code`, `error`, `message`, and `requestId`.

2. **Auth & Access Control (`server/auth.ts`, `server/access.ts`, `server/domain/permissions.ts`)**
   - Stateless 15m JWT verification via `jose` (`HS256`), followed by live DB lookup of `PlatformAccount` on every authenticated request.
   - Refresh token rotation (`rotateSession`) hashes tokens with SHA-256, revokes old tokens, and issues a new pair (`30d` TTL).
   - Organization-scoped RBAC via `requireOrgAccess(req, organizationId, allowedRoles)` and `assertPermission(context, permission)`.
   - Purchase-order party isolation via `requirePurchaseOrderAccess`.

3. **Domain Layer (`server/domain/`)**
   - `transitions.ts`: Explicit finite-state machine maps for `RFQ`, `Quote`, `PurchaseOrder`, `Sample`, `ProductionMilestone`, `Product`, `InspectionReport`, `MessageThread`, `EscrowHold`, `EscrowCondition`, `Shipment`.
   - `rules.ts`: Validates `Rfq.requirements` JSONB against published `IndustrySchemaVersion.schemaJson` (types, required keys, nested `sections`).
   - `events.ts`: `writeAudit` -> `AuditEvent`, `writeOutbox` -> `OutboxEvent`, `writeNotification` -> `Notification` (with `dedupeKey`).

4. **Asynchronous Event Delivery (`server/services/outbox.ts`, `server/routes/jobs.ts`)**
   - Mutations emit `OutboxEvent` records.
   - In non-production (`OUTBOX_WORKER != "false"`), an interval worker polls every 15s (`timer.unref()`).
   - In Vercel production, background workers do not stay alive; `vercel.json` triggers `GET /api/cron/outbox` secured by `CRON_SECRET` (`timingSafeEqual`).
   - Exponential backoff (`2^attempt * 15s`, capped at 1h, max 8 attempts) populates `availableAt` and `lastError`.

---

## 3. Frontend Architecture (`src/`)

1. **Root & Providers (`src/app/_layout.tsx`)**
   - `SafeAreaProvider` -> `AuthProvider` -> `QueryClientProvider` (`staleTime: 30s`, `retry: 2`) -> Expo Router `Stack` (`headerShown: false`, background `colors.cream`).
   - Preloads 4 weights of `IBMPlexSansArabic`.

2. **Session & API Client (`src/state/AuthContext.tsx`, `src/data/api.ts`)**
   - Restores `safeer.auth.session.v2` from `AsyncStorage`, hydrates `/api/auth/me`, and transparently rotates expired access tokens on `401` inside `apiFetch`.
   - When `EXPO_PUBLIC_DEMO_MODE === 'true'`, falls back to `src/state/localWorkspace.ts` on network errors; in production (`EXPO_PUBLIC_DEMO_MODE=false`), errors surface cleanly without mock data.

3. **Design System (`src/components/b2b/`)**
   - Luxury Arabic RTL visual language: Obsidian (`#0B0C0F`), Gold (`#D6B26B`), Cream (`#F8F6F1`), Green (`#1E7A5C`).
   - Responsive breakpoints in `responsive.ts`, custom motion components in `motion.tsx` (`ScreenEntrance`, `Stagger`, `MotionPressable`, `PulseBadge`, `AmbientGlow`), and shared `lifecycleStyles.ts`.

---

## 4. Vercel Deployment Architecture

- `vercel.json` routes `/api/(.*)` -> `/api/index` and all other non-asset routes -> `/` (SPA fallback for Expo Router deep links).
- `api/index.ts` normalizes `req.url` from `x-vercel-original-path` / `x-original-url` / `x-rewrite-url` to ensure `/api/...` prefixing, lazily imports `../server-dist/server/index.js`, and returns `503` JSON if boot fails.
- `server/db.ts` limits Prisma pool to `connection_limit=1` when `VERCEL === "1"` to avoid connection exhaustion across serverless invocations.
