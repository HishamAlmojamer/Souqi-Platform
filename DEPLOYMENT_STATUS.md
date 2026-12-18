# Souqi — Deployment Readiness Status

**Last verified:** 2026-12-18 · **Version:** 1.0.3 (Expo SDK 57) · **Production target:** `https://souqi-platform-8imq.vercel.app`

This file records what is actually verified in the repository. Docs such as
`docs/b2b-manufacturing-platform.md` and `docs/souqi-platform-development-plan.md`
are architecture proposals, not deployed behavior.

## Verification results

| Check | Command | Result |
|---|---|---|
| Web + server build | `npm run build:vercel` | ✅ Passed — Prisma client generated, server compiled to `server-dist/`, `expo export -p web` produced `dist/` |
| App typecheck | `npm run typecheck` | ✅ Passed |
| Server typecheck | `npx tsc -p tsconfig.server.json` | ✅ Passed |
| Lint | `npm run lint` | ✅ Passed |
| Unit tests | `npm test` | ✅ 67 tests / 16 suites, 0 failures |
| API integration tests | `npm run test:api` | ⏭ Not run here — requires a separate `API_TEST_DATABASE_URL` whose database name contains `test`, with migrations applied |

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

`GET /api/integrations/status` (authenticated) reports the active mode for each
integration. Do not claim live payments, shipping or AI behavior without configuring
the corresponding provider and verifying its webhooks.

## API surface

- Backward-compatible: `/api/*` (used by the shipped screens).
- Preferred public alias: `/api/v1/*` — same routers, handlers, validation and rate limits.
- Health: `GET /api/health` and `GET /api/v1/health`; Vercel probe: `GET /api/ping`.
- Messaging: authenticated REST with short polling (8s threads, 4s messages); no WebSocket transport.

## Known limits before public launch

1. No real-time WebSocket/SSE messaging; REST polling is intentional and documented.
2. External providers are demo/sandbox by default; R2 must be configured for RFQ attachments.
3. `npm run test:api` has not been executed in this environment because no disposable test database was provided.
4. Deployment and EAS builds were not triggered; only local build/config verification was performed.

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
npm run lint
npm test
npm run build:vercel     # validates the Vercel build locally
```

---

**Status:** ✅ Build- and config-ready · ⏭ Deployment not executed · 🧪 Integration tests pending a test database
