import { z } from "zod";

import {
  REGISTRATION_ACCOUNT_KIND_ROLES,
  type RegistrationAccountResolution,
} from "./domain/permissions.js";
import { VERIFICATION_ALL_DOCUMENT_KINDS, VERIFICATION_KINDS, VERIFICATION_STATUSES } from "../shared/verification-schema.js";
import { checkPasswordRules } from "./security/password.js";

export const strongPasswordSchema = z.string().min(12).max(128).refine(
  (value) => checkPasswordRules(value).valid,
  "كلمة المرور يجب أن تحتوي حرفًا كبيرًا وصغيرًا ورقمًا ورمزًا خاصًا",
);

const uuid = z.uuid();
const isoDate = z.iso.datetime();
const json = z.record(z.string(), z.unknown());
const currency = z
  .string()
  .trim()
  .length(3)
  .transform((value) => value.toUpperCase());

const accountTypeInput = z
  .union([
    z.enum(["BUYER", "SUPPLIER", "CUSTOMER", "MERCHANT"]),
    z.enum(["buyer", "supplier", "customer", "merchant"]),
  ])
  .transform((value) => value.toUpperCase() as "BUYER" | "SUPPLIER" | "CUSTOMER" | "MERCHANT");
const membershipRole = z.enum(["OWNER", "ADMIN", "MEMBER", "QUALITY"]);
export const businessRoleSchema = z.enum([
  "SUPER_ADMIN",
  "ADMINISTRATOR",
  "CUSTOMER",
  "TRADER",
  "WHOLESALER",
  "FACTORY_OWNER",
  "FACTORY_MANAGER",
  "SUPPLIER",
  "MANUFACTURER",
  "IMPORTER",
  "EXPORTER",
  "LOGISTICS_PROVIDER",
  "QUALITY_INSPECTOR",
  "SUPPORT_AGENT",
]);

export const selfAssignableBusinessRoleSchema = z.enum([
  "CUSTOMER",
  "TRADER",
  "WHOLESALER",
  "FACTORY_OWNER",
  "SUPPLIER",
  "MANUFACTURER",
  "IMPORTER",
  "EXPORTER",
  "LOGISTICS_PROVIDER",
  "SUPPLY_CHAIN",
  "CONSULTING_OFFICE",
]);

export const registrationAccountKindSchema = z.enum([
  "FACTORY",
  "TRADING_COMPANY",
  "SUPPLY_CHAIN",
  "LOGISTICS",
  "CONSULTING_OFFICE",
]);

export type RegistrationAccountKind = z.infer<typeof registrationAccountKindSchema>;

export function resolveRegistrationAccount(input: {
  registrationKind?: RegistrationAccountKind;
  accountType?: "BUYER" | "SUPPLIER";
  businessRole?: z.infer<typeof selfAssignableBusinessRoleSchema>;
}): RegistrationAccountResolution {
  if (input.registrationKind) {
    return REGISTRATION_ACCOUNT_KIND_ROLES[input.registrationKind];
  }
  const accountType = input.accountType ?? "BUYER";
  const defaultRole = accountType === "SUPPLIER" ? "SUPPLIER" : "CUSTOMER";
  return { accountType, businessRole: input.businessRole ?? defaultRole };
}

function normalizeAccountType(
  value: z.infer<typeof accountTypeInput> | undefined,
): "BUYER" | "SUPPLIER" | undefined {
  if (value === "BUYER" || value === "CUSTOMER") return "BUYER";
  if (value === "SUPPLIER" || value === "MERCHANT") return "SUPPLIER";
  return undefined;
}

const phoneSchema = z
  .string()
  .trim()
  .max(30)
  .refine(
    (value) => /^\+?[0-9\s\-()]{8,30}$/.test(value) && value.replace(/\D/g, "").length >= 8,
    "رقم الهاتف غير صحيح",
  );

const citySchema = z.string().trim().min(2).max(120);
const locationSchema = z.string().trim().min(2).max(300);

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    name: z.string().trim().min(2).max(120).optional(),
    companyName: z.string().trim().min(2).max(160),
    email: z.email().max(255),
    phone: phoneSchema.optional(),
    city: citySchema.optional(),
    location: locationSchema.optional(),
    password: strongPasswordSchema,
    confirmPassword: z.string().optional(),
    accountType: accountTypeInput.optional(),
    role: accountTypeInput.optional(),
    registrationKind: registrationAccountKindSchema.optional(),
    businessRole: selfAssignableBusinessRoleSchema.optional(),
    preferredLocale: z.enum(["ar", "en"]).default("ar"),
  })
  .superRefine((value, ctx) => {
    if (!value.fullName && !value.name) {
      ctx.addIssue({
        code: "custom",
        path: ["fullName"],
        message: "الاسم الكامل مطلوب",
      });
    }
    if (!value.registrationKind && !normalizeAccountType(value.accountType ?? value.role)) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationKind"],
        message: "نوع الحساب مطلوب",
      });
    }
    if (value.confirmPassword !== undefined && value.confirmPassword !== value.password) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "تأكيد كلمة المرور غير مطابق",
      });
    }
  })
  .transform((value) => {
    const resolved = resolveRegistrationAccount({
      registrationKind: value.registrationKind,
      accountType: normalizeAccountType(value.accountType ?? value.role),
      businessRole: value.businessRole,
    });
    return {
      fullName: (value.fullName ?? value.name ?? "").trim(),
      companyName: value.companyName.trim(),
      email: value.email.trim().toLowerCase(),
      phone: value.phone?.trim() ?? null,
      city: value.city?.trim() ?? null,
      location: value.location?.trim() ?? null,
      password: value.password,
      accountType: resolved.accountType,
      businessRole: resolved.businessRole,
      registrationKind: value.registrationKind ?? null,
      preferredLocale: value.preferredLocale,
    };
  });

export const adminCreateAccountSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    companyName: z.string().trim().min(2).max(160),
    email: z.email().max(255),
    phone: phoneSchema.optional(),
    city: citySchema.optional(),
    location: locationSchema.optional(),
    password: strongPasswordSchema,
    accountType: accountTypeInput.optional(),
    registrationKind: registrationAccountKindSchema.optional(),
    businessRole: selfAssignableBusinessRoleSchema.optional(),
    isPlatformAdmin: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    if (!value.registrationKind && !normalizeAccountType(value.accountType)) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationKind"],
        message: "نوع الحساب مطلوب",
      });
    }
  })
  .transform((value) => {
    const resolved = resolveRegistrationAccount({
      registrationKind: value.registrationKind,
      accountType: normalizeAccountType(value.accountType),
      businessRole: value.businessRole,
    });
    return {
      fullName: value.fullName.trim(),
      companyName: value.companyName.trim(),
      email: value.email.trim().toLowerCase(),
      phone: value.phone?.trim() ?? null,
      city: value.city?.trim() ?? null,
      location: value.location?.trim() ?? null,
      password: value.password,
      accountType: resolved.accountType,
      businessRole: resolved.businessRole,
      registrationKind: value.registrationKind ?? null,
      isPlatformAdmin: value.isPlatformAdmin,
    };
  });

export const loginSchema = z.object({
  email: z.email().max(255),
  password: z.string().min(8).max(128),
});

export const createOrganizationSchema = z.object({
  type: z.enum(["BUYER", "SUPPLIER"]),
  legalName: z.string().trim().min(2).max(180),
  displayName: z.string().trim().min(2).max(180).optional(),
  countryCode: z
    .string()
    .trim()
    .length(2)
    .regex(/^[A-Za-z]{2}$/)
    .transform((value) => value.toUpperCase()),
});

export const addMembershipSchema = z.object({
  accountId: uuid,
  role: membershipRole,
});

export const updateMembershipSchema = z.object({
  role: membershipRole.optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const membershipStatusSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export const upsertSupplierProfileSchema = z.object({
  capabilities: json.optional(),
  minOrderQuantity: z.number().int().positive().optional().nullable(),
  leadTimeDays: z.number().int().positive().optional().nullable(),
  website: z.url().max(300).optional().nullable(),
});

export const verifySupplierSchema = z.object({
  status: z.enum([
    "DRAFT",
    "SUBMITTED",
    "IN_REVIEW",
    "APPROVED",
    "REJECTED",
    "SUSPENDED",
  ]),
  note: z.string().trim().max(500).optional(),
});

export const createIndustrySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/),
  nameAr: z.string().trim().min(2).max(120),
  active: z.boolean().default(true),
});

export const createIndustrySchemaVersionSchema = z.object({
  version: z.number().int().positive(),
  schemaJson: json,
  publish: z.boolean().default(false),
});

const incoterm = z.enum(["EXW", "FOB", "CIF", "DDP"]);

export const rfqBaseSchema = z.object({
  buyerOrgId: uuid,
  industryId: uuid,
  schemaVersionId: uuid,
  title: z.string().trim().min(3).max(180),
  category: z.string().trim().min(2).max(80).optional().nullable(),
  quantity: z.number().int().positive(),
  unit: z.string().trim().min(1).max(30),
  currency,
  targetUnitPriceCents: z.number().int().positive().optional().nullable(),
  incoterm: incoterm.optional().nullable(),
  brandingRequirements: z.string().trim().max(2000).optional().nullable(),
  destination: z.string().trim().min(2).max(180),
  targetDate: isoDate.optional().nullable(),
  requirements: json,
});

export const createRfqSchema = rfqBaseSchema;
export const updateRfqSchema = rfqBaseSchema.partial();

export const listRfqsQuerySchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "CLOSED", "CANCELLED"]).optional(),
  buyerOrgId: uuid.optional(),
  industryId: uuid.optional(),
  supplierOrgId: uuid.optional(),
});

export const rfqStatusSchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "CLOSED", "CANCELLED"]),
});

export const inviteSuppliersSchema = z.object({
  supplierOrgIds: z.array(uuid).min(1).max(50),
});

export const quoteLineSchema = z.object({
  name: z.string().trim().min(1).max(180),
  quantity: z.number().int().positive(),
  unitPriceCents: z.number().int().positive(),
});

export const createQuoteSchema = z
  .object({
    rfqId: uuid,
    supplierOrgId: uuid,
    revision: z.number().int().positive(),
    currency,
    leadTimeDays: z.number().int().positive(),
    validUntil: isoDate,
    notes: z.string().trim().max(2000).optional().nullable(),
    lines: z.array(quoteLineSchema).min(1).max(200),
  })
  .superRefine((value, ctx) => {
    if (new Date(value.validUntil).getTime() <= Date.now()) {
      ctx.addIssue({
        code: "custom",
        path: ["validUntil"],
        message: "تاريخ صلاحية العرض يجب أن يكون في المستقبل",
      });
    }
  });

export const quoteStatusSchema = z.object({
  status: z.enum(["DRAFT", "SUBMITTED", "SUPERSEDED", "WITHDRAWN", "LOST"]),
});

export const awardSchema = z.object({
  quoteId: uuid,
  note: z.string().trim().max(1000).optional(),
});

export const poStatusSchema = z.object({
  status: z.enum(["ACTIVE", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
});

export const createSampleSchema = z.object({
  version: z.number().int().positive(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const updateSampleSchema = z.object({
  status: z.enum([
    "REQUESTED",
    "QUOTED",
    "PAID",
    "IN_PRODUCTION",
    "IN_PREPARATION",
    "SHIPPED",
    "DELIVERED",
    "RECEIVED",
    "REVISION_REQUESTED",
    "REVISION_NEEDED",
    "APPROVED",
    "REJECTED",
  ]),
  notes: z.string().trim().max(1000).optional().nullable(),
  shippedAt: isoDate.optional().nullable(),
  receivedAt: isoDate.optional().nullable(),
});

export const createMilestoneSchema = z.object({
  code: z.string().trim().min(1).max(60),
  sequence: z.number().int().positive(),
  plannedAt: isoDate.optional().nullable(),
  note: z.string().trim().max(1000).optional().nullable(),
});

export const updateMilestoneSchema = z.object({
  status: z.enum([
    "PENDING",
    "RAW_MATERIALS_READY",
    "IN_PRODUCTION",
    "ACTIVE",
    "QUALITY_CHECK",
    "PACKAGING",
    "READY_TO_SHIP",
    "DONE",
    "BLOCKED",
  ]),
  completedAt: isoDate.optional().nullable(),
  note: z.string().trim().max(1000).optional().nullable(),
});

export const createEvidenceSchema = z.object({
  organizationId: uuid,
  purchaseOrderId: uuid.optional().nullable(),
  milestoneId: uuid.optional().nullable(),
  objectKey: z.string().trim().min(1).max(500),
  checksum: z.string().trim().min(8).max(128),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
  classification: z.string().trim().min(1).max(80),
});

export const platformAdminSchema = z.object({
  isPlatformAdmin: z.boolean(),
});

export const organizationStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export const membershipRoleSchema = z.object({
  role: z.enum(["OWNER", "ADMIN", "MEMBER", "QUALITY"]),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(20).max(200),
});

export const emailRequestSchema = z.object({
  email: z.email().max(255),
});

export const emailCodeSchema = emailRequestSchema.extend({
  code: z.string().trim().regex(/^\d{6}$/, "رمز التحقق يجب أن يتكون من 6 أرقام"),
});

export const passwordResetConfirmSchema = emailCodeSchema.extend({
  password: strongPasswordSchema,
});

export const twoFactorCodeSchema = z.object({
  code: z.string().trim().min(6).max(40),
});

export const twoFactorChallengeSchema = twoFactorCodeSchema.extend({
  challenge: z.string().min(10),
});

export const twoFactorEnrollSchema = twoFactorCodeSchema.extend({
  challenge: z.string().min(10).optional(),
});

export const twoFactorDisableSchema = twoFactorCodeSchema.extend({
  password: z.string().min(8).max(128),
});

export const addMemberByEmailSchema = z.object({
  email: z.email(),
  role: membershipRole,
});

const queryBoolean = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .transform((value) => value === true || value === "true");

const artifactFields = {
  objectKey: z.string().trim().min(1).max(500),
  checksum: z.string().trim().min(8).max(128),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
};

const uploadPurposeMimeTypes: Record<string, readonly string[]> = {
  "rfq-attachments": [
    "application/pdf",
    "application/zip",
    "text/csv",
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  evidence: ["application/pdf", "image/jpeg", "image/png", "image/webp", "video/mp4"],
  "product-media": ["image/jpeg", "image/png", "image/webp", "video/mp4"],
  "inspection-reports": ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  "factory-documents": ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  "account-verification": ["application/pdf", "image/jpeg", "image/png", "image/webp"],
};

const blockedUploadExtensions = /\.(?:exe|bat|cmd|com|scr|msi|dll|js|mjs|cjs|ts|tsx|jsx|html?|svg|php|sh|ps1|jar)$/i;

export const uploadRequestSchema = z
  .object({
    organizationId: uuid,
    purpose: z.enum([
      "rfq-attachments",
      "evidence",
      "product-media",
      "inspection-reports",
      "factory-documents",
      "account-verification",
    ]),
    fileName: z.string().trim().min(1).max(180),
    mimeType: z.string().trim().min(1).max(120),
    sizeBytes: z.number().int().positive().max(25 * 1024 * 1024),
  })
  .superRefine((value, ctx) => {
    const mimeType = value.mimeType.toLowerCase();
    const allowedMimeTypes = uploadPurposeMimeTypes[value.purpose] ?? [];

    if (!allowedMimeTypes.includes(mimeType)) {
      ctx.addIssue({
        code: "custom",
        path: ["mimeType"],
        message: "نوع الملف غير مسموح لهذا الغرض",
      });
    }

    if (blockedUploadExtensions.test(value.fileName)) {
      ctx.addIssue({
        code: "custom",
        path: ["fileName"],
        message: "امتداد الملف غير مسموح",
      });
    }
  });

export const productQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  industryId: uuid.optional(),
  supplierOrgId: uuid.optional(),
  minOrderQuantity: z.coerce.number().int().positive().optional(),
  maxLeadTimeDays: z.coerce.number().int().positive().optional(),
  verifiedOnly: queryBoolean.optional(),
});

export const createProductSchema = z.object({
  supplierOrgId: uuid,
  industryId: uuid,
  sku: z.string().trim().max(80).optional().nullable(),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(3).max(4000),
  category: z.string().trim().min(2).max(80),
  source: z.enum(["CATALOG", "CUSTOM", "RFQ"]).default("CATALOG"),
  specifications: json,
  unit: z.string().trim().min(1).max(30),
  currency,
  minOrderQuantity: z.number().int().positive().optional().nullable(),
  leadTimeDays: z.number().int().positive().optional().nullable(),
  productionCapacity: z.number().int().positive().optional().nullable(),
  certifications: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  priceCents: z.number().int().positive().optional().nullable(),
  countryCode: z
    .string()
    .trim()
    .length(2)
    .regex(/^[A-Za-z]{2}$/)
    .transform((value) => value.toUpperCase())
    .optional()
    .nullable(),
});

export const productStatusSchema = z.object({
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"]),
});

export const createRfqAttachmentSchema = z.object({
  label: z.string().trim().min(1).max(180),
  ...artifactFields,
  classification: z.enum(["DESIGN", "CAD", "PDF_SPEC", "IMAGE", "BRAND_GUIDE", "TECHNICAL_SHEET", "OTHER"]),
  confidentiality: z.enum(["INTERNAL", "INVITED_SUPPLIERS", "PUBLIC"]).default("INVITED_SUPPLIERS"),
});

export const supplierQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  industryId: uuid.optional(),
  category: z.string().trim().max(80).optional(),
  minOrderQuantity: z.coerce.number().int().positive().optional(),
  maxLeadTimeDays: z.coerce.number().int().positive().optional(),
  verifiedOnly: queryBoolean.optional(),
});

export const createInspectionReportSchema = z.object({
  organizationId: uuid,
  kind: z.enum(["FACTORY_AUDIT", "PRE_SHIPMENT", "SAMPLE", "LABORATORY", "DOCUMENT"]),
  issuer: z.string().trim().min(2).max(180),
  reportNumber: z.string().trim().max(80).optional().nullable(),
  ...artifactFields,
  scope: z.string().trim().max(500).optional().nullable(),
  summary: json.optional().nullable(),
  score: z.number().int().min(0).max(100).optional().nullable(),
  issuedAt: isoDate.optional().nullable(),
  expiresAt: isoDate.optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const inspectionStatusSchema = z.object({
  status: z.enum(["DRAFT", "SUBMITTED", "IN_REVIEW", "APPROVED", "REJECTED", "EXPIRED"]),
  notes: z.string().trim().max(1000).optional(),
});

export const createMessageThreadSchema = z.object({
  type: z.enum(["PRODUCT", "RFQ", "QUOTE", "PURCHASE_ORDER", "SAMPLE", "INSPECTION", "ESCROW", "SHIPMENT", "SUPPORT"]),
  subject: z.string().trim().min(2).max(180),
  organizationId: uuid,
  participantOrgIds: z.array(uuid).min(1).max(20),
  rfqId: uuid.optional(),
  quoteId: uuid.optional(),
  purchaseOrderId: uuid.optional(),
  sampleId: uuid.optional(),
  escrowHoldId: uuid.optional(),
  shipmentId: uuid.optional(),
});

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  idempotencyKey: z.string().trim().min(8).max(120),
  offer: z
    .object({
      title: z.string().trim().min(2).max(180),
      quantity: z.number().int().positive(),
      unitPriceCents: z.number().int().positive(),
      leadTimeDays: z.number().int().positive(),
      incoterm,
      currency,
      notes: z.string().trim().max(1000).optional(),
    })
    .optional(),
});

export const messageQuerySchema = z.object({
  after: isoDate.optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const messageThreadStatusSchema = z.object({
  status: z.enum(["OPEN", "CLOSED", "ARCHIVED"]),
});

export const createSupportChatSchema = z.object({
  subject: z.string().trim().min(2).max(180).optional(),
  body: z.string().trim().min(1).max(4000).optional(),
  organizationId: uuid.optional(),
});

export const sendSupportMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  internalNote: z.boolean().optional(),
});

export const supportChatStatusSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
});

export const supportChatQuerySchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED", "ALL"]).optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const supportChatAssignSchema = z.object({
  assignToId: uuid.optional(),
});

export const createEscrowSchema = z.object({
  amountCents: z.number().int().positive(),
  currency,
  idempotencyKey: z.string().trim().min(8).max(120),
  conditions: z
    .array(
      z.object({
        kind: z.enum([
          "PRODUCTION_STARTED",
          "SAMPLE_APPROVED",
          "INSPECTION_APPROVED",
          "MILESTONE_DONE",
          "SHIPMENT_DELIVERED",
          "DOCUMENT_APPROVED",
          "MANUAL",
        ]),
        title: z.string().trim().min(2).max(180),
        percentage: z.number().int().positive().max(100),
        description: z.string().trim().max(500).optional(),
      }),
    )
    .min(1)
    .max(10),
});

export const escrowConditionSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const escrowReleaseSchema = z.object({
  status: z.enum(["COMPLETED", "DISPUTED", "REFUNDED"]),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const createShipmentSchema = z.object({
  carrier: z.string().trim().min(2).max(120).optional().nullable(),
  trackingNumber: z.string().trim().max(120).optional().nullable(),
  origin: z.string().trim().max(180).optional().nullable(),
  destination: z.string().trim().max(180).optional().nullable(),
  documentObjectKey: z.string().trim().max(500).optional().nullable(),
});

export const shipmentEventSchema = z.object({
  status: z.enum(["CREATED", "PICKED_UP", "IN_TRANSIT", "DELIVERED", "EXCEPTION"]),
  occurredAt: isoDate,
  location: z.string().trim().max(180).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const notificationQuerySchema = z.object({
  unreadOnly: queryBoolean.optional(),
});

const factoryDocumentKinds = [
  "COMMERCIAL_REGISTER",
  "INDUSTRIAL_LICENSE",
  "TAX_CERTIFICATE",
  "ISO_CERTIFICATE",
  "SAFETY_PERMIT",
  "FACILITY_PHOTO",
  "OTHER",
] as const;

const documentVerificationStatuses = ["PENDING", "VERIFIED", "REJECTED", "EXPIRED"] as const;

export const factoryQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  industry: z.string().trim().max(80).optional(),
  countryCode: z
    .string()
    .trim()
    .length(2)
    .regex(/^[A-Za-z]{2}$/)
    .transform((value) => value.toUpperCase())
    .optional(),
  verifiedOnly: queryBoolean.optional(),
  oem: queryBoolean.optional(),
  odm: queryBoolean.optional(),
  privateLabel: queryBoolean.optional(),
  minOrderQuantity: z.coerce.number().int().positive().optional(),
  maxLeadTimeDays: z.coerce.number().int().positive().optional(),
});

export const createFactorySchema = z.object({
  organizationId: uuid,
  name: z.string().trim().min(2).max(160),
  nameEn: z.string().trim().max(160).optional().nullable(),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80)
    .optional(),
  description: z.string().trim().max(4000).optional().nullable(),
  countryCode: z
    .string()
    .trim()
    .length(2)
    .regex(/^[A-Za-z]{2}$/)
    .transform((value) => value.toUpperCase()),
  city: z.string().trim().max(120).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  licenseNumber: z.string().trim().max(120).optional().nullable(),
  floorAreaSqm: z.number().int().positive().optional().nullable(),
  productionLines: z.number().int().nonnegative().optional().nullable(),
  rdStaffCount: z.number().int().nonnegative().optional().nullable(),
  workerCount: z.number().int().nonnegative().optional().nullable(),
  annualCapacity: z.string().trim().max(120).optional().nullable(),
  oemAvailable: z.boolean().optional(),
  odmAvailable: z.boolean().optional(),
  privateLabelSupported: z.boolean().optional(),
  minOrderQuantity: z.number().int().positive().optional().nullable(),
  leadTimeDays: z.number().int().positive().optional().nullable(),
  capabilities: json.optional().nullable(),
  industries: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
});

export const updateFactorySchema = createFactorySchema.omit({ organizationId: true }).partial();

export const createFactoryDocumentSchema = z.object({
  kind: z.enum(factoryDocumentKinds),
  title: z.string().trim().min(2).max(180),
  ...artifactFields,
  expiresAt: isoDate.optional().nullable(),
});

export const factoryVerificationSubmitSchema = z.object({
  checklist: json.optional().nullable(),
  note: z.string().trim().max(1000).optional().nullable(),
});

export const factoryVerificationQuerySchema = z.object({
  status: z.enum(["SUBMITTED", "IN_REVIEW", "PENDING_AUDIT", "APPROVED", "REJECTED"]).optional(),
});

export const factoryVerificationDecisionSchema = z.object({
  status: z.enum(["IN_REVIEW", "PENDING_AUDIT", "APPROVED", "REJECTED"]),
  score: z.number().int().min(0).max(100).optional().nullable(),
  decisionNotes: z.string().trim().max(2000).optional().nullable(),
  expiresAt: isoDate.optional().nullable(),
});

export const certificateQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(documentVerificationStatuses).optional(),
  organizationId: uuid.optional(),
  factoryId: uuid.optional(),
  productId: uuid.optional(),
});

export const createCertificateSchema = z.object({
  organizationId: uuid,
  factoryId: uuid.optional().nullable(),
  productId: uuid.optional().nullable(),
  name: z.string().trim().min(2).max(180),
  standardCode: z.string().trim().min(1).max(60),
  issuer: z.string().trim().min(2).max(180),
  certificateNumber: z.string().trim().max(120).optional().nullable(),
  objectKey: z.string().trim().max(500).optional().nullable(),
  issuedAt: isoDate.optional().nullable(),
  expiresAt: isoDate.optional().nullable(),
});

export const certificateStatusSchema = z.object({
  status: z.enum(documentVerificationStatuses),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const reviewTargetTypes = ["FACTORY", "PRODUCT", "ORGANIZATION", "LOGISTICS_PROVIDER"] as const;

export const reviewTargetParamsSchema = z.object({
  targetType: z.enum(reviewTargetTypes),
  targetId: uuid,
});

export const createReviewSchema = z.object({
  targetType: z.enum(reviewTargetTypes),
  targetId: uuid,
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(160).optional().nullable(),
  comment: z.string().trim().max(2000).optional().nullable(),
  purchaseOrderId: uuid.optional().nullable(),
  businessOrderId: uuid.optional().nullable(),
});

export const entrepreneurResourceQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
});

export const createEntrepreneurResourceSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80),
  category: z.string().trim().min(2).max(80),
  titleAr: z.string().trim().min(2).max(180),
  titleEn: z.string().trim().min(2).max(180),
  summaryAr: z.string().trim().min(2).max(600),
  summaryEn: z.string().trim().min(2).max(600),
  body: json.optional(),
  published: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

export const entrepreneurPlanSchema = z.object({
  title: z.string().trim().min(2).max(180),
  industryCode: z.string().trim().max(80).optional().nullable(),
  targetLaunchDate: isoDate.optional().nullable(),
  estimatedBudgetCents: z.number().int().nonnegative().optional().nullable(),
  checklist: json.optional(),
});

export const updateEntrepreneurPlanSchema = entrepreneurPlanSchema.partial();

export const marketObservatoryQuerySchema = z.object({
  industryCode: z.string().trim().max(80).optional(),
  region: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const createMarketObservatorySchema = z.object({
  industryCode: z.string().trim().min(2).max(80),
  region: z.string().trim().min(2).max(120),
  periodLabel: z.string().trim().min(2).max(80),
  avgLeadTimeDays: z.number().int().positive().optional().nullable(),
  avgMoq: z.number().int().positive().optional().nullable(),
  priceIndex: z.number().nonnegative().optional().nullable(),
  demandChangePct: z.number().optional().nullable(),
  summaryAr: z.string().trim().min(2).max(2000),
  summaryEn: z.string().trim().min(2).max(2000),
  sourceNote: z.string().trim().max(300).optional().nullable(),
});

const wholesaleBusinessTypes = ["TRADER", "WHOLESALER", "IMPORTER", "EXPORTER", "RETAILER"] as const;
const wholesaleTiers = ["STANDARD", "SILVER", "GOLD", "PLATINUM"] as const;
const wholesaleStatuses = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const;

export const wholesaleProductQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  industryId: uuid.optional(),
  supplierOrgId: uuid.optional(),
  minQuantity: z.coerce.number().int().positive().optional(),
});

export const wholesaleAccountApplicationSchema = z.object({
  organizationId: uuid,
  businessType: z.enum(wholesaleBusinessTypes),
  taxId: z.string().trim().max(60).optional().nullable(),
  commercialRegNumber: z.string().trim().max(60).optional().nullable(),
  currency,
  paymentTerms: z.string().trim().max(120).optional().nullable(),
  requestedCreditLimitCents: z.number().int().nonnegative().optional().nullable(),
});

export const wholesaleAccountDecisionSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "SUSPENDED"]),
  tier: z.enum(wholesaleTiers).optional(),
  creditLimitCents: z.number().int().nonnegative().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const wholesaleAccountQuerySchema = z.object({
  status: z.enum(wholesaleStatuses).optional(),
  organizationId: uuid.optional(),
});

const wholesaleTierInputSchema = z
  .object({
    minQuantity: z.number().int().positive(),
    maxQuantity: z.number().int().positive().optional().nullable(),
    unitPriceCents: z.number().int().positive(),
    currency,
  })
  .refine((value) => value.maxQuantity === null || value.maxQuantity === undefined || value.maxQuantity >= value.minQuantity, {
    message: "maxQuantity must be greater than or equal to minQuantity",
    path: ["maxQuantity"],
  });

export const replaceWholesaleTiersSchema = z
  .object({
    tiers: z.array(wholesaleTierInputSchema).max(20),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<number>();
    for (const tier of value.tiers) {
      if (seen.has(tier.minQuantity)) {
        ctx.addIssue({ code: "custom", path: ["tiers"], message: "duplicate minQuantity" });
        return;
      }
      seen.add(tier.minQuantity);
    }
  });

const manufacturingProjectTypes = ["CUSTOM_MANUFACTURING", "PRIVATE_LABEL", "OEM", "ODM"] as const;
const manufacturingProjectStatuses = [
  "DRAFT",
  "SCOPING",
  "SAMPLING",
  "IN_PRODUCTION",
  "QUALITY_CHECK",
  "COMPLETED",
  "CANCELLED",
] as const;
const qualityInspectionKinds = ["FACTORY_AUDIT", "PRE_SHIPMENT", "SAMPLE", "LABORATORY", "DOCUMENT"] as const;

export const manufacturingProjectQuerySchema = z.object({
  status: z.enum(manufacturingProjectStatuses).optional(),
  projectType: z.enum(manufacturingProjectTypes).optional(),
  scope: z.enum(["buyer", "supplier", "all"]).optional(),
});

export const createManufacturingProjectSchema = z.object({
  buyerOrgId: uuid,
  factoryId: uuid.optional().nullable(),
  supplierOrgId: uuid.optional().nullable(),
  rfqId: uuid.optional().nullable(),
  projectType: z.enum(manufacturingProjectTypes),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(4000).optional().nullable(),
  productCategory: z.string().trim().max(80).optional().nullable(),
  targetQuantity: z.number().int().positive(),
  unit: z.string().trim().min(1).max(30),
  currency,
  targetBudgetCents: z.number().int().nonnegative().optional().nullable(),
  brandingSpecs: json.optional().nullable(),
  packagingSpecs: json.optional().nullable(),
  formulationSpecs: json.optional().nullable(),
});

export const updateManufacturingProjectSchema = z.object({
  factoryId: uuid.optional().nullable(),
  supplierOrgId: uuid.optional().nullable(),
  title: z.string().trim().min(3).max(180).optional(),
  description: z.string().trim().max(4000).optional().nullable(),
  productCategory: z.string().trim().max(80).optional().nullable(),
  targetQuantity: z.number().int().positive().optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  currency: currency.optional(),
  targetBudgetCents: z.number().int().nonnegative().optional().nullable(),
  brandingSpecs: json.optional().nullable(),
  packagingSpecs: json.optional().nullable(),
  formulationSpecs: json.optional().nullable(),
});

export const manufacturingStatusSchema = z.object({
  status: z.enum(manufacturingProjectStatuses),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const createQualityInspectionSchema = z.object({
  kind: z.enum(qualityInspectionKinds),
  factoryId: uuid.optional().nullable(),
  purchaseOrderId: uuid.optional().nullable(),
  scheduledAt: isoDate.optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const qualityInspectionDecisionSchema = z.object({
  status: z.enum(["ASSIGNED", "IN_PROGRESS", "PASSED", "FAILED", "CONDITIONAL_PASS"]),
  inspectorAccountId: uuid.optional().nullable(),
  checklistResults: json.optional().nullable(),
  defectRate: z.number().min(0).max(100).optional().nullable(),
  score: z.number().int().min(0).max(100).optional().nullable(),
  reportObjectKey: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const qualityInspectionQuerySchema = z.object({
  status: z.enum(["REQUESTED", "ASSIGNED", "IN_PROGRESS", "PASSED", "FAILED", "CONDITIONAL_PASS"]).optional(),
  mine: z.enum(["true", "false"]).optional(),
});

const businessOrderTypes = ["B2C_RETAIL", "B2B_WHOLESALE", "MANUFACTURING", "PRIVATE_LABEL"] as const;
const businessOrderStatuses = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "IN_FULFILLMENT",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED",
] as const;
const paymentProviders = ["DEMO", "STRIPE_SANDBOX", "BANK_TRANSFER"] as const;

export const businessOrderItemSchema = z.object({
  productId: uuid.optional().nullable(),
  title: z.string().trim().min(1).max(200),
  sku: z.string().trim().max(80).optional().nullable(),
  quantity: z.number().int().positive(),
  unitPriceCents: z.number().int().nonnegative(),
  specifications: json.optional().nullable(),
});

export const createBusinessOrderSchema = z.object({
  orderType: z.enum(businessOrderTypes),
  sellerOrgId: uuid,
  buyerOrgId: uuid.optional().nullable(),
  factoryId: uuid.optional().nullable(),
  purchaseOrderId: uuid.optional().nullable(),
  currency,
  shippingCents: z.number().int().nonnegative().optional(),
  taxCents: z.number().int().nonnegative().optional(),
  discountCents: z.number().int().nonnegative().optional(),
  shippingAddress: json.optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  items: z.array(businessOrderItemSchema).min(1).max(100),
});

export const businessOrderQuerySchema = z.object({
  status: z.enum(businessOrderStatuses).optional(),
  orderType: z.enum(businessOrderTypes).optional(),
  scope: z.enum(["buyer", "seller", "all"]).optional(),
});

export const businessOrderStatusSchema = z.object({
  status: z.enum(businessOrderStatuses),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const createPaymentIntentSchema = z.object({
  provider: z.enum(paymentProviders).default("DEMO"),
  amountCents: z.number().int().positive().optional(),
  metadata: json.optional().nullable(),
});

export const paymentDecisionSchema = z.object({
  status: z.enum(["CAPTURED", "FAILED", "CANCELLED", "REFUNDED"]),
  providerRef: z.string().trim().max(200).optional().nullable(),
});

export const paymentQuerySchema = z.object({
  status: z.enum(["PENDING", "REQUIRES_ACTION", "AUTHORIZED", "CAPTURED", "FAILED", "REFUNDED", "CANCELLED"]).optional(),
});

export const logisticsProviderSchema = z.object({
  organizationId: uuid.optional().nullable(),
  name: z.string().trim().min(2).max(160),
  nameEn: z.string().trim().max(160).optional().nullable(),
  modes: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  regions: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  customsClearance: z.boolean().optional(),
  trackingWebhookSupported: z.boolean().optional(),
  contactEmail: z.email().optional().nullable(),
});

export const logisticsProviderQuerySchema = z.object({
  mode: z.string().trim().max(40).optional(),
  region: z.string().trim().max(80).optional(),
});

const financialServiceTypes = [
  "INVOICE_FINANCING",
  "WORKING_CAPITAL",
  "TRADE_FINANCE",
  "EQUIPMENT_FINANCE",
  "INSURANCE",
  "BNPL",
] as const;

export const createFinancialServiceSchema = z.object({
  providerName: z.string().trim().min(2).max(160),
  providerNameEn: z.string().trim().max(160).optional().nullable(),
  serviceType: z.enum(financialServiceTypes),
  titleAr: z.string().trim().min(3).max(180),
  titleEn: z.string().trim().min(3).max(180),
  descriptionAr: z.string().trim().min(10).max(2000),
  descriptionEn: z.string().trim().min(10).max(2000),
  minAmountCents: z.number().int().nonnegative().optional().nullable(),
  maxAmountCents: z.number().int().nonnegative().optional().nullable(),
  currency,
  termsSummary: z.string().trim().max(1000).optional().nullable(),
  active: z.boolean().optional(),
  isSandbox: z.boolean().optional(),
});

export const financialServiceQuerySchema = z.object({
  serviceType: z.enum(financialServiceTypes).optional(),
  active: z.enum(["true", "false"]).optional(),
});

export const financialServiceRequestSchema = z.object({
  serviceId: uuid,
  organizationId: uuid,
  requestedAmountCents: z.number().int().positive(),
  purpose: z.string().trim().min(5).max(1000),
});

export const financialServiceDecisionSchema = z.object({
  status: z.enum(["IN_REVIEW", "APPROVED", "DECLINED"]),
  reviewerNotes: z.string().trim().max(1000).optional().nullable(),
});

export const financialServiceRequestQuerySchema = z.object({
  status: z.enum(["SUBMITTED", "IN_REVIEW", "APPROVED", "DECLINED"]).optional(),
  organizationId: uuid.optional(),
});

export const loyaltyRedeemSchema = z.object({
  points: z.number().int().positive(),
  reason: z.string().trim().min(3).max(200),
});

export const loyaltyEarnSchema = z.object({
  accountId: uuid,
  points: z.number().int().positive().max(100000),
  reason: z.string().trim().min(3).max(200),
  referenceType: z.string().trim().max(40).optional().nullable(),
  referenceId: uuid.optional().nullable(),
  idempotencyKey: z.string().trim().min(3).max(120).optional(),
});

export const aiConversationSchema = z.object({
  title: z.string().trim().max(160).optional().nullable(),
  locale: z.enum(["ar", "en"]).optional(),
  organizationId: uuid.optional().nullable(),
  contextType: z.string().trim().max(60).optional().nullable(),
  contextId: uuid.optional().nullable(),
});

export const aiMessageSchema = z.object({
  content: z.string().trim().min(1).max(4000),
  locale: z.enum(["ar", "en"]).optional(),
});

export const aiSearchSchema = z.object({
  query: z.string().trim().min(2).max(200),
  locale: z.enum(["ar", "en"]).optional(),
  limit: z.coerce.number().int().min(1).max(20).optional(),
});

export const factoryRecommendationQuerySchema = z.object({
  industryId: z.string().trim().max(80).optional(),
  countryCode: z.string().trim().length(2).transform((value) => value.toUpperCase()).optional(),
  capability: z.string().trim().max(80).optional(),
  privateLabel: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(20).optional(),
});

export const verificationDraftSchema = z.object({
  organizationId: uuid,
  data: z.record(z.string(), z.unknown()),
});

export const verificationDocumentSchema = z.object({
  organizationId: uuid,
  kind: z.enum(VERIFICATION_ALL_DOCUMENT_KINDS),
  title: z.string().trim().min(2).max(180),
  ...artifactFields,
});

export const verificationQuerySchema = z.object({
  kind: z.enum(VERIFICATION_KINDS).optional(),
});

export const adminVerificationQuerySchema = z.object({
  status: z.enum(VERIFICATION_STATUSES).optional(),
  kind: z.enum(VERIFICATION_KINDS).optional(),
});

export const adminVerificationDecisionSchema = z.object({
  status: z.enum(["IN_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"]),
  decisionNotes: z.string().trim().max(1000).optional().nullable(),
});