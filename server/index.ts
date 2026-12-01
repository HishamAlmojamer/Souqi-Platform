import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { config } from "./config.js";
import { disconnectDatabase } from "./db.js";
import { errorHandler } from "./http.js";
import { adminRouter } from "./routes/admin.js";
import { authRouter } from "./routes/auth.js";
import { escrowRouter } from "./routes/escrow.js";
import { industriesRouter } from "./routes/industries.js";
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

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("json replacer", (_key: string, value: unknown) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          config.allowedOrigins.length === 0 ||
          config.allowedOrigins.includes(origin)
        ) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin not allowed"));
      },
    }),
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/organizations", organizationsRouter);
  app.use("/api", industriesRouter);
  app.use("/api", rfqsRouter);
  app.use("/api", quotesRouter);
  app.use("/api", purchaseOrdersRouter);
  app.use("/api", suppliersRouter);
  app.use("/api", productsRouter);
  app.use("/api", inspectionsRouter);
  app.use("/api", messagesRouter);
  app.use("/api", escrowRouter);
  app.use("/api", shipmentsRouter);
  app.use("/api", notificationsRouter);
  app.use("/api", adminRouter);

  app.use((_req, res) => {
    res.status(404).json({
      code: "NOT_FOUND",
      error: "المسار غير موجود",
      message: "المسار غير موجود",
    });
  });
  app.use(errorHandler);

  return app;
}

export const app = createApp();

if (require.main === module) {
  const server = app.listen(config.port, () => {
    console.log(`Souqi API listening on http://localhost:${config.port}`);
  });

  async function shutdown(signal: string) {
    console.log(`Received ${signal}, shutting down...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
