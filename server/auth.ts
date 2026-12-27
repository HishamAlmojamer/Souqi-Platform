import type {
  AccountStatus,
  BusinessRole,
  MembershipRole,
  OrganizationStatus,
  OrganizationType,
  RegistrationAccountKind,
} from "@prisma/client";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { ApiError, asyncRoute } from "./http.js";
import { writeAudit } from "./domain/events.js";

function getSecretKey() {
  return new TextEncoder().encode(config.jwtSecret);
}

export interface AuthAccount {
  id: string;
  accountType: "BUYER" | "SUPPLIER";
  isPlatformAdmin: boolean;
  status: AccountStatus;
  platformRole: BusinessRole | null;
  primaryRole: BusinessRole;
  registrationKind: RegistrationAccountKind | null;
  preferredLocale: string;
}

export interface OrganizationContext {
  id: string;
  type: OrganizationType;
  businessRole?: BusinessRole | null;
  status: OrganizationStatus;
  legalName: string;
  displayName: string;
  countryCode: string;
}

export interface AccessContext {
  organizationId: string;
  role: MembershipRole;
  businessRole?: BusinessRole | null;
  registrationKind?: RegistrationAccountKind | null;
  organization: OrganizationContext;
  isPlatformAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      account?: AuthAccount;
    }
  }
}

// jose v6 is ESM-only. TypeScript's CommonJS output rewrites import("jose")
// into require("jose"), which fails with ERR_REQUIRE_ESM on Vercel's Node
// runtime. Indirect evaluation keeps a genuine dynamic ESM import.
const importEsmModule = new Function("specifier", "return import(specifier)") as (
  specifier: string,
) => Promise<typeof import("jose")>;

async function getJose() {
  return importEsmModule("jose");
}

export async function issueToken(account: AuthAccount): Promise<string> {
  const jose = await getJose();
  return new jose.SignJWT({
    accountType: account.accountType,
    isPlatformAdmin: account.isPlatformAdmin,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(account.id)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getSecretKey());
}

export async function issueTwoFactorChallenge(accountId: string): Promise<string> {
  const jose = await getJose();
  return new jose.SignJWT({ purpose: "2fa" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(accountId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(getSecretKey());
}

export async function verifyTwoFactorChallenge(token: string): Promise<string> {
  const jose = await getJose();
  const { payload } = await jose.jwtVerify(token, getSecretKey(), { algorithms: ["HS256"] });
  if (payload.purpose !== "2fa" || !payload.sub) {
    throw new ApiError(401, "طلب التحقق الثنائي غير صالح", "INVALID_2FA_CHALLENGE");
  }
  return payload.sub;
}

const refreshTokenTtlMs = 30 * 24 * 60 * 60 * 1000;

export interface SessionMetadata {
  deviceId?: string;
  userAgent?: string;
  ipAddress?: string;
}

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionMetadata(input: {
  header: (name: string) => string | undefined;
  ip?: string;
}): SessionMetadata {
  const deviceId = input.header("x-device-id")?.trim().slice(0, 120) || undefined;
  const userAgent = input.header("user-agent")?.trim().slice(0, 300) || undefined;
  return { deviceId, userAgent, ipAddress: input.ip?.slice(0, 64) || undefined };
}

async function revokeFamily(familyId: string, accountId: string, reason: string) {
  await prisma.refreshToken.updateMany({
    where: { familyId, accountId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await writeAudit({
    actorAccountId: accountId,
    action: "SESSION_FAMILY_REVOKED",
    resourceType: "RefreshToken",
    resourceId: familyId,
    metadata: { reason },
  }).catch((error) => console.warn("[auth] audit write failed:", (error as Error).message));
}

export async function issueSession(account: AuthAccount, metadata: SessionMetadata = {}) {
  const token = await issueToken(account);
  const refreshToken = randomBytes(32).toString("base64url");
  await prisma.refreshToken.create({
    data: {
      accountId: account.id,
      tokenHash: hashRefreshToken(refreshToken),
      familyId: randomUUID(),
      deviceId: metadata.deviceId,
      userAgent: metadata.userAgent,
      ipAddress: metadata.ipAddress,
      expiresAt: new Date(Date.now() + refreshTokenTtlMs),
    },
  });
  return { token, refreshToken };
}

export async function rotateSession(refreshToken: string, metadata: SessionMetadata = {}) {
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(refreshToken) },
  });
  if (!stored) {
    throw new ApiError(401, "جلسة الدخول غير صالحة أو منتهية", "UNAUTHORIZED");
  }
  // Presenting an already-rotated token means it was stolen and replayed: revoke the whole family.
  if (stored.revokedAt) {
    if (stored.familyId) await revokeFamily(stored.familyId, stored.accountId, "refresh_token_reuse");
    throw new ApiError(401, "جلسة الدخول غير صالحة أو منتهية", "SESSION_REUSE_DETECTED");
  }
  if (stored.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(401, "جلسة الدخول غير صالحة أو منتهية", "UNAUTHORIZED");
  }
  if (stored.deviceId && metadata.deviceId && stored.deviceId !== metadata.deviceId) {
    if (stored.familyId) await revokeFamily(stored.familyId, stored.accountId, "device_mismatch");
    throw new ApiError(401, "جلسة الدخول غير صالحة أو منتهية", "DEVICE_MISMATCH");
  }

  const account = await prisma.platformAccount.findUnique({
    where: { id: stored.accountId },
    select: {
      id: true,
      accountType: true,
      isPlatformAdmin: true,
      status: true,
      platformRole: true,
      primaryRole: true,
      registrationKind: true,
      preferredLocale: true,
    },
  });
  if (!account) {
    throw new ApiError(401, "الحساب غير موجود", "UNAUTHORIZED");
  }
  if (account.status === "SUSPENDED") {
    throw new ApiError(403, "تم تعليق هذا الحساب", "ACCOUNT_SUSPENDED");
  }

  const deviceId = metadata.deviceId ?? stored.deviceId ?? undefined;
  const session = await prisma.$transaction(async (tx) => {
    await tx.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    const token = await issueToken(account);
    const nextRefreshToken = randomBytes(32).toString("base64url");
    await tx.refreshToken.create({
      data: {
        accountId: account.id,
        tokenHash: hashRefreshToken(nextRefreshToken),
        familyId: stored.familyId ?? stored.id,
        deviceId,
        userAgent: metadata.userAgent ?? stored.userAgent ?? undefined,
        ipAddress: metadata.ipAddress ?? stored.ipAddress ?? undefined,
        expiresAt: new Date(Date.now() + refreshTokenTtlMs),
      },
    });
    return { token, refreshToken: nextRefreshToken };
  });
  return { ...session, account };
}

export async function getSessionAccountId(refreshToken: string): Promise<string | null> {
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(refreshToken) },
    select: { accountId: true },
  });
  return stored?.accountId ?? null;
}

export async function revokeSession(refreshToken: string) {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashRefreshToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function listSessions(accountId: string) {
  const sessions = await prisma.refreshToken.findMany({
    where: { accountId, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, deviceId: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true },
    orderBy: { createdAt: "desc" },
  });
  return sessions.map((session) => ({
    id: session.id,
    deviceId: session.deviceId,
    userAgent: session.userAgent,
    ipAddress: session.ipAddress,
    createdAt: session.createdAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
  }));
}

export async function revokeSessionById(accountId: string, sessionId: string) {
  const result = await prisma.refreshToken.updateMany({
    where: { id: sessionId, accountId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (result.count === 0) throw new ApiError(404, "الجلسة غير موجودة", "NOT_FOUND");
}

export async function revokeOtherSessions(accountId: string, currentRefreshToken: string) {
  const current = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(currentRefreshToken) },
    select: { id: true },
  });
  await prisma.refreshToken.updateMany({
    where: {
      accountId,
      revokedAt: null,
      ...(current ? { id: { not: current.id } } : {}),
    },
    data: { revokedAt: new Date() },
  });
}

/** Resolve the account behind a Bearer access token, for routes that also
 *  support an unauthenticated 2FA challenge and therefore cannot use the
 *  `authenticate` middleware unconditionally. */
export async function accountFromBearer(
  req: { header: (name: string) => string | undefined },
): Promise<AuthAccount> {
  const authorization = req.header("Authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

  if (!token) {
    throw new ApiError(401, "Login required", "UNAUTHORIZED");
  }

  try {
    const jose = await getJose();
    const { payload } = await jose.jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (!payload.sub) {
      throw new Error("Missing subject");
    }

    const account = await prisma.platformAccount.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        accountType: true,
        isPlatformAdmin: true,
        status: true,
        platformRole: true,
        primaryRole: true,
        registrationKind: true,
        preferredLocale: true,
      },
    });
    if (!account) {
      throw new Error("Unknown account");
    }
    if (account.status === "SUSPENDED") {
      throw new ApiError(403, "تم تعليق هذا الحساب", "ACCOUNT_SUSPENDED");
    }
    return account;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(401, "Invalid or expired session", "UNAUTHORIZED");
  }
}

export const authenticate: RequestHandler = asyncRoute(async (req, _res, next) => {
  req.account = await accountFromBearer(req);
  next();
});

export function requireAccount(req: { account?: AuthAccount }): AuthAccount {
  if (!req.account) {
    throw new ApiError(401, "Login required", "UNAUTHORIZED");
  }
  return req.account;
}

export function requirePlatformAdmin(req: { account?: AuthAccount }): AuthAccount {
  const account = requireAccount(req);
  if (!account.isPlatformAdmin) {
    throw new ApiError(403, "Administrator access required", "FORBIDDEN");
  }
  return account;
}

export async function requireOrgAccess(
  req: { account?: AuthAccount },
  organizationId: string,
  allowedRoles?: readonly MembershipRole[],
): Promise<AccessContext> {
  const account = requireAccount(req);
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      type: true,
      businessRole: true,
      status: true,
      legalName: true,
      displayName: true,
      countryCode: true,
    },
  });

  if (!organization || organization.status !== "ACTIVE") {
    throw new ApiError(404, "Organization not found or inactive", "NOT_FOUND");
  }

  if (account.isPlatformAdmin) {
    return {
      organizationId,
      role: "ADMIN",
      businessRole: account.platformRole ?? "SUPER_ADMIN",
      registrationKind: account.registrationKind,
      organization,
      isPlatformAdmin: true,
    };
  }

  const membership = await prisma.membership.findUnique({
    where: {
      organizationId_accountId: { organizationId, accountId: account.id },
    },
    select: { role: true, businessRole: true, status: true },
  });

  if (!membership || membership.status !== "ACTIVE") {
    throw new ApiError(403, "You do not have access to this organization", "FORBIDDEN");
  }
  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new ApiError(403, "Your current role does not have this permission", "FORBIDDEN");
  }

  return {
    organizationId,
    role: membership.role,
    businessRole: membership.businessRole ?? organization.businessRole ?? account.primaryRole,
    registrationKind: account.registrationKind,
    organization,
    isPlatformAdmin: false,
  };
}
