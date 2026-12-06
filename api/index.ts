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

function sendJson(res: any, status: number, body: unknown) {
  if (res.headersSent) return;
  if (typeof res.status === "function" && typeof res.json === "function") {
    res.status(status).json(body);
    return;
  }
  res.statusCode = status;
  if (typeof res.setHeader === "function") {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
  }
  res.end(JSON.stringify(body));
}

function resolveRequestUrl(req: any): string {
  const originalUrl = typeof req.url === "string" ? req.url : "/";
  const headerPath =
    req.headers?.["x-vercel-original-path"] ??
    req.headers?.["x-original-url"] ??
    req.headers?.["x-rewrite-url"];
  const rawPath = typeof headerPath === "string" ? headerPath : originalUrl;
  const queryIndex = originalUrl.indexOf("?");
  const query = queryIndex >= 0 ? originalUrl.slice(queryIndex) : "";
  const pathOnly = rawPath.split("?")[0] || "/";
  const path = pathOnly.startsWith("/api") ? pathOnly : `/api${pathOnly === "/" ? "" : pathOnly}`;
  return `${path}${query}`;
}

export default async function handler(req: any, res: any) {
  req.url = resolveRequestUrl(req);

  try {
    const app = await getApp();
    return await app(req as never, res as never);
  } catch (error) {
    console.error("Vercel API handler failed", error);
    sendJson(res, 503, {
      code: "SERVICE_UNAVAILABLE",
      error: "Service temporarily unavailable",
      message: "Service temporarily unavailable",
    });
  }
}
