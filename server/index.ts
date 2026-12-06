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
import { manufacturingRouter } from "./routes/manufacturing.js";
import { marketplaceRouter } from "./routes/marketplace.js";
import { wholesaleRouter } from "./routes/wholesale.js";
import { jobsRouter } from "./routes/jobs.js";
import { inspectionsRouter } from "./routes/inspections.js";
import { messagesRouter } from "./routes/messages.js";
import { notificationsRouter } from "./routes/notifications.js";
import { organizationsRouter } from "./routes/organizations.js";
import { productsRouter } from "./routes/products.js";
import { purchaseOrdersRouter } from "./routes/purchaseOrders.js";
import { quotesRouter } from "./routes/quotes.js";
import { rfqsRouter } from "./routes/rfqs.js";
import { shipmentsRouter } from "./routes/shipments.js";
import { suppliersRouter } from "./routes/suppliers.js";
import { uploadsRouter } from "./routes/uploads.js";
import { startOutboxWorker } from "./services/outbox.js";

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
            callback(new ApiError(403, "النطاق غير مسموح. أضف النطاق إلى ALLOWED_ORIGINS.", "CORS_ORIGIN_DENIED"));
            return;
          }
          callback(null, true);
          return;
        }
        if (config.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new ApiError(403, "النطاق غير مسموح. أضف النطاق إلى ALLOWED_ORIGINS.", "CORS_ORIGIN_DENIED"));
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
      error: "ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ² ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ·ط·آ¢ط¢آ¯ ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¥أ¢â‚¬â„¢ ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع† ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¹â€کط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ§",
      message: "ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ² ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ·ط·آ¢ط¢آ¯ ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¥أ¢â‚¬â„¢ ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع† ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¢ط¢آ­ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¹â€کط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ§",
    },
  });

  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  app.get(
    "/api/health",
    asyncRoute(async (_req, res) => {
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
    }),
  );

  app.use("/api", apiLimiter);
  app.use("/api/auth", authLimiter);

  app.use("/api/auth", authRouter);
  app.use("/api", jobsRouter);
  app.use("/api/organizations", organizationsRouter);
  app.use("/api", industriesRouter);
  app.use("/api", rfqsRouter);
  app.use("/api", quotesRouter);
  app.use("/api", purchaseOrdersRouter);
  app.use("/api", suppliersRouter);
  app.use("/api", factoriesRouter);
  app.use("/api", marketplaceRouter);
  app.use("/api", wholesaleRouter);
  app.use("/api", manufacturingRouter);
  app.use("/api", businessRouter);
  app.use("/api", financeRouter);
  app.use("/api", aiRouter);
  app.use("/api", productsRouter);
  app.use("/api", inspectionsRouter);
  app.use("/api", messagesRouter);
  app.use("/api", escrowRouter);
  app.use("/api", shipmentsRouter);
  app.use("/api", notificationsRouter);
  app.use("/api", uploadsRouter);
  app.use("/api", adminRouter);

  app.use((_req, res) => {
    res.status(404).json({
      code: "NOT_FOUND",
      error: "ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ·ط·آ¢ط¢آ¯ ط·آ·ط¢آ·ط·آ·أ¢â‚¬ط›ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ± ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ¯",
      message: "ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ·ط·آ¢ط¢آ¯ ط·آ·ط¢آ·ط·آ·أ¢â‚¬ط›ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ± ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ¯",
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
      console.log("✓ Database connection verified");
    } catch {
      console.error("✗ Database connection failed. Run: docker compose up -d database && npx prisma migrate deploy");
    }
  })();
  const server = app.listen(config.port, () => {
    console.log(`Souqi API listening on http://localhost:${config.port}`);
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
