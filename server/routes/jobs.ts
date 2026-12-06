import { timingSafeEqual } from "node:crypto";
import { Router, type Request } from "express";

import { config } from "../config.js";
import { ApiError, asyncRoute } from "../http.js";
import { runOutboxOnce } from "../services/outbox.js";

export const jobsRouter = Router();

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

function assertCronAuthorized(req: Request): void {
  const secret = config.outbox.cronSecret;
  if (!secret) {
    if (config.isProduction) {
      throw new ApiError(503, "CRON_SECRET is not configured", "CRON_NOT_CONFIGURED");
    }
    return;
  }
  const header = req.header("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!safeEqual(token, secret)) {
    throw new ApiError(401, "Invalid cron authorization", "UNAUTHORIZED");
  }
}

async function handleOutboxCron(req: Request, res: import("express").Response) {
  assertCronAuthorized(req);
  const result = await runOutboxOnce();
  res.json(result);
}

jobsRouter.get("/cron/outbox", asyncRoute(handleOutboxCron));
jobsRouter.post("/cron/outbox", asyncRoute(handleOutboxCron));
