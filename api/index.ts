import type { ApiRequest, ApiResponse } from "../server/memory-api";
import { app } from "../server-dist/server/index.js";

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

  try {
    return app(req as never, res as never);
  } catch (error) {
    sendJson(res, 500, {
      error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    });
  }
}
