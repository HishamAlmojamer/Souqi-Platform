import type { ApiRequest, ApiResponse } from "../server/memory-api";

export const config = { api: { bodyParser: false } };

function sendJson(res: ApiResponse, status: number, body: unknown) {
  res.status(status).json(body);
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const path = (req.url ?? "").split("?")[0];

  if (path === "/api/health") {
    sendJson(res, 200, { status: "ok", timestamp: new Date().toISOString() });
    return;
  }

  if (path === "/api/_debug") {
    let prisma = "not-loaded";
    try {
      await import("../server/db");
      prisma = "ok";
    } catch (error) {
      prisma = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
    sendJson(res, 200, {
      databaseUrl: Boolean(process.env.DATABASE_URL),
      jwtSecret: Boolean(process.env.JWT_SECRET),
      prisma,
      nodeEnv: process.env.NODE_ENV ?? "unset",
    });
    return;
  }

  const { app } = await import("../server/index");
  return app(req as never, res as never);
}
