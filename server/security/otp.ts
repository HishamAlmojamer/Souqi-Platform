import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";

import { config } from "../config.js";
import { ApiError } from "../http.js";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtp(code: string, accountId: string): string {
  return createHmac("sha256", `otp:${accountId}:${config.jwtSecret ?? "dev-only-secret"}`)
    .update(code)
    .digest("hex");
}

export function safeOtpEqual(left: string, right: string): boolean {
  const a = createHash("sha256").update(left).digest();
  const b = createHash("sha256").update(right).digest();
  return timingSafeEqual(a, b);
}

export function assertOtpAvailable(latest: { createdAt: Date; consumedAt: Date | null } | null) {
  if (!latest) return;
  const age = Date.now() - latest.createdAt.getTime();
  if (age < OTP_RESEND_COOLDOWN_MS) {
    throw new ApiError(429, "تم إرسال رمز التحقق بالفعل، انتظر قليلاً", "OTP_RESEND_COOLDOWN");
  }
}
