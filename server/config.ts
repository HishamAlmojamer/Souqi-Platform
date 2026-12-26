import dotenv from "dotenv";
dotenv.config();

function requiredEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function optionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function parsePort(): number {
  const raw = process.env.API_PORT?.trim() ?? "4000";
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("API_PORT must be an integer between 1 and 65535");
  }
  return port;
}

function parsePositiveInt(name: string, fallback: number): number {
  const raw = optionalEnv(name);
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

function normalizeOrigin(value: string | undefined): string | undefined {
  const trimmed = value?.trim().replace(/\/+$/, "");
  if (!trimmed) return undefined;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function collectAllowedOrigins(): string[] {
  const configured = (process.env.ALLOWED_ORIGINS ?? "").split(",");
  const platformOrigins = [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
    "souqi-platform-8imq.vercel.app",
    "safeer-platform-8imq.vercel.app",
    "safeer-platform-hcqr.vercel.app",
  ];
  return [
    ...new Set(
      [...configured, ...platformOrigins]
        .map(normalizeOrigin)
        .filter((origin): origin is string => Boolean(origin)),
    ),
  ];
}

const nodeEnv = optionalEnv("NODE_ENV") ?? "development";
const isProduction = nodeEnv === "production";
const allowedOrigins = collectAllowedOrigins();

export const config = {
  nodeEnv,
  isProduction,
  get databaseUrl(): string | undefined {
    return requiredEnv("DATABASE_URL");
  },
  get jwtSecret(): string | undefined {
    const secret = requiredEnv("JWT_SECRET");
    if (secret && secret.length < 32) {
      throw new Error("JWT_SECRET must be at least 32 characters");
    }
    return secret;
  },
  port: parsePort(),
  allowedOrigins,
  appUrl: optionalEnv("APP_URL") ?? allowedOrigins[0] ?? "http://localhost:8081",
  rateLimitWindowMs: parsePositiveInt("RATE_LIMIT_WINDOW_MS", 15 * 60 * 1000),
  rateLimitMax: parsePositiveInt("RATE_LIMIT_MAX", 300),
  authRateLimitMax: parsePositiveInt("AUTH_RATE_LIMIT_MAX", 30),
  passwordBcryptCost: parsePositiveInt("PASSWORD_BCRYPT_COST", isProduction ? 13 : 12),
  passwordBreachCheck:
    (optionalEnv("PASSWORD_BREACH_CHECK") ?? (isProduction ? "true" : "false")) !== "false",
  authLockoutThreshold: parsePositiveInt("AUTH_LOCKOUT_THRESHOLD", 8),
  authLockoutBaseMs: parsePositiveInt("AUTH_LOCKOUT_BASE_MS", 60_000),
  authMaxLockoutMs: parsePositiveInt("AUTH_MAX_LOCKOUT_MS", 24 * 60 * 60 * 1000),
  requireAdminTotp: (optionalEnv("REQUIRE_ADMIN_TOTP") ?? (isProduction ? "true" : "false")) !== "false",
  requireEmailVerification: (optionalEnv("REQUIRE_EMAIL_VERIFICATION") ?? "false") !== "false",
  requireVerificationDocuments: (optionalEnv("VERIFICATION_REQUIRE_DOCUMENTS") ?? "false") !== "false",
  requestBodyLimit: optionalEnv("REQUEST_BODY_LIMIT") ?? "1mb",
  logRequests: optionalEnv("LOG_REQUESTS") !== "false",
  email: {
    resendApiKey: optionalEnv("RESEND_API_KEY"),
    from: optionalEnv("EMAIL_FROM") ?? "Safeer <onboarding@resend.dev>",
  },
  outbox: {
    workerEnabled: (optionalEnv("OUTBOX_WORKER") ?? (isProduction ? "false" : "true")) !== "false",
    intervalMs: parsePositiveInt("OUTBOX_INTERVAL_MS", 15_000),
    batchSize: parsePositiveInt("OUTBOX_BATCH_SIZE", 25),
    maxAttempts: parsePositiveInt("OUTBOX_MAX_ATTEMPTS", 8),
    cronSecret: optionalEnv("CRON_SECRET"),
  },
  storage: {
    mode: (optionalEnv("STORAGE_MODE") ?? "none").toLowerCase(),
    endpoint: optionalEnv("R2_ENDPOINT"),
    bucket: optionalEnv("R2_BUCKET"),
    accessKeyId: optionalEnv("R2_ACCESS_KEY_ID"),
    secretAccessKey: optionalEnv("R2_SECRET_ACCESS_KEY"),
    region: optionalEnv("R2_REGION") ?? "auto",
    uploadUrlTtlSeconds: parsePositiveInt("UPLOAD_URL_TTL_SECONDS", 900),
  },
  stripe: {
    secretKey: optionalEnv("STRIPE_SECRET_KEY"),
    webhookSecret: optionalEnv("STRIPE_WEBHOOK_SECRET"),
  },
  ai: {
    geminiApiKey: optionalEnv("GEMINI_API_KEY"),
    geminiModel: optionalEnv("GEMINI_MODEL") ?? "gemini-2.5-flash",
    windowMs: parsePositiveInt("AI_RATE_LIMIT_WINDOW_MS", 60_000),
    maxRequests: parsePositiveInt("AI_RATE_LIMIT_MAX", 20),
  },
};
