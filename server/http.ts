import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from "express";
import { ZodError } from "zod";
import { isKnownPrismaError, isPrismaConnectionError } from "./db.js";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string = "API_ERROR",
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<unknown> | unknown;

export function asyncRoute(handler: AsyncHandler): RequestHandler {
  return (req, res, next) => {
    void Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function routeParam(value: string | string[] | undefined): string {
  const param = Array.isArray(value) ? value[0] : value;
  if (!param) {
    throw new ApiError(400, "Invalid route parameter", "INVALID_PARAM");
  }
  return param;
}

export function getPagination(req: Request): { skip: number; take: number } {
  const page = Math.max(1, Number(req.query.page ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 20) || 20));
  return { skip: (page - 1) * pageSize, take: pageSize };
}

function requestId(res: Response): string | undefined {
  const value = res.getHeader("x-request-id");
  return typeof value === "string" ? value : undefined;
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const rid = requestId(res);

  if (error instanceof ApiError) {
    res.status(error.status).json({
      code: error.code,
      error: error.message,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
      ...(rid ? { requestId: rid } : {}),
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      error: "Invalid input data",
      message: "Invalid input data",
      details: error.flatten().fieldErrors,
      ...(rid ? { requestId: rid } : {}),
    });
    return;
  }

  if (error instanceof SyntaxError) {
    res.status(400).json({
      code: "INVALID_JSON",
      error: "Invalid JSON format",
      message: "Invalid JSON format",
      ...(rid ? { requestId: rid } : {}),
    });
    return;
  }

  if (isPrismaConnectionError(error)) {
    console.error("Database connection/initialization error", error);
    res.status(503).json({
      code: "DATABASE_UNAVAILABLE",
      error: "Database is currently unavailable. Ensure the database is running and migrations are applied.",
      message: "Database is currently unavailable. Ensure the database is running and migrations are applied.",
      ...(rid ? { requestId: rid } : {}),
    });
    return;
  }

  if (isKnownPrismaError(error)) {
    switch (error.code) {
      case "P2002":
        res.status(409).json({
          code: "CONFLICT",
          error: "Data already exists",
          message: "Data already exists",
          ...(rid ? { requestId: rid } : {}),
        });
        return;
      case "P2003":
        res.status(409).json({
          code: "CONFLICT",
          error: "Cannot perform operation due to existing relations",
          message: "Cannot perform operation due to existing relations",
          ...(rid ? { requestId: rid } : {}),
        });
        return;
      case "P2025":
        res.status(404).json({
          code: "NOT_FOUND",
          error: "Record not found",
          message: "Record not found",
          ...(rid ? { requestId: rid } : {}),
        });
        return;
      case "P1001":
      case "P1002":
      case "P2005":
      case "P2006":
      case "P2008":
      case "P2021":
      case "P2022":
        res.status(503).json({
          code: "DATABASE_UNAVAILABLE",
          error: "Database is currently unavailable. Ensure the database is running and migrations are applied.",
          message: "Database is currently unavailable. Ensure the database is running and migrations are applied.",
          ...(rid ? { requestId: rid } : {}),
        });
        return;
      default:
        break;
    }
  }

  console.error("Unhandled API error", error);
  res.status(500).json({
    code: "INTERNAL_ERROR",
    error: "Internal server error",
    message: "Internal server error",
    ...(rid ? { requestId: rid } : {}),
  });
};
