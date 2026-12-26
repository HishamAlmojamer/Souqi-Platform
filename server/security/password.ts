import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";

import { config } from "../config.js";
import { ApiError } from "../http.js";

const COMMON_PASSWORDS = new Set([
  "password",
  "password123",
  "password1234",
  "password12345",
  "123456789",
  "1234567890",
  "123456789012",
  "qwerty123",
  "qwerty12345",
  "admin12345",
  "letmein123",
  "welcome123",
  "safeer12345",
  "p@ssw0rd123",
]);

export interface PasswordRuleResult {
  length: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
  symbol: boolean;
  uncommon: boolean;
  valid: boolean;
}

export function checkPasswordRules(value: string): PasswordRuleResult {
  const rules = {
    length: value.length >= 12 && value.length <= 128,
    upper: /[A-Z]/.test(value),
    lower: /[a-z]/.test(value),
    digit: /\d/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
    uncommon: value.length > 0 && !COMMON_PASSWORDS.has(value.toLowerCase()),
  };
  return { ...rules, valid: Object.values(rules).every(Boolean) };
}

/** HIBP k-anonymity: only the first 5 characters of the SHA-1 hash leave the server. */
export async function isPwnedPassword(value: string): Promise<boolean> {
  const digest = createHash("sha1").update(value).digest("hex").toUpperCase();
  const prefix = digest.slice(0, 5);
  const suffix = digest.slice(5);

  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "user-agent": "safeer-api-password-check" },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error(`HIBP responded ${response.status}`);
    const body = await response.text();
    return body.split("\n").some((line) => line.split(":")[0]?.trim().toUpperCase() === suffix);
  } catch (error) {
    if (config.isProduction) {
      throw new ApiError(503, "تعذر التحقق من كلمة المرور، حاول لاحقًا", "PASSWORD_CHECK_UNAVAILABLE");
    }
    console.warn("[password] breached-password check unavailable:", (error as Error).message);
    return false;
  }
}

export async function assertStrongPassword(value: string): Promise<void> {
  if (!checkPasswordRules(value).valid) {
    throw new ApiError(
      400,
      "كلمة المرور يجب أن تحتوي 12 حرفًا على الأقل، وحرفًا كبيرًا وصغيرًا ورقمًا ورمزًا خاصًا، وأن لا تكون شائعة",
      "WEAK_PASSWORD",
    );
  }
  if (config.passwordBreachCheck && (await isPwnedPassword(value))) {
    throw new ApiError(400, "كلمة المرور ظهرت في تسريب سابق، اختر كلمة مرور أخرى", "BREACHED_PASSWORD");
  }
}

export async function hashPassword(value: string): Promise<string> {
  return bcrypt.hash(value, config.passwordBcryptCost);
}

/** Verifies a password and marks legacy/lower-cost hashes for transparent rehash. */
export async function verifyPassword(
  value: string,
  hash: string,
): Promise<{ valid: boolean; upgradedHash?: string }> {
  const valid = await bcrypt.compare(value, hash);
  if (!valid) return { valid: false };
  const cost = Number(/^\$2[aby]\$(\d{2})\$/.exec(hash)?.[1] ?? 0);
  if (cost > 0 && cost < config.passwordBcryptCost) {
    return { valid: true, upgradedHash: await hashPassword(value) };
  }
  return { valid: true };
}
