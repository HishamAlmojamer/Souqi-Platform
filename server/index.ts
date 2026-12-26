import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { config } from "./config.js";
import { disconnectDatabase, prisma } from "./db.js";
import { ApiError, asyncRoute, errorHandler } from "./http.js";
import { adminRouter } from "./routes/admin.js";
import { aiRouter } from "./routes/ai.js";
import { businessRouter } from "./routes/business.js";
import { financeRouter } from "./routes/finance.js";
import { authRouter } from "./routes/auth.js";
import { escrowRouter } from "./routes/escrow.js";
import { factoriesRouter } from "./routes/factories.js";
import { industriesRouter } from "./routes/industries.js";
import { integrationsRouter } from "./routes/integrations.js";
import { manufacturingRouter } from "./routes/manufacturing.js";
import { marketplaceRouter } from "./routes/marketplace.js";
import { wholesaleRouter } from "./routes/wholesale.js";
import { jobsRouter } from "./routes/jobs.js";
import { inspectionsRouter } from "./routes/inspections.js";
import { messagesRouter } from "./routes/messages.js";
import { supportChatsRouter } from "./routes/supportChats.js";
import { notificationsRouter } from "./routes/notifications.js";
import { organizationsRouter } from "./routes/organizations.js";
import { productsRouter } from "./routes/products.js";
import { purchaseOrdersRouter } from "./routes/purchaseOrders.js";
import { quotesRouter } from "./routes/quotes.js";
import { rfqsRouter } from "./routes/rfqs.js";
import { shipmentsRouter } from "./routes/shipments.js";
import { suppliersRouter } from "./routes/suppliers.js";
import { uploadsRouter } from "./routes/uploads.js";
import { adminVerificationRouter, verificationRouter } from "./routes/verification.js";
import { startOutboxWorker } from "./services/outbox.js";

function isLocalDevOrigin(origin: string) {
  try {
    const { hostname, protocol } = new URL(origin);
    if (protocol !== 'http:' && protocol !== 'https:') return false;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return true;
    return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname);
  } catch {
    return false;
  }
}

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.set("json replacer", (_key: string, value: unknown) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  app.use((_req, res, next) => {
    res.setHeader("X-Request-Id", randomUUID());
    next();
  });
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (config.allowedOrigins.length === 0) {
          if (config.isProduction) {
            callback(new ApiError(403, "Origin not allowed. Add the origin to ALLOWED_ORIGINS.", "CORS_ORIGIN_DENIED"));
            return;
          }
          callback(null, true);
          return;
        }
        if (config.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        if (!config.isProduction && isLocalDevOrigin(origin)) {
          callback(null, true);
          return;
        }
        callback(new ApiError(403, "Origin not allowed. Add the origin to ALLOWED_ORIGINS.", "CORS_ORIGIN_DENIED"));
      },
    }),
  );
  app.use(
    express.json({
      limit: config.requestBodyLimit,
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );

  if (config.logRequests) {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on("finish", () => {
        const durationMs = Date.now() - start;
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`);
      });
      next();
    });
  }

  if (config.isProduction && config.allowedOrigins.length === 0) {
    console.warn("ALLOWED_ORIGINS is empty in production; cross-origin browser requests will be rejected.");
  }

  const apiLimiter = rateLimit({
    windowMs: config.rateLimitWindowMs,
    limit: config.rateLimitMax,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
  const authLimiter = rateLimit({
    windowMs: config.rateLimitWindowMs,
    limit: config.authRateLimitMax,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      code: "RATE_LIMITED",
      error: "تم تجاوز حد المحاولات، حاول لاحقًا",
      message: "تم تجاوز حد المحاولات، حاول لاحقًا",
    },
  });

  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  const healthHandler = asyncRoute(async (_req, res) => {
    let database: "ok" | "unavailable" = "ok";
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      database = "unavailable";
    }
    res.status(database === "ok" ? 200 : 503).json({
      status: database === "ok" ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      env: config.nodeEnv,
      database,
      commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
    });
  });
  // Unversioned routes stay for backward compatibility; /api/v1 is the stable public surface.
  app.get("/api/health", healthHandler);
  app.get("/api/v1/health", healthHandler);

  app.use("/api", apiLimiter);
  app.use("/api/auth", authLimiter);
  app.use("/api/v1/auth", authLimiter);

  const mountApiRoutes = (prefix: string) => {
    app.use(`${prefix}/auth`, authRouter);
    app.use(prefix, jobsRouter);
    app.use(`${prefix}/organizations`, organizationsRouter);
    app.use(prefix, industriesRouter);
    app.use(prefix, integrationsRouter);
    app.use(prefix, rfqsRouter);
    app.use(prefix, quotesRouter);
    app.use(prefix, purchaseOrdersRouter);
    app.use(prefix, suppliersRouter);
    app.use(prefix, factoriesRouter);
    app.use(prefix, marketplaceRouter);
    app.use(prefix, wholesaleRouter);
    app.use(prefix, manufacturingRouter);
    app.use(prefix, businessRouter);
    app.use(prefix, financeRouter);
    app.use(prefix, aiRouter);
    app.use(prefix, productsRouter);
    app.use(prefix, inspectionsRouter);
    app.use(prefix, messagesRouter);
    app.use(prefix, supportChatsRouter);
    app.use(prefix, escrowRouter);
    app.use(prefix, shipmentsRouter);
    app.use(prefix, notificationsRouter);
    app.use(prefix, uploadsRouter);
    app.use(`${prefix}/admin/verifications`, adminVerificationRouter);
    app.use(`${prefix}/verification`, verificationRouter);
    app.use(prefix, adminRouter);
  };
  mountApiRoutes("/api");
  mountApiRoutes("/api/v1");

  app.use((_req, res) => {
    res.status(404).json({
      code: "NOT_FOUND",
      error: "API endpoint not found",
      message: "API endpoint not found",
    });
  });
  app.use(errorHandler);

  return app;
}

export const app = createApp();

if (require.main === module) {
  (async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      console.log("Database connection verified");
    } catch {
      console.warn("Database connection unavailable. Set DATABASE_URL environment variable.");
    }
  })();
  const server = app.listen(config.port, () => {
    console.log(`Safeer API listening on http://localhost:${config.port}`);
  });
  const stopOutboxWorker = startOutboxWorker();

  async function shutdown(signal: string) {
    console.log(`Received ${signal}, shutting down...`);
    stopOutboxWorker();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
