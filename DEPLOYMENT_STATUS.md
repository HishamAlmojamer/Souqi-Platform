# Safeer — Deployment Readiness Status

**Last verified:** 2026-12-23 · **Version:** 1.0.3 (Expo SDK 57) · **Production target:** `https://souqi-platform-8imq.vercel.app`

This file records what is actually verified in the repository. Docs such as
`docs/b2b-manufacturing-platform.md` and `docs/safeer-platform-development-plan.md`
are architecture proposals, not deployed behavior.

## Verification results

| Check | Command | Result |
|---|---|---|
| Web + server build | `npm run build:vercel` | ✅ Passed — Prisma client generated, server compiled to `server-dist/`, `expo export -p web` produced `dist/` |
| App typecheck | `npm run typecheck` | ✅ Passed |
| Server typecheck | `npx tsc -p tsconfig.server.json --noEmit` | ✅ Passed |
| Lint | `npm run lint` | ✅ Passed |
| Unit tests | `npm test` | ✅ Passing — backend, verification, storage, auth-hardening and theme suites (incl. password/OTP/TOTP hardening) |
| DB migrations | `npx prisma migrate deploy` | ✅ 16 migrations applied locally, including `20261219100000_auth_hardening` and `20261223130000_account_verification` |
| API integration tests | `npm run test:api` | ✅ Passing against a disposable `API_TEST_DATABASE_URL` whose database name contains `test`, with all 16 migrations applied |
| Local API smoke test | `GET /api/v1/health`, `POST /api/auth/login` | ✅ 200 / 401–200 against the local server on port 4100 |

No server or dev process is assumed to be running. Start them only when needed
with the commands below.

## Runtime surfaces

| Surface | Entry point | Notes |
|---|---|---|
| Web SPA | `dist/` (Vercel `outputDirectory`) | `vercel.json` rewrites all non-API, non-asset paths to `index.html` so Expo Router deep links work |
| API function | `api/index.ts` → `server-dist/server/index.js` | Express app inside Vercel; includeFiles covers `server-dist/**` |
| Local API | `npm run api:dev` | Port `4100` by default (`API_PORT`) |
| Local Expo web/mobile | `npm run web` / `npm start` | `EXPO_PUBLIC_API_URL` must point to the API origin |
| Local full stack | `npm run dev` | Starts the API and Expo web together; avoids the `localhost:4100` connection error when the API is not running |
| Native builds | `eas.json` profiles: `development`, `preview`, `production` | Run with `npx eas-cli@latest build --profile <name> --platform <ios|android>`; no native folders are committed (CNG) |
| Scheduled job | `vercel.json` cron → `POST/GET /api/cron/outbox` | Daily 06:00; protected by `CRON_SECRET` in production |

## Environment variables

Required for production: `DATABASE_URL`, `JWT_SECRET`, `ALLOWED_ORIGINS`.
Set `EXPO_PUBLIC_API_URL` for the client and apply migrations with
`npm run db:migrate` before serving traffic.

Optional, documented demo/sandbox integrations (none required to boot):

| Integration | Env vars | Default mode |
|---|---|---|
| Payments (escrow) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `ESCROW_MODE=STRIPE_SANDBOX` | `DEMO` — local ledger, no charge created |
| File uploads | `STORAGE_MODE=r2`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | `none` — attachments disabled with a clear UI message |
| Email outbox | `RESEND_API_KEY`, `EMAIL_FROM` | in-app outbox only |
| AI assistant | `GEMINI_API_KEY`, `GEMINI_MODEL` | deterministic fallback, no external call |
| Account verification documents | `VERIFICATION_REQUIRE_DOCUMENTS` | `false` — documents optional on submission; set `true` in production once R2 is configured |

`GET /api/integrations/status` (authenticated) reports the active mode for each
integration. Do not claim live payments, shipping or AI behavior without configuring
the corresponding provider and verifying its webhooks.

## API surface

- Backward-compatible: `/api/*` (used by the shipped screens).
- Preferred public alias: `/api/v1/*` — same routers, handlers, validation and rate limits.
- 26 route modules (58 Prisma models, 46 enums), mounted via `mountApiRoutes()`.
- Health: `GET /api/health` and `GET /api/v1/health`; Vercel probe: `GET /api/ping`.
- Account verification: `/api/verification*` and `/api/admin/verifications*` (post-signup flow for all 5 `RegistrationAccountKind` values).
- Messaging: authenticated REST with short polling (8s threads, 4s messages); no WebSocket transport.

## Known limits before public launch

1. No real-time WebSocket/SSE messaging; REST polling is intentional and documented.
2. External providers are demo/sandbox by default; R2 must be configured for RFQ attachments and mandatory verification documents.
3. Deployment and EAS builds were not triggered; only local build/config verification was performed.
4. Security pre-publication blockers remain in `docs/security-checklist.md` (AsyncStorage tokens, in-memory rate limits, missing UI for email verification/password reset/2FA session management).

## Local commands

```bash
npm install
npm run db:up            # Docker PostgreSQL on host port 15433
npm run db:generate
npm run db:migrate
npm run seed:admin       # ADMIN_EMAIL + ADMIN_PASSWORD (>= 12 chars)
npm run seed:demo
npm run dev              # API + Expo web together (recommended locally)
npm run api:dev          # API only — http://localhost:4100/api/health
npm run web              # Expo web only (requires the API to be running)
npm run typecheck
npx tsc -p tsconfig.server.json --noEmit
npm run lint
npm test
API_TEST_DATABASE_URL=... npm run test:api   # disposable DB whose name contains "test"
npm run build:vercel     # validates the Vercel build locally
```

---

**Status:** ✅ Build- and config-ready · ⏳ Deployment not executed · ✅ Verified locally with 16 migrations and API integration tests
