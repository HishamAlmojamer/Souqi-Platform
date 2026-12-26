# Safeer Platform — Technology Stack

**Evidence Source:** `package.json`, `tsconfig.json`, `tsconfig.server.json`, `app.json`, `vercel.json`, `docker-compose.yml`, `prisma/schema.prisma`, `.github/workflows/ci.yml`

---

## 1. Frontend Stack

| Layer | Technology | Version (`package.json`) | Purpose |
|---|---|---|---|
| App Framework | `expo` | `~57.0.34` | Cross-platform mobile (iOS/Android) and web bundler (Metro single output in `app.json`) |
| Routing | `expo-router` | `~57.0.32` | File-based navigation under `src/app/`, typed routes enabled (`app.json`) |
| UI Runtime | `react` / `react-native` / `react-native-web` | `19.2.3` / `0.86.3` / `^0.21.2` | Component rendering across Web, iOS, Android |
| Server State | `@tanstack/react-query` | `^5.104.0` | Data fetching, caching, invalidation (`useApiQuery`, `useApiMutation` in `src/data/api.ts`) |
| Client State | `zustand` (installed) + React Context | `^5.0.15` | `AuthContext.tsx` manages session/tokens/permissions; legacy `useB2bDemoStore.ts` was removed |
| Local Storage | `@react-native-async-storage/async-storage` | `2.2.0` | Persists `safeer.auth.session.v2` and local demo fallback (`EXPO_PUBLIC_DEMO_MODE=true`) |
| Fonts | `expo-font` | `~57.0.4` | Loads `IBMPlexSansArabic-{Regular,Medium,SemiBold,Bold}.ttf` from `assets/fonts/` |
| Safe Area / Status | `react-native-safe-area-context`, `react-native-screens`, `expo-status-bar`, `expo-constants`, `expo-linking` | SDK 57 compatible | Mobile layout & deep-link handling |

---

## 2. Backend Stack

| Layer | Technology | Version (`package.json`) | Purpose |
|---|---|---|---|
| HTTP Server | `express` | `^5.3.0` | REST API framework (`server/index.ts`, `server/routes/*.ts`) |
| Validation | `zod` | `^4.6.5` | Strict request body and query validation (`server/validation.ts`) |
| Auth / JWT | `jose` + `bcryptjs` | `^6.2.17` / `^3.0.3` | HS256 15-min access JWTs, SHA-256 hashed 30-day refresh tokens, cost-12 bcrypt password hashes |
| Security Middleware | `helmet`, `cors`, `express-rate-limit` | `^8.3.0`, `^2.8.6`, `^8.7.4` | Security headers, origin allowlist, general (`300/15m`) & auth (`30/15m`) rate limiters |
| Object Storage | `aws4fetch` | `^1.0.20` | S3-compatible presigned PUT/GET URLs for Cloudflare R2 (`server/services/storage.ts`) |
| Email Delivery | Resend REST API (`fetch`) | Built-in `fetch` (Node 22) | Transactional emails with console fallback when `RESEND_API_KEY` is unset (`server/services/email.ts`) |
| TypeScript Execution | `tsx` + `typescript` | `^4.23.15` / `~6.0.3` | Dev server (`api:dev`), scripts, Node native test runner (`node --import tsx --test`) |

---

## 3. Database & Infrastructure

| Component | Technology | Configuration | Notes |
|---|---|---|---|
| Primary DB | PostgreSQL 16 + PostGIS 3.5 | `docker-compose.yml` (`postgis/postgis:16-3.5` on `127.0.0.1:15433`) | `schema.prisma` uses `postgresql` provider; serverless URL appends `connection_limit=1&pool_timeout=10` on Vercel (`server/db.ts`) |
| ORM & Migrations | Prisma (`@prisma/client`, `prisma`) | `^6.19.0` | 58 models, 46 enums, 16 migrations under `prisma/migrations/` |
| Deployment | Vercel (`vercel.json`) | `buildCommand: npm run build:vercel`, `outputDirectory: dist` | Compiles server to `server-dist/` via `tsconfig.server.json`, bundles `api/index.ts` with `includeFiles: "server-dist/**"`, exports Expo Web to `dist/` |
| Scheduled Jobs | Vercel Cron | `/api/cron/outbox` (`0 6 * * *`) | Processes `OutboxEvent` queue; in-process `setInterval` worker disabled in production (`OUTBOX_WORKER`) |
| CI Pipeline | GitHub Actions (`.github/workflows/ci.yml`) | Node 22 + Postgres 16 service | Runs `prisma generate`, `prisma migrate deploy`, `tsc --noEmit`, `npm test`, `npm run test:api`, `expo lint`, `npm run build:vercel` |
| Linting | ESLint + `eslint-config-expo` | `^9.0.0` / `~57.0.2` | Configured in `eslint.config.js` |

---

## 4. Environment Variables Inventory (`.env.example` & `server/config.ts`)

- **Required in Server Runtime:** `DATABASE_URL`, `JWT_SECRET` (min 32 chars).
- **HTTP & Security:** `API_PORT` (default `4000`, `.env.example` `4100`), `NODE_ENV`, `ALLOWED_ORIGINS`, `APP_URL`, `REQUEST_BODY_LIMIT` (`1mb`), `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, `LOG_REQUESTS`.
- **Frontend Client:** `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_DEMO_MODE` (`false` in production).
- **Feature / Provider Integrations:**
  - `ESCROW_MODE` (`DEMO` currently enforced in `server/routes/escrow.ts`)
  - `RESEND_API_KEY`, `EMAIL_FROM`
  - `OUTBOX_WORKER`, `OUTBOX_INTERVAL_MS`, `OUTBOX_BATCH_SIZE`, `OUTBOX_MAX_ATTEMPTS`, `CRON_SECRET`
  - `STORAGE_MODE` (`none` | `r2`), `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_REGION`, `UPLOAD_URL_TTL_SECONDS`
  - `VERIFICATION_REQUIRE_DOCUMENTS` (`false` default; gates mandatory documents on account verification submission)
  - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (parsed in `server/config.ts`, **not yet wired to any route**)
  - Seed credentials: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_COMPANY`
