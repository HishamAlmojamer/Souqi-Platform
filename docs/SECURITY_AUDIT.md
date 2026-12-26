# Safeer Platform — Security Audit (historical snapshot)

> **This document records the original findings that motivated the hardening work.** Several
> items below have since been fixed: role model (14 roles), account `status`, public uploads
> config, RFQ permission ordering and attachment org, escrow DEMO enforcement, restricted CORS,
> and the AI assistant. For the **current** state of every control, see `docs/security-checklist.md`.

**Evidence Source:** `server/auth.ts`, `server/access.ts`, `server/config.ts`, `server/index.ts`, `server/domain/permissions.ts`, `server/routes/*.ts`, `src/state/AuthContext.tsx`, `src/data/navigation.ts`

---

## 1. Existing Security Strengths

1. **Password Hashing:** `bcryptjs` cost factor `12` (`server/routes/auth.ts:52`, `admin.ts:130`).
2. **Short-Lived JWTs + Rotating Refresh Tokens:** Access tokens expire in `15m` (`HS256` via `jose`, min 32-char `JWT_SECRET` enforced in `server/config.ts:69-72`). Refresh tokens are 32 random bytes stored as SHA-256 hashes in `refresh_tokens` and revoked upon rotation/logout (`server/auth.ts:65-115`).
3. **Live Account Re-validation:** `authenticate` middleware queries `platform_accounts` on each request (`server/auth.ts:136-142`), ensuring deleted accounts cannot reuse valid JWTs.
4. **Organization & PO Isolation (IDOR Protection):** `requireOrgAccess`, `requirePurchaseOrderAccess`, and object-key prefix checks (`assertOrganizationObjectKey`) isolate tenant resources; verified by `server/api.test.ts` cross-org tests.
5. **Security Headers & CORS:** `helmet`, `app.disable("x-powered-by")`, `Cache-Control: no-store` on `/api`, strict origin allowlist in production (`server/index.ts:30-66, 102-105`), and `express-rate-limit` on `/api` and `/api/auth`.
6. **Cron Endpoint Protection:** `jobs.ts` uses `crypto.timingSafeEqual` for `CRON_SECRET` and fails closed (`503`) in production if `CRON_SECRET` is missing.
7. **HTML Escaping in Emails:** `escapeHtml` in `server/services/email.ts` sanitizes user text before embedding in HTML emails.
8. **Safe Object Key Generation:** `sanitizeFileName` in `server/services/storage.ts` strips path traversal (`..`, `/`, `<`) and prefixes keys with `${organizationId}/${purpose}/`.

---

## 2. Identified Vulnerabilities & Gaps

| Severity | Finding | Location | Remediation |
|---|---|---|---|
| **High** | **Escrow funding & condition fulfillment lack role/party granularity** | `server/routes/escrow.ts:133-195` | `/escrow/:id/fund` and `/escrow/:id/conditions/:cid/met` only call `escrowAccess()`, allowing a supplier org member to mark a demo hold as `FUNDS_HELD_IN_ESCROW` or mark any condition `MET`. Must restrict funding to buyer (`escrow.manage`) or verified payment webhook, and restrict condition fulfillment by condition kind / admin / inspector. |
| **High** | **RFQ attachment upload uses `myOrgIds[0]` instead of `rfq.buyerOrgId`** | `server/routes/rfqs.ts:459` | If a user holds multiple active org memberships, `myOrgIds[0]` may differ from `rfq.buyerOrgId`, causing an incorrect org association or `INVALID_OBJECT_KEY` failure. Use `rfq.buyerOrgId` after `requireOrgAccess(req, rfq.buyerOrgId)`. |
| **Medium** | **Post-mutation permission check in RFQ status endpoint** | `server/routes/rfqs.ts:263-286` | `assertPermission(context, "rfq.publish")` executes after `prisma.rfq.update` (currently mitigated only because `ROLE_SETS.manageOrganization` matches). Move permission assertion before DB write. |
| **Medium** | **Admin/Platform-wide role model too coarse for 14 enterprise roles** | `server/domain/permissions.ts`, `prisma/schema.prisma` | `PlatformAccount.isPlatformAdmin` grants unrestricted access to all orgs (`requireOrgAccess` bypasses membership check). Need distinct `Super Admin`, `Administrator`, `Support Agent`, `Quality Inspector`, `Logistics Provider`, etc., with least-privilege scoping and audit logging. |
| **Medium** | **Organization member status / account suspension gap** | `prisma/schema.prisma` (`PlatformAccount`) | `Organization` has `status: ACTIVE | SUSPENDED` and `Membership` has `ACTIVE | INACTIVE`, but `PlatformAccount` lacks a `status` (`ACTIVE | SUSPENDED`) column; suspending a user currently requires revoking all memberships individually. |
| **Medium** | **Client-side `safeDestination` allowlist incomplete** | `src/data/navigation.ts:1-10` | Missing `/products`, `/supplier`, `/notifications`, and new module routes; deep-link redirects from login fall back to `/dashboard`. |
| **Medium** | **Upload MIME type & size only checked via Zod metadata** | `server/routes/uploads.ts`, `server/validation.ts` | `uploadRequestSchema` allows any `mimeType` string up to 25MB without an explicit MIME allowlist; `EvidenceFile.scanStatus` / `RfqAttachment.scanStatus` remain `PENDING` with no scanning hook. Add strict MIME allowlist for documents/images/CAD. |
| **Low** | **`GET /api/uploads/config` requires auth inadvertently** | `server/routes/uploads.ts:19-27` | Move `authenticate` middleware below `GET /api/uploads/config` (or keep config public-safe as tested in `api.test.ts`). |
| **Low** | **AI prompt-injection / PII / token-budget guardrails** | `server/routes/ai.ts`, `server/ai/provider.ts` | **Partially addressed.** The Gemini key is server-only, data retrieval is org-scoped via `requireOrgAccess`, per-account rate limits and token usage logging exist (`AI_USAGE`). Prompt-injection hardening and a hard token budget remain open. |
