import { Prisma, PrismaClient } from "@prisma/client";

type PrismaClientConstructorOptions = ConstructorParameters<typeof PrismaClient>[0];

function serverlessDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return undefined;
  if (process.env.VERCEL !== "1") return raw;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has("connection_limit")) {
      url.searchParams.set("connection_limit", "1");
    }
    if (!url.searchParams.has("pool_timeout")) {
      url.searchParams.set("pool_timeout", "10");
    }
    return url.toString();
  } catch {
    return raw;
  }
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const databaseUrl = serverlessDatabaseUrl();

export const prisma = globalForPrisma.prisma ?? new PrismaClient(
  databaseUrl ? ({ datasourceUrl: databaseUrl } as PrismaClientConstructorOptions) : undefined,
);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export function isKnownPrismaError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError;
}

export function isPrismaInitializationError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  return error instanceof Error && error.name === "PrismaClientInitializationError";
}

export function isPrismaConnectionError(error: unknown): boolean {
  if (isPrismaInitializationError(error)) return true;
  if (isKnownPrismaError(error)) {
    return ["P1000", "P1001", "P1002", "P1003", "P1008", "P1017"].includes(error.code);
  }
  return false;
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
