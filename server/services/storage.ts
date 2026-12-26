import { randomUUID } from "node:crypto";
import { AwsClient } from "aws4fetch";

import { config } from "../config.js";
import { ApiError } from "../http.js";

export const UPLOAD_PURPOSES = [
  "rfq-attachments",
  "evidence",
  "product-media",
  "inspection-reports",
  "factory-documents",
  "account-verification",
] as const;

export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];

export interface PresignUploadInput {
  organizationId: string;
  purpose: UploadPurpose;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PresignedUpload {
  objectKey: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
}

function sanitizeFileName(fileName: string): string {
  const cleaned = fileName
    .normalize("NFKD")
    .replaceAll(/[^\w.\-]+/g, "-")
    .replaceAll(/-+/g, "-")
    .replaceAll(/^[-.]+|[-.]+$/g, "")
    .slice(0, 120);
  return cleaned || "file";
}

export function buildObjectKey(input: PresignUploadInput): string {
  return `${input.organizationId}/${input.purpose}/${randomUUID()}-${sanitizeFileName(input.fileName)}`;
}

function encodeKey(key: string): string {
  return key.split("/").map(encodeURIComponent).join("/");
}

interface R2Context {
  client: AwsClient;
  bucket: string;
  endpoint: string;
}

let cached: R2Context | null = null;

function r2Context(): R2Context {
  if (cached) return cached;
  const { endpoint, bucket, accessKeyId, secretAccessKey, region } = config.storage;
  if (config.storage.mode !== "r2") {
    throw new ApiError(503, "Object storage is not configured", "STORAGE_NOT_CONFIGURED");
  }
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    throw new ApiError(
      503,
      "R2 storage requires R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY",
      "STORAGE_NOT_CONFIGURED",
    );
  }
  cached = {
    client: new AwsClient({
      accessKeyId,
      secretAccessKey,
      service: "s3",
      region,
    }),
    bucket,
    endpoint: endpoint.replace(/\/+$/, ""),
  };
  return cached;
}

function objectUrl(context: R2Context, objectKey: string): URL {
  return new URL(
    `${context.endpoint}/${encodeURIComponent(context.bucket)}/${encodeKey(objectKey)}`,
  );
}

export function storageMode(): string {
  return config.storage.mode;
}

export async function createUploadUrl(input: PresignUploadInput): Promise<PresignedUpload> {
  const context = r2Context();
  const objectKey = buildObjectKey(input);
  const url = objectUrl(context, objectKey);
  url.searchParams.set("X-Amz-Expires", String(config.storage.uploadUrlTtlSeconds));

  const signed = await context.client.sign(
    new Request(url, {
      method: "PUT",
      headers: { "content-type": input.mimeType },
    }),
    { aws: { signQuery: true } },
  );

  return {
    objectKey,
    uploadUrl: signed.url,
    method: "PUT",
    headers: { "content-type": input.mimeType },
    expiresAt: new Date(
      Date.now() + config.storage.uploadUrlTtlSeconds * 1000,
    ).toISOString(),
  };
}

export async function createDownloadUrl(objectKey: string): Promise<string> {
  const context = r2Context();
  const url = objectUrl(context, objectKey);
  url.searchParams.set("X-Amz-Expires", String(config.storage.uploadUrlTtlSeconds));
  const signed = await context.client.sign(new Request(url, { method: "GET" }), {
    aws: { signQuery: true },
  });
  return signed.url;
}
