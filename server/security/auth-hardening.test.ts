import assert from "node:assert/strict";
import test from "node:test";

import bcrypt from "bcryptjs";

import {
  assertOtpAvailable,
  generateOtp,
  hashOtp,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  safeOtpEqual,
} from "./otp.js";
import {
  checkPasswordRules,
  hashPassword,
  verifyPassword,
} from "./password.js";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  recoveryCodeHash,
  totpUri,
  verifyTotp,
} from "./totp.js";

test("password rules require length, complexity and an uncommon value", () => {
  assert.equal(checkPasswordRules("StrongPass123!").valid, true);
  assert.equal(checkPasswordRules("password123").valid, false);
  assert.equal(checkPasswordRules("Short1!").valid, false);
  assert.equal(checkPasswordRules("alllowercase1!").valid, false);
  assert.equal(checkPasswordRules("ALLUPPERCASE1!").valid, false);
  assert.equal(checkPasswordRules("NoDigitsHere!!").valid, false);
  assert.equal(checkPasswordRules("NoSymbols1234").valid, false);
});

test("password hashing verifies and transparently upgrades legacy hashes", async () => {
  const hash = await hashPassword("StrongPass123!");
  const verified = await verifyPassword("StrongPass123!", hash);
  assert.equal(verified.valid, true);
  assert.equal(verified.upgradedHash, undefined);

  const wrong = await verifyPassword("WrongPass123!", hash);
  assert.equal(wrong.valid, false);

  // A cost-4 bcrypt hash is below the configured production/development cost.
  const legacy = await bcrypt.hash("StrongPass123!", 4);
  const upgraded = await verifyPassword("StrongPass123!", legacy);
  assert.equal(upgraded.valid, true);
  assert.ok(upgraded.upgradedHash);
  assert.notEqual(upgraded.upgradedHash, legacy);
});

test("OTP codes are 6 digits, hashed per account and compared in constant time", () => {
  for (let i = 0; i < 20; i += 1) {
    assert.match(generateOtp(), /^\d{6}$/);
  }
  const accountA = hashOtp("123456", "account-a");
  const accountB = hashOtp("123456", "account-b");
  assert.notEqual(accountA, accountB);
  assert.notEqual(hashOtp("654321", "account-a"), accountA);
  assert.equal(hashOtp("123456", "account-a"), accountA);
  assert.equal(safeOtpEqual(accountA, hashOtp("123456", "account-a")), true);
  assert.equal(safeOtpEqual(accountA, accountB), false);
  assert.equal(OTP_MAX_ATTEMPTS, 5);
  assert.equal(OTP_TTL_MS, 10 * 60 * 1000);
});

test("OTP resend cooldown rejects a recent code", () => {
  assert.doesNotThrow(() => assertOtpAvailable(null));
  assert.doesNotThrow(() => assertOtpAvailable({ createdAt: new Date(Date.now() - OTP_RESEND_COOLDOWN_MS - 1), consumedAt: null }));
  assert.throws(
    () => assertOtpAvailable({ createdAt: new Date(), consumedAt: null }),
    /transferred| sent |تم إرسال/,
  );
});

test("TOTP secrets encrypt, decrypt and produce RFC 6238 compatible codes", () => {
  const secret = generateTotpSecret();
  assert.match(secret, /^[A-Z2-7]+$/);
  assert.equal(secret.length, 32); // 20 random bytes → 32 base32 characters
  assert.equal(decryptTotpSecret(encryptTotpSecret(secret)), secret);
  assert.match(totpUri(secret, "user@example.com"), /^otpauth:\/\/totp\//);

  // RFC 6238 test vector for secret "12345678901234567890" at T=59s:
  // the 8-digit code is 94287082, so the 6-digit code is its last 6 digits.
  const originalNow = Date.now;
  try {
    Date.now = () => 59_000;
    assert.equal(verifyTotp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "287082"), true);
    assert.equal(verifyTotp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "000000"), false);
  } finally {
    Date.now = originalNow;
  }
  assert.equal(verifyTotp(secret, "12345"), false);
});

test("recovery codes hash consistently and normalize case/separators", () => {
  const { codes, hashes } = generateRecoveryCodes(4);
  assert.equal(codes.length, 4);
  assert.equal(hashes.length, 4);
  codes.forEach((code, index) => {
    assert.equal(recoveryCodeHash(code), hashes[index]);
    assert.equal(recoveryCodeHash(code.toLowerCase()), hashes[index]);
  });
});
