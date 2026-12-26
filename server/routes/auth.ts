import { Prisma, type BusinessRole, type RegistrationAccountKind } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import {
  accountFromBearer,
  authenticate,
  getSessionAccountId,
  issueSession,
  issueTwoFactorChallenge,
  listSessions,
  requireAccount,
  revokeOtherSessions,
  revokeSession,
  revokeSessionById,
  rotateSession,
  sessionMetadata,
  verifyTwoFactorChallenge,
} from "../auth";
import { config } from "../config";
import { prisma } from "../db";
import { writeAudit } from "../domain/events";
import {
  effectivePermissions,
  highestRole,
  REGISTRATION_ACCOUNT_KIND_ROLES,
  type PlatformRole,
} from "../domain/permissions";
import { ApiError, asyncRoute } from "../http";
import {
  assertStrongPassword,
  hashPassword,
  verifyPassword,
} from "../security/password";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  recoveryCodeHash,
  totpUri,
  verifyTotp,
} from "../security/totp";
import { consumeEmailCode, issueEmailCode } from "../services/verification";
import {
  emailCodeSchema,
  emailRequestSchema,
  loginSchema,
  passwordResetConfirmSchema,
  refreshTokenSchema,
  registerSchema,
  twoFactorChallengeSchema,
  twoFactorDisableSchema,
  twoFactorEnrollSchema,
} from "../validation";

export const authRouter = Router();

// A real bcrypt hash of an unrelated value keeps the timing of unknown-email
// logins close to known-email logins, preventing trivial account enumeration.
const DUMMY_PASSWORD_HASH = "$2b$12$i81jpKO1qw8yVHp00bYjMu0R1XSsAfZpyv.A.iDfiAYp73AhHrFyW";

const accountSelect = {
  id: true,
  fullName: true,
  companyName: true,
  email: true,
  phone: true,
  city: true,
  location: true,
  accountType: true,
  passwordHash: true,
  isPlatformAdmin: true,
  status: true,
  platformRole: true,
  primaryRole: true,
  registrationKind: true,
  preferredLocale: true,
  emailVerifiedAt: true,
  lockedUntil: true,
  twoFactorEnabled: true,
  totpSecret: true,
  recoveryCodeHashes: true,
  createdAt: true,
} as const;

type AuthAccountRecord = {
  id: string;
  fullName: string | null;
  companyName: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  location: string | null;
  accountType: "BUYER" | "SUPPLIER";
  passwordHash: string;
  isPlatformAdmin: boolean;
  status: "ACTIVE" | "SUSPENDED";
  platformRole: BusinessRole | null;
  primaryRole: BusinessRole;
  registrationKind: RegistrationAccountKind | null;
  preferredLocale: string;
  emailVerifiedAt: Date | null;
  lockedUntil: Date | null;
  twoFactorEnabled: boolean;
  totpSecret: string | null;
  recoveryCodeHashes: unknown;
  createdAt: Date;
};

function toClientAccount(account: {
  id: string;
  fullName?: string | null;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  location?: string | null;
  accountType: "BUYER" | "SUPPLIER";
  primaryRole?: BusinessRole | null;
  platformRole?: BusinessRole | null;
  registrationKind?: RegistrationAccountKind | null;
  preferredLocale?: string | null;
  createdAt?: Date | string | null;
}) {
  const createdAt =
    account.createdAt instanceof Date
      ? account.createdAt.toISOString()
      : typeof account.createdAt === "string"
        ? account.createdAt
        : new Date().toISOString();

  return {
    id: account.id,
    fullName: account.fullName ?? "",
    companyName: account.companyName ?? "",
    email: account.email ?? "",
    phone: account.phone ?? "",
    city: account.city ?? "",
    location: account.location ?? "",
    accountType: account.accountType.toLowerCase() as "buyer" | "supplier",
    primaryRole: account.primaryRole ?? (account.accountType === "SUPPLIER" ? "SUPPLIER" : "CUSTOMER"),
    platformRole: account.platformRole ?? null,
    registrationKind: account.registrationKind ?? null,
    preferredLocale: account.preferredLocale ?? "ar",
    createdAt,
  };
}

function requestMetadata(req: { header: (name: string) => string | undefined; ip?: string }) {
  return sessionMetadata({ header: (name) => req.header(name), ip: req.ip });
}

async function findAccountById(id: string): Promise<AuthAccountRecord | null> {
  return prisma.platformAccount.findUnique({ where: { id }, select: accountSelect });
}

async function findAccountByEmail(email: string): Promise<AuthAccountRecord | null> {
  return prisma.platformAccount.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: accountSelect,
  });
}

function assertAccountActive(account: AuthAccountRecord) {
  if (account.status === "SUSPENDED") {
    throw new ApiError(403, "تم تعليق هذا الحساب", "ACCOUNT_SUSPENDED");
  }
  if (account.lockedUntil && account.lockedUntil.getTime() > Date.now()) {
    throw new ApiError(423, "حسابك مقفل مؤقتًا بسبب محاولات دخول فاشلة", "ACCOUNT_LOCKED");
  }
}

async function recordFailedLogin(accountId: string) {
  const updated = await prisma.platformAccount.update({
    where: { id: accountId },
    data: { failedLoginAttempts: { increment: 1 } },
    select: { failedLoginAttempts: true },
  });
  const excess = updated.failedLoginAttempts - config.authLockoutThreshold;
  if (excess >= 0) {
    const delay = Math.min(
      config.authMaxLockoutMs,
      config.authLockoutBaseMs * 2 ** Math.min(excess, 10),
    );
    await prisma.platformAccount.update({
      where: { id: accountId },
      data: { lockedUntil: new Date(Date.now() + delay) },
    });
  }
}

async function clearLoginFailures(accountId: string) {
  await prisma.platformAccount.update({
    where: { id: accountId },
    data: { failedLoginAttempts: 0, lockedUntil: null },
  });
}

function recoveryHashes(account: AuthAccountRecord): string[] {
  return Array.isArray(account.recoveryCodeHashes)
    ? account.recoveryCodeHashes.filter((value): value is string => typeof value === "string")
    : [];
}

function totpMatches(account: AuthAccountRecord, code: string): boolean {
  if (!account.totpSecret) return false;
  try {
    return verifyTotp(decryptTotpSecret(account.totpSecret), code);
  } catch {
    return false;
  }
}

async function resolveChallengeAccount(challenge: string): Promise<AuthAccountRecord> {
  let accountId: string;
  try {
    accountId = await verifyTwoFactorChallenge(challenge);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, "طلب التحقق الثنائي غير صالح أو منتهي", "INVALID_2FA_CHALLENGE");
  }
  const account = await findAccountById(accountId);
  if (!account) throw new ApiError(401, "الحساب غير موجود", "UNAUTHORIZED");
  assertAccountActive(account);
  return account;
}

async function resolveTwoFactorActor(req: Parameters<typeof accountFromBearer>[0], challenge?: string) {
  if (challenge) return resolveChallengeAccount(challenge);
  const actor = await accountFromBearer(req);
  return findAccountById(actor.id);
}

async function makeSession(account: AuthAccountRecord, req: Parameters<typeof requestMetadata>[0]) {
  const session = await issueSession(account, requestMetadata(req));
  return { ...session, account: toClientAccount(account) };
}

async function deliverEmailCode(
  account: AuthAccountRecord,
  purpose: Parameters<typeof issueEmailCode>[1],
) {
  if (!account.email) return;
  await issueEmailCode({ id: account.id, email: account.email }, purpose);
}

async function writeSecurityAudit(
  actorAccountId: string,
  action: string,
  metadata: Record<string, unknown> = {},
) {
  await writeAudit({
    actorAccountId,
    action,
    resourceType: "PlatformAccount",
    resourceId: actorAccountId,
    metadata,
  }).catch((error) => console.warn(`[auth] ${action} audit failed:`, (error as Error).message));
}

authRouter.post(
  "/register",
  asyncRoute(async (req, res) => {
    const input = registerSchema.parse(req.body);
    await assertStrongPassword(input.password);
    const existing = await prisma.platformAccount.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "Email address already in use", "EMAIL_ALREADY_EXISTS");
    }

    const passwordHash = await hashPassword(input.password);
    const result = await prisma.$transaction(async (tx) => {
      const account = await tx.platformAccount.create({
        data: {
          fullName: input.fullName,
          companyName: input.companyName,
          email: input.email,
          phone: input.phone,
          city: input.city,
          location: input.location,
          passwordHash,
          accountType: input.accountType,
          primaryRole: input.businessRole,
          registrationKind: input.registrationKind,
          preferredLocale: input.preferredLocale,
        },
      });
      const organization = await tx.organization.create({
        data: {
          type: input.accountType,
          businessRole: input.businessRole,
          legalName: input.companyName,
          displayName: input.companyName,
          countryCode: "SA",
        },
      });
      await tx.membership.create({
        data: {
          organizationId: organization.id,
          accountId: account.id,
          role: "OWNER",
          businessRole: input.businessRole,
        },
      });
      return { account, organization };
    });

    await writeSecurityAudit(result.account.id, "ACCOUNT_REGISTERED", {
      registrationKind: input.registrationKind,
      primaryRole: input.businessRole,
    });

    // Verification is delivered in the background: a mail outage must not
    // roll back an already-created account and organization.
    try {
      await deliverEmailCode(result.account, "verify");
    } catch (error) {
      console.warn("[auth] verification email could not be sent:", (error as Error).message);
    }

    res.status(201).json({
      ...(await makeSession(result.account, req)),
      organization: result.organization,
    });
  }),
);

authRouter.post(
  "/login",
  asyncRoute(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const account = await findAccountByEmail(input.email);
    if (account) {
      assertAccountActive(account);
    }
    const verification = account
      ? await verifyPassword(input.password, account.passwordHash)
      : { valid: await bcrypt.compare(input.password, DUMMY_PASSWORD_HASH) };

    if (!account || !verification.valid) {
      if (account) await recordFailedLogin(account.id);
      throw new ApiError(401, "Invalid credentials", "INVALID_CREDENTIALS");
    }
    if (verification.upgradedHash) {
      await prisma.platformAccount.update({
        where: { id: account.id },
        data: { passwordHash: verification.upgradedHash },
      });
      await writeSecurityAudit(account.id, "PASSWORD_HASH_UPGRADED");
    }
    if (config.requireEmailVerification && !account.emailVerifiedAt) {
      throw new ApiError(403, "يرجى التحقق من بريدك الإلكتروني أولًا", "EMAIL_NOT_VERIFIED");
    }

    await clearLoginFailures(account.id);

    if (account.twoFactorEnabled) {
      res.json({
        twoFactorRequired: true,
        challenge: await issueTwoFactorChallenge(account.id),
      });
      return;
    }
    if (config.requireAdminTotp && account.isPlatformAdmin) {
      res.json({
        twoFactorRequired: true,
        enrollmentRequired: true,
        challenge: await issueTwoFactorChallenge(account.id),
      });
      return;
    }
    res.json(await makeSession(account, req));
  }),
);

authRouter.post(
  "/2fa/verify",
  asyncRoute(async (req, res) => {
    const input = twoFactorChallengeSchema.parse(req.body);
    const account = await resolveChallengeAccount(input.challenge);
    if (!account.twoFactorEnabled) {
      throw new ApiError(400, "التحقق الثنائي غير مفعّل لهذا الحساب", "TOTP_NOT_ENABLED");
    }

    let recoveryCodeUsed = false;
    if (!totpMatches(account, input.code)) {
      const hash = recoveryCodeHash(input.code);
      const hashes = recoveryHashes(account);
      if (!hashes.includes(hash)) {
        throw new ApiError(401, "رمز التحقق غير صالح", "INVALID_2FA_CODE");
      }
      await prisma.platformAccount.update({
        where: { id: account.id },
        data: { recoveryCodeHashes: hashes.filter((item) => item !== hash) },
      });
      recoveryCodeUsed = true;
    }

    await clearLoginFailures(account.id);
    await writeSecurityAudit(account.id, "TOTP_VERIFIED", { recoveryCodeUsed });
    res.json({ ...(await makeSession(account, req)), recoveryCodeUsed });
  }),
);

authRouter.post(
  "/2fa/enroll",
  asyncRoute(async (req, res) => {
    const input = twoFactorEnrollSchema.parse(req.body ?? {});
    const account = await resolveTwoFactorActor(req, input.challenge);
    if (!account) throw new ApiError(401, "Login required", "UNAUTHORIZED");
    const secret = generateTotpSecret();
    await prisma.platformAccount.update({
      where: { id: account.id },
      data: { totpSecret: encryptTotpSecret(secret) },
    });
    await writeSecurityAudit(account.id, "TOTP_ENROLLMENT_STARTED");
    res.json({
      secret,
      uri: totpUri(secret, account.email ?? ""),
      ...(input.challenge ? { challenge: input.challenge } : {}),
    });
  }),
);

authRouter.post(
  "/2fa/confirm",
  asyncRoute(async (req, res) => {
    const input = twoFactorEnrollSchema.parse(req.body);
    const account = await resolveTwoFactorActor(req, input.challenge);
    if (!account) throw new ApiError(401, "Login required", "UNAUTHORIZED");
    if (!account.totpSecret || !totpMatches(account, input.code)) {
      throw new ApiError(400, "رمز التحقق غير صالح", "INVALID_2FA_CODE");
    }
    const { codes, hashes } = generateRecoveryCodes();
    const updated = await prisma.platformAccount.update({
      where: { id: account.id },
      data: { twoFactorEnabled: true, recoveryCodeHashes: hashes },
      select: accountSelect,
    });
    await clearLoginFailures(account.id);
    await writeSecurityAudit(account.id, "TOTP_ENABLED");
    res.json({
      recoveryCodes: codes,
      ...(input.challenge
        ? await makeSession(updated, req)
        : { ok: true, account: toClientAccount(updated) }),
    });
  }),
);

authRouter.post(
  "/2fa/disable",
  authenticate,
  asyncRoute(async (req, res) => {
    const input = twoFactorDisableSchema.parse(req.body);
    const account = await findAccountById(requireAccount(req).id);
    if (!account) throw new ApiError(401, "الحساب غير موجود", "UNAUTHORIZED");
    if (!(await verifyPassword(input.password, account.passwordHash)).valid) {
      throw new ApiError(401, "كلمة المرور غير صحيحة", "INVALID_PASSWORD");
    }
    if (!totpMatches(account, input.code)) {
      throw new ApiError(400, "رمز التحقق غير صالح", "INVALID_2FA_CODE");
    }
    await prisma.platformAccount.update({
      where: { id: account.id },
      data: { twoFactorEnabled: false, totpSecret: null, recoveryCodeHashes: Prisma.DbNull },
    });
    await writeSecurityAudit(account.id, "TOTP_DISABLED");
    res.json({ ok: true });
  }),
);

authRouter.post(
  "/2fa/recovery-codes",
  authenticate,
  asyncRoute(async (req, res) => {
    const input = z.object({ password: z.string().min(8).max(128) }).parse(req.body);
    const account = await findAccountById(requireAccount(req).id);
    if (!account || !(await verifyPassword(input.password, account.passwordHash)).valid) {
      throw new ApiError(401, "كلمة المرور غير صحيحة", "INVALID_PASSWORD");
    }
    if (!account.twoFactorEnabled) {
      throw new ApiError(400, "التحقق الثنائي غير مفعّل لهذا الحساب", "TOTP_NOT_ENABLED");
    }
    const { codes, hashes } = generateRecoveryCodes();
    await prisma.platformAccount.update({
      where: { id: account.id },
      data: { recoveryCodeHashes: hashes },
    });
    await writeSecurityAudit(account.id, "TOTP_RECOVERY_CODES_REGENERATED");
    res.json({ recoveryCodes: codes });
  }),
);

authRouter.post(
  "/email/verify",
  asyncRoute(async (req, res) => {
    const input = emailCodeSchema.parse(req.body);
    const account = await findAccountByEmail(input.email);
    if (!account) throw new ApiError(400, "رمز التحقق غير صالح أو منتهي", "INVALID_OTP");
    await consumeEmailCode(account.id, input.code, "verify");
    await prisma.platformAccount.update({
      where: { id: account.id },
      data: { emailVerifiedAt: new Date() },
    });
    await writeSecurityAudit(account.id, "EMAIL_VERIFIED");
    res.json({ ok: true });
  }),
);

authRouter.post(
  "/email/resend",
  asyncRoute(async (req, res) => {
    const input = emailRequestSchema.parse(req.body);
    const account = await findAccountByEmail(input.email);
    // Always return the same response so the endpoint cannot enumerate accounts,
    // including when the mail provider is unavailable for an existing account.
    if (account) {
      try {
        await deliverEmailCode(account, "verify");
      } catch (error) {
        console.warn("[auth] verification resend failed:", (error as Error).message);
      }
    }
    res.json({ ok: true });
  }),
);

authRouter.post(
  "/password-reset/request",
  asyncRoute(async (req, res) => {
    const input = emailRequestSchema.parse(req.body);
    const account = await findAccountByEmail(input.email);
    if (account) {
      try {
        await deliverEmailCode(account, "reset");
      } catch (error) {
        console.warn("[auth] password reset email could not be sent:", (error as Error).message);
      }
    }
    res.json({ ok: true });
  }),
);

authRouter.post(
  "/password-reset/confirm",
  asyncRoute(async (req, res) => {
    const input = passwordResetConfirmSchema.parse(req.body);
    await assertStrongPassword(input.password);
    const account = await findAccountByEmail(input.email);
    if (!account) throw new ApiError(400, "رمز التحقق غير صالح أو منتهي", "INVALID_OTP");
    await consumeEmailCode(account.id, input.code, "reset");
    const passwordHash = await hashPassword(input.password);
    await prisma.$transaction([
      prisma.platformAccount.update({
        where: { id: account.id },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
      prisma.refreshToken.updateMany({
        where: { accountId: account.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await writeSecurityAudit(account.id, "PASSWORD_RESET_COMPLETED");
    res.json({ ok: true });
  }),
);

authRouter.get(
  "/sessions",
  authenticate,
  asyncRoute(async (req, res) => {
    res.json({ sessions: await listSessions(requireAccount(req).id) });
  }),
);

authRouter.delete(
  "/sessions/:id",
  authenticate,
  asyncRoute(async (req, res) => {
    const id = String(req.params.id ?? "");
    await revokeSessionById(requireAccount(req).id, id);
    await writeSecurityAudit(requireAccount(req).id, "SESSION_REVOKED", { sessionId: id });
    res.json({ ok: true });
  }),
);

authRouter.post(
  "/sessions/revoke-others",
  authenticate,
  asyncRoute(async (req, res) => {
    const input = refreshTokenSchema.parse(req.body);
    const accountId = requireAccount(req).id;
    // Verify the presented refresh token belongs to this account before revoking siblings.
    const ownerId = await getSessionAccountId(input.refreshToken);
    if (ownerId !== accountId) {
      throw new ApiError(401, "جلسة الدخول غير صالحة", "UNAUTHORIZED");
    }
    await revokeOtherSessions(accountId, input.refreshToken);
    res.json({ ok: true });
  }),
);

authRouter.post(
  "/refresh",
  asyncRoute(async (req, res) => {
    const input = refreshTokenSchema.parse(req.body);
    const session = await rotateSession(input.refreshToken, requestMetadata(req));
    res.json({
      token: session.token,
      refreshToken: session.refreshToken,
      account: toClientAccount(session.account),
    });
  }),
);

authRouter.post(
  "/logout",
  asyncRoute(async (req, res) => {
    const input = refreshTokenSchema.parse(req.body);
    await revokeSession(input.refreshToken);
    res.json({ ok: true });
  }),
);

authRouter.get(
  "/me",
  authenticate,
  asyncRoute(async (req, res) => {
    const auth = requireAccount(req);
    const account = await prisma.platformAccount.findUnique({
      where: { id: auth.id },
      select: {
        id: true,
        fullName: true,
        companyName: true,
        email: true,
        accountType: true,
        createdAt: true,
        isPlatformAdmin: true,
        status: true,
        platformRole: true,
        primaryRole: true,
        registrationKind: true,
        preferredLocale: true,
        emailVerifiedAt: true,
        twoFactorEnabled: true,
        memberships: {
          where: { status: "ACTIVE" },
          select: {
            id: true,
            role: true,
            businessRole: true,
            status: true,
            organization: {
              select: {
                id: true,
                type: true,
                businessRole: true,
                legalName: true,
                displayName: true,
                countryCode: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!account) {
      throw new ApiError(401, "الحساب غير موجود", "UNAUTHORIZED");
    }

    const roles: PlatformRole[] = account.isPlatformAdmin
      ? ["PLATFORM_ADMIN", ...(account.platformRole ? [account.platformRole] : [])]
      : [
          ...account.memberships.map((membership) => membership.role),
          ...account.memberships
            .map((membership) => membership.businessRole)
            .filter((item): item is BusinessRole => Boolean(item)),
          account.primaryRole,
        ];
    const role = account.isPlatformAdmin
      ? "PLATFORM_ADMIN"
      : account.registrationKind
        ? REGISTRATION_ACCOUNT_KIND_ROLES[account.registrationKind].businessRole
        : highestRole(roles) ?? "MEMBER";
    const permissions = account.isPlatformAdmin
      ? effectivePermissions({ role: "PLATFORM_ADMIN", isPlatformAdmin: true })
      : account.registrationKind
        ? effectivePermissions({
            role,
            isPlatformAdmin: false,
            registrationKind: account.registrationKind,
            accountType: account.accountType,
          })
        : effectivePermissions({
            role: highestRole(roles) ?? "MEMBER",
            isPlatformAdmin: false,
            businessRole: account.primaryRole,
            accountType: account.accountType,
          });

    res.json({
      account: {
        ...toClientAccount(account),
        isPlatformAdmin: account.isPlatformAdmin,
        status: account.status,
        emailVerifiedAt: account.emailVerifiedAt?.toISOString() ?? null,
        twoFactorEnabled: account.twoFactorEnabled,
      },
      role,
      businessRole: account.platformRole ?? account.primaryRole,
      permissions,
      memberships: account.memberships.map((membership) => {
        const memberPerms = account.isPlatformAdmin
          ? effectivePermissions({ role: "PLATFORM_ADMIN", isPlatformAdmin: true })
          : account.registrationKind
            ? effectivePermissions({
                role: membership.role,
                isPlatformAdmin: false,
                registrationKind: account.registrationKind,
                organizationType: membership.organization.type,
              })
            : effectivePermissions({
                role: membership.role,
                isPlatformAdmin: false,
                businessRole: membership.businessRole ?? membership.organization.businessRole ?? null,
                organizationType: membership.organization.type,
              });
        return {
          id: membership.id,
          organizationId: membership.organization.id,
          role: membership.role,
          businessRole: membership.businessRole ?? membership.organization.businessRole ?? null,
          status: membership.status,
          organization: membership.organization,
          permissions: memberPerms,
        };
      }),
      organizations: account.memberships.map((membership) => ({
        ...membership.organization,
        role: membership.role,
        businessRole: membership.businessRole ?? membership.organization.businessRole ?? null,
      })),
    });
  }),
);

authRouter.patch(
  "/preferences",
  authenticate,
  asyncRoute(async (req, res) => {
    const auth = requireAccount(req);
    const input = z.object({ preferredLocale: z.enum(["ar", "en"]) }).parse(req.body);
    const updated = await prisma.platformAccount.update({
      where: { id: auth.id },
      data: { preferredLocale: input.preferredLocale },
      select: { id: true, preferredLocale: true },
    });
    res.json({ account: updated });
  }),
);
