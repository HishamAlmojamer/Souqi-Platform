import type { RegistrationAccountKind } from "@prisma/client";
import { z } from "zod";

import { ApiError } from "../http.js";
import {
  computeVerificationCompleteness,
  getMissingRequirements,
  VERIFICATION_ALL_DOCUMENT_KINDS,
  VERIFICATION_DOCUMENT_MIME_TYPES,
  VERIFICATION_SCHEMAS,
  VERIFICATION_STATUSES,
  type VerificationData,
  type VerificationFieldSpec,
  type VerificationKind,
} from "../../shared/verification-schema.js";

export {
  computeVerificationCompleteness,
  getMissingRequirements,
  VERIFICATION_ALL_DOCUMENT_KINDS,
  VERIFICATION_DOCUMENT_MIME_TYPES,
  VERIFICATION_SCHEMAS,
  VERIFICATION_STATUSES,
  type VerificationData,
  type VerificationFieldSpec,
  type VerificationKindSchema,
} from "../../shared/verification-schema.js";

export function toVerificationData(value: unknown): VerificationData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as VerificationData;
}

function fieldSchema(field: VerificationFieldSpec, required: boolean) {
  let base: z.ZodTypeAny;
  switch (field.type) {
    case "boolean":
      base = z.boolean();
      break;
    case "number":
      base = z.coerce
        .number()
        .int()
        .min(field.min ?? 0)
        .max(field.max ?? 1_000_000_000_000);
      break;
    case "select": {
      const values = (field.options ?? []).map((option) => option.value);
      base = values.length > 0 ? z.enum(values as [string, ...string[]]) : z.string().trim();
      break;
    }
    case "multiselect": {
      const values = (field.options ?? []).map((option) => option.value);
      base = z
        .array(values.length > 0 ? z.enum(values as [string, ...string[]]) : z.string().trim())
        .max(field.options?.length ?? 50)
        .refine((items) => new Set(items).size === items.length, "Duplicate values are not allowed");
      break;
    }
    default:
      base = z
        .string()
        .trim()
        .min(required ? (field.minLength ?? 1) : 0)
        .max(field.maxLength ?? 600);
      break;
  }
  return required ? base : base.optional();
}

export function buildVerificationDataSchema(
  kind: RegistrationAccountKind | VerificationKind,
  mode: "draft" | "submit",
) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of VERIFICATION_SCHEMAS[kind].fields) {
    const required = mode === "submit" && Boolean(field.required);
    shape[field.key] = fieldSchema(field, required);
  }
  if (mode === "submit") {
    shape.declarationAccepted = z.literal(true, {
      error: "يجب الإقرار بصحة البيانات قبل الإرسال.",
    });
  } else {
    shape.declarationAccepted = z.boolean().optional();
  }
  return z.object(shape);
}

/** Normalize country code to upper-case ISO-like 2 letters when provided. */
export function normalizeVerificationData(
  kind: RegistrationAccountKind | VerificationKind,
  mode: "draft" | "submit",
  input: unknown,
): VerificationData {
  const parsed = buildVerificationDataSchema(kind, mode).parse(input ?? {}) as VerificationData;
  if (typeof parsed.countryCode === "string") {
    parsed.countryCode = parsed.countryCode.toUpperCase();
  }
  return parsed;
}

export function assertVerificationDocumentKind(
  kind: RegistrationAccountKind | VerificationKind,
  documentKind: string,
) {
  const allowed = VERIFICATION_SCHEMAS[kind].documents.some((doc) => doc.kind === documentKind);
  if (!allowed) {
    throw new ApiError(
      400,
      "نوع الوثيقة غير مسموح لهذا النوع من المنشآت",
      "INVALID_VERIFICATION_DOCUMENT_KIND",
    );
  }
}

export function assertVerificationObjectKey(organizationId: string, objectKey: string) {
  if (!objectKey.startsWith(`${organizationId}/account-verification/`)) {
    throw new ApiError(400, "مفتاح الوثيقة لا يطابق المؤسسة أو الغرض المحدد", "INVALID_OBJECT_KEY");
  }
}

export function isDocumentKind(value: string): value is (typeof VERIFICATION_ALL_DOCUMENT_KINDS)[number] {
  return (VERIFICATION_ALL_DOCUMENT_KINDS as readonly string[]).includes(value);
}
