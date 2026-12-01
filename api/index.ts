import type { ApiRequest, ApiResponse } from "../server/memory-api";

export const config = { api: { bodyParser: false } };

type ExpressApp = (req: unknown, res: unknown) => unknown;

let appPromise: Promise<ExpressApp> | null = null;

async function getApp(): Promise<ExpressApp> {
  if (!appPromise) {
    appPromise = import("../server-dist/server/index.js").then((mod: any) => {
      const app = mod.app ?? mod.default?.app ?? mod.default;
      if (typeof app !== "function") {
        throw new Error("Server app export not found");
      }
      return app as ExpressApp;
    });
  }
  return appPromise;
}

function sendJson(res: ApiResponse, status: number, body: unknown) {
  res.status(status).json(body);
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const rawPath = (req.url ?? "/").split("?")[0];
  const path = rawPath.startsWith("/api") ? rawPath : `/api${rawPath === "/" ? "" : rawPath}`;

  if (path === "/api/health") {
    sendJson(res, 200, { status: "ok", timestamp: new Date().toISOString() });
    return;
  }

  try {
    const app = await getApp();
    return await app(req as never, res as never);
  } catch (error) {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    sendJson(res, 500, { error: message, stack });
  }
}
