# Safeer Security Checklist

Status values: ✅ implemented · ⚠️ partial · ❌ not implemented · ⏳ planned.

Each row separates the **API** state from the **UI** state; an implemented endpoint is not
considered complete until the app exposes it. See `docs/SECURITY_AUDIT.md` for the original
findings and `src/state/AuthContext.tsx` for the client integration.

## 1. Password & account security

| Item | Status | Notes |
| --- | --- | --- |
| Password hashing | ✅ | `bcryptjs` with configurable cost (`PASSWORD_BCRYPT_COST`, default 12 dev / 13 prod) in `server/security/password.ts`. Used by register, login, admin account creation, seed and 2FA flows. |
| Versioned/upgradeable hashes | ⚠️ | `verifyPassword()` detects a lower bcrypt cost and transparently rehashes on successful login (`PASSWORD_HASH_UPGRADED` audit event). No argon2id prefix/migration yet. |
| Password strength rules | ✅ | `strongPasswordSchema`: 12–128 chars, upper/lower/digit/symbol, not in the common list, plus HIBP k-anonymity check (`PASSWORD_BREACH_CHECK`, production default on). Live meter in `ui/PasswordStrength.tsx`. |
| Uniform auth errors | ⚠️ | Login always returns `INVALID_CREDENTIALS` (with a dummy bcrypt compare for unknown emails). Registration intentionally returns 409 `EMAIL_ALREADY_EXISTS` for UX; email-reset and resend endpoints always return the same response. |
| Progressive lockout | ✅ | `failedLoginAttempts` + `lockedUntil` on `PlatformAccount`, exponential backoff capped by `AUTH_MAX_LOCKOUT_MS`; cleared on success/reset. |
| Email OTP verification (6 digits, 10 min) | ✅ API / ❌ UI | `POST /api/auth/email/verify`, `/email/resend`; purpose-salted HMAC hashes (`otp:${accountId}:...`), 10-minute TTL, 60s resend cooldown, 5 attempts. Production fails closed without `RESEND_API_KEY`. No dedicated verification screen yet. |
| Password reset (single-use, short TTL) | ✅ API / ❌ UI | `POST /api/auth/password-reset/request` and `/confirm`; hash purpose is `reset` (cannot be used for email verification), consumes the OTP atomically, resets lockout and revokes every active session. No "forgot password" screen yet. |
| TOTP 2FA + recovery codes | ✅ API / ⚠️ UI | `POST /api/auth/2fa/enroll`, `/confirm`, `/verify`, `/disable`, `/recovery-codes`. AES-256-GCM-encrypted secret, RFC 6238 codes with ±1 step drift, 8 hashed recovery codes. Login screen handles challenge + first-enrollment; no account-settings management screen yet. |
| Admin TOTP in production | ✅ | `REQUIRE_ADMIN_TOTP` defaults to `true` in production; admins without TOTP get an enrollment challenge on login. |
| Post-registration organization verification | ✅ | `/api/verification*` + `/api/admin/verifications*` with kind-specific schemas for all five `RegistrationAccountKind` values, status guards, `declarationAccepted`, audit/outbox/notification on submit & decision; `/verification` and `/admin/verifications` screens. Approval syncs `SupplierProfile`/`Factory`/`LogisticsProvider` so downstream RFQ/quote verification gates reflect the human decision. |

## 2. Sessions & tokens

| Item | Status | Notes |
| --- | --- | --- |
| Access token TTL 15 min | ✅ | `server/auth.ts:issueToken` (HS256, `setExpirationTime("15m")`). |
| Refresh token rotation 30 days | ✅ | `rotateSession()` rotates in one update and carries the family forward. |
| Refresh reuse detection + family revocation | ✅ | A replayed/revoked token triggers `revokeFamily()` and `SESSION_REUSE_DETECTED`; device mismatch revokes the family with `DEVICE_MISMATCH`. |
| Device-bound sessions | ✅ | `sessionMetadata(req)` stores `deviceId`, `userAgent` and `ipAddress` on each refresh token; rotation compares device id. |
| Connected-devices screen | ✅ API / ❌ UI | `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:id`, `POST /api/auth/sessions/revoke-others` (the last one verifies the presented refresh token belongs to the caller). |
| Native token storage | ❌ | `AsyncStorage` in `src/state/AuthContext.tsx`; `expo-secure-store` pending. |
| Web cookie storage (HttpOnly/Secure/SameSite) | ❌ | Bearer header only; CSRF strategy pending. |
| Biometric unlock | ❌ | `expo-local-authentication` pending. |
| Client session hygiene | ✅ | Single-flight refresh, stale sessions cleared when both credentials fail, React Query cache cleared on auth changes and keyed by account id. |

## 3. Transport & request hardening

| Item | Status | Notes |
| --- | --- | --- |
| Helmet | ✅ | `server/index.ts` with `crossOriginResourcePolicy: cross-origin`. |
| Restricted CORS | ✅ | Allowlist from `ALLOWED_ORIGINS` + Vercel hosts; **fails closed in production** when the list is empty. |
| HTTPS enforcement | ⚠️ | Terminated at Vercel; no explicit HSTS review in app code. |
| Request body limit | ✅ | `express.json({ limit: config.requestBodyLimit })`, default 1 MB. |
| Zod input validation | ✅ | Bodies validated in `server/validation.ts`; query params partially validated. |
| Rate limiting | ⚠️ | Global IP, auth IP and per-account AI buckets; all in-memory and not durable across serverless instances. |
| Turnstile on suspicious behavior | ❌ | No client widget or server verification. |
| Security audit events | ✅ | `writeAudit` covers registration, login hardening, hash upgrades, OTP/reset, TOTP lifecycle, session revocation and account verification submission/review. |
| Upload scoping & MIME whitelist | ⚠️ | Presign purposes include `account-verification`; object keys are org-scoped (`${organizationId}/account-verification/…`), MIME types restricted to PDF/JPEG/PNG/WebP and size to 25 MB. No malware scanning or `scanStatus` verification yet. |
| Stripe webhook binding | ✅ | Signature verified against the raw body; session id, amount, currency and payment status checked; ledger idempotency key prevents replay. |

## 4. Client / UX

| Item | Status | Notes |
| --- | --- | --- |
| Centralized route guard | ✅ | `src/components/b2b/RouteGuard.tsx`. |
| Arabic error messages | ✅ | `AuthContext` network errors and field-level form errors. |
| Design tokens + light/dark | ✅ | `src/theme/tokens.ts`, `src/theme.css`, runtime injection for SPA output. |
| WCAG AA color pairs | ✅ | Status badge foreground tokens; tested in `src/theme/design.test.ts`. |
| RTL/LTR support | ✅ | `LanguageContext` sets `dir`/`lang`; `Text`/`TextInput` derive direction from the active language (no hardcoded RTL in `ui/Input`). |
| Touch targets ≥44px | ✅ | Shared Button/Input/Modal use 44px minimums. |
| Onboarding (3 screens) | ✅ | `/onboarding` (public role-based intro, linked from footer); the old `(onboarding)` route group that collided with `/` was removed. |
| Style Guide screen | ✅ | `/style-guide` (public route). |
| Multi-step form shell | ✅ | `FormStepper` in `src/components/b2b/ui` (44px controls, progress). |
| Haptics | ✅ | `MotionPressable` supports `hapticsEnabled`; the "haptic-free" `ui/Button` no longer vibrates. |

## 5. Tests

| Item | Status | Notes |
| --- | --- | --- |
| `npm test` unit suite | ✅ | Backend, verification, storage, auth-hardening and theme suites. |
| `npm run test:api` integration suite | ✅ | `server/api.test.ts` against a disposable PostgreSQL test database (`API_TEST_DATABASE_URL`), including the account verification submission/review/approval flow. |
| Account verification tests | ✅ | `server/verification.test.ts` (all five kinds, completeness, declaration, document-kind/object-key scoping) + `server/api.test.ts` end-to-end approval sync. |
| Refresh rotation/replay tests | ✅ | `server/api.test.ts`. |
| Password/OTP/TOTP unit tests | ✅ | `server/security/auth-hardening.test.ts` (password rules, transparent rehash, OTP hashing/cooldown, RFC 6238 TOTP vector, recovery codes). |
| Failed-login / lockout tests | ⏳ | DB-backed lockout still needs dedicated API integration coverage. |
| IDOR tests | ✅ | Present in `server/backend.test.ts` / `server/api.test.ts`; extend with the new session/2FA endpoints. |

## Pre-publication blockers

1. argon2id migration with support for existing bcrypt hashes.
2. Durable, distributed rate limiting (the current in-memory buckets reset per instance).
3. Secure token storage split (`expo-secure-store` native / HttpOnly cookies web) and CSRF.
4. Conditional Turnstile on suspicious authentication attempts.
5. UI for email verification, password reset and 2FA session management.
6. Apply all 16 migrations (`prisma migrate deploy`), including `20261219100000_auth_hardening` and `20261223130000_account_verification`, in every environment before relying on the new endpoints.
