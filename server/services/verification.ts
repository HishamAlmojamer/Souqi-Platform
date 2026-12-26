import { config } from "../config.js";
import { prisma } from "../db.js";
import { ApiError } from "../http.js";
import {
  assertOtpAvailable,
  generateOtp,
  hashOtp,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  safeOtpEqual,
} from "../security/otp.js";
import { sendEmail } from "./email.js";

export type EmailCodePurpose = "verify" | "reset";

function codeHash(accountId: string, purpose: EmailCodePurpose, code: string) {
  // Purpose is part of the HMAC input so a reset code cannot verify an email and vice versa.
  return hashOtp(code, `${accountId}:${purpose}`);
}

/** Creates a short-lived, single-use OTP and delivers it by email. */
export async function issueEmailCode(
  account: { id: string; email: string },
  purpose: EmailCodePurpose,
): Promise<void> {
  if (config.isProduction && !config.email.resendApiKey) {
    throw new ApiError(503, "خدمة البريد غير مهيأة", "EMAIL_SERVICE_UNAVAILABLE");
  }

  const latest = await prisma.emailVerificationCode.findFirst({
    where: { accountId: account.id, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, consumedAt: true },
  });
  assertOtpAvailable(latest);

  const code = generateOtp();
  await prisma.emailVerificationCode.create({
    data: {
      accountId: account.id,
      codeHash: codeHash(account.id, purpose, code),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });

  const subject =
    purpose === "verify"
      ? "سفير - رمز التحقق من البريد الإلكتروني"
      : "سفير - رمز إعادة تعيين كلمة المرور";
  const text =
    purpose === "verify"
      ? `رمز التحقق الخاص بك هو ${code}\nصالح لمدة 10 دقائق. لا تشاركه مع أي شخص.`
      : `رمز إعادة تعيين كلمة المرور هو ${code}\nصالح لمدة 10 دقائق. لا تشاركه مع أي شخص.`;

  await sendEmail({ to: account.email, subject, text });
}

/** Atomically consumes the newest valid OTP, incrementing the attempt counter on failure. */
export async function consumeEmailCode(
  accountId: string,
  code: string,
  purpose: EmailCodePurpose,
): Promise<void> {
  const record = await prisma.emailVerificationCode.findFirst({
    where: { accountId, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, codeHash: true, attempts: true },
  });
  if (!record || record.attempts >= OTP_MAX_ATTEMPTS) {
    throw new ApiError(400, "رمز التحقق غير صالح أو منتهي", "INVALID_OTP");
  }

  if (!safeOtpEqual(record.codeHash, codeHash(accountId, purpose, code))) {
    await prisma.emailVerificationCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw new ApiError(400, "رمز التحقق غير صالح أو منتهي", "INVALID_OTP");
  }

  const claimed = await prisma.emailVerificationCode.updateMany({
    where: { id: record.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new ApiError(400, "رمز التحقق غير صالح أو منتهي", "INVALID_OTP");
  }
}
