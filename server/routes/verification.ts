import {
  AccountVerificationDocumentKind,
  FactoryDocumentKind,
  Prisma,
  type RegistrationAccountKind,
  type VerificationStatus,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { Router } from "express";

import { authenticate, requireAccount, requireOrgAccess, requirePlatformAdmin } from "../auth.js";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { writeAudit, writeNotification, writeOutbox } from "../domain/events.js";
import { ROLE_SETS } from "../domain/permissions.js";
import {
  assertVerificationDocumentKind,
  assertVerificationObjectKey,
  computeVerificationCompleteness,
  getMissingRequirements,
  normalizeVerificationData,
  toVerificationData,
  VERIFICATION_DOCUMENT_MIME_TYPES,
  VERIFICATION_SCHEMAS,
  type VerificationData,
} from "../domain/verification.js";
import { ApiError, asyncRoute, getPagination, routeParam } from "../http.js";
import { storageMode } from "../services/storage.js";
import {
  adminVerificationDecisionSchema,
  adminVerificationQuerySchema,
  verificationDocumentSchema,
  verificationDraftSchema,
  verificationQuerySchema,
} from "../validation.js";

const EDITABLE_STATUSES: readonly VerificationStatus[] = ["UNVERIFIED", "DRAFT", "REJECTED"];
const LOCKED_STATUSES: readonly VerificationStatus[] = ["SUBMITTED", "IN_REVIEW", "APPROVED", "SUSPENDED"];

type VerificationWithDocs = Prisma.AccountVerificationGetPayload<{
  include: { documents: true };
}>;

function slugBase(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 60) || "facility";
}

function asString(value: VerificationData[string] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function asNumber(value: VerificationData[string] | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function asBoolean(value: VerificationData[string] | undefined): boolean {
  return value === true;
}

function asStringArray(value: VerificationData[string] | undefined): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function inferKind(
  registrationKind: RegistrationAccountKind | null | undefined,
  businessRole: string | null | undefined,
): RegistrationAccountKind {
  if (registrationKind && VERIFICATION_SCHEMAS[registrationKind]) return registrationKind;
  switch (businessRole) {
    case "FACTORY_OWNER":
    case "FACTORY_MANAGER":
    case "MANUFACTURER":
    case "SUPPLIER":
      return "FACTORY";
    case "LOGISTICS_PROVIDER":
      return "LOGISTICS";
    case "SUPPLY_CHAIN":
      return "SUPPLY_CHAIN";
    case "CONSULTING_OFFICE":
      return "CONSULTING_OFFICE";
    default:
      return "TRADING_COMPANY";
  }
}

async function primaryOrganization(accountId: string) {
  const memberships = await prisma.membership.findMany({
    where: { accountId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) return null;
  const preferred =
    memberships.find((item) => item.role === "OWNER") ??
    memberships.find((item) => item.role === "ADMIN") ??
    memberships[0];
  return preferred.organization;
}

function formatVerification(verification: VerificationWithDocs) {
  const data = toVerificationData(verification.data);
  const documentKinds = verification.documents.map((doc) => doc.kind);
  return {
    id: verification.id,
    organizationId: verification.organizationId,
    accountId: verification.accountId,
    kind: verification.kind,
    status: verification.status,
    data,
    completeness: verification.completeness,
    submittedAt: verification.submittedAt,
    reviewedAt: verification.reviewedAt,
    reviewerAccountId: verification.reviewerAccountId,
    decisionNotes: verification.decisionNotes,
    createdAt: verification.createdAt,
    updatedAt: verification.updatedAt,
    documents: verification.documents.map((doc) => ({
      id: doc.id,
      kind: doc.kind,
      title: doc.title,
      objectKey: doc.objectKey,
      checksum: doc.checksum,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      status: doc.status,
      createdAt: doc.createdAt,
    })),
    schema: VERIFICATION_SCHEMAS[verification.kind],
    requirements: getMissingRequirements(verification.kind, data, documentKinds),
    documentsComplete: getMissingRequirements(verification.kind, data, documentKinds).documents.length === 0,
  };
}

function assertEditable(verification: VerificationWithDocs | null) {
  if (verification && !EDITABLE_STATUSES.includes(verification.status)) {
    throw new ApiError(
      409,
      "تم إرسال التوثيق للمراجعة ولا يمكن تعديله قبل قرار الإدارة",
      "VERIFICATION_LOCKED",
    );
  }
}

async function findVerification(organizationId: string): Promise<VerificationWithDocs | null> {
  return prisma.accountVerification.findUnique({
    where: { organizationId },
    include: { documents: { orderBy: { createdAt: "asc" } } },
  });
}

async function recalculateCompleteness(verificationId: string) {
  const verification = await findVerificationById(verificationId);
  if (!verification) return;
  const data = toVerificationData(verification.data);
  const completeness = computeVerificationCompleteness(
    verification.kind,
    data,
    verification.documents.map((doc) => doc.kind),
  );
  await prisma.accountVerification.update({
    where: { id: verificationId },
    data: { completeness },
  });
}

async function findVerificationById(id: string): Promise<VerificationWithDocs | null> {
  return prisma.accountVerification.findUnique({
    where: { id },
    include: { documents: { orderBy: { createdAt: "asc" } } },
  });
}

async function resolveOwnedVerification(req: Parameters<typeof requireOrgAccess>[0], organizationId: string) {
  const context = await requireOrgAccess(req, organizationId, ROLE_SETS.manageOrganization);
  const account = requireAccount(req);
  if (!account.registrationKind) {
    throw new ApiError(400, "نوع المنشأة غير محدد في الحساب", "REGISTRATION_KIND_REQUIRED");
  }
  const verification = await findVerification(organizationId);
  assertEditable(verification);
  return { context, account, kind: account.registrationKind, verification };
}

export const verificationRouter = Router();
verificationRouter.use(authenticate);

verificationRouter.get(
  "/",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const organization = await primaryOrganization(account.id);
    const kind = inferKind(account.registrationKind, organization?.businessRole ?? account.primaryRole);
    const verification = organization ? await findVerification(organization.id) : null;
    res.json({
      kind,
      schema: VERIFICATION_SCHEMAS[kind],
      organization,
      verification: verification ? formatVerification(verification) : null,
      storageConfigured: storageMode() === "r2",
      requireDocuments: config.requireVerificationDocuments,
      documentMimeTypes: VERIFICATION_DOCUMENT_MIME_TYPES,
    });
  }),
);

verificationRouter.get(
  "/schema",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const requested = verificationQuerySchema.parse(req.query).kind;
    if (requested && !account.isPlatformAdmin) {
      throw new ApiError(403, "غير مصرح بعرض مخطط نوع آخر", "FORBIDDEN");
    }
    const organization = await primaryOrganization(account.id);
    const kind = requested ?? inferKind(account.registrationKind, organization?.businessRole ?? account.primaryRole);
    res.json({
      kind,
      schema: VERIFICATION_SCHEMAS[kind],
      storageConfigured: storageMode() === "r2",
      requireDocuments: config.requireVerificationDocuments,
      documentMimeTypes: VERIFICATION_DOCUMENT_MIME_TYPES,
    });
  }),
);

verificationRouter.put(
  "/draft",
  asyncRoute(async (req, res) => {
    const input = verificationDraftSchema.parse(req.body);
    const { account, kind, verification } = await resolveOwnedVerification(req, input.organizationId);
    const data = normalizeVerificationData(kind, "draft", input.data);
    const docKinds = verification?.documents.map((doc) => doc.kind) ?? [];
    const completeness = computeVerificationCompleteness(kind, data, docKinds);
    const status: VerificationStatus =
      verification?.status === "REJECTED" ? "DRAFT" : verification?.status ?? "DRAFT";

    const saved = await prisma.accountVerification.upsert({
      where: { organizationId: input.organizationId },
      create: {
        organizationId: input.organizationId,
        accountId: account.id,
        kind,
        status,
        data: data as Prisma.InputJsonValue,
        completeness,
      },
      update: {
        status,
        data: data as Prisma.InputJsonValue,
        completeness,
        decisionNotes: verification?.status === "REJECTED" ? null : undefined,
      },
      include: { documents: { orderBy: { createdAt: "asc" } } },
    });

    await writeAudit({
      actorAccountId: account.id,
      organizationId: input.organizationId,
      action: "ACCOUNT_VERIFICATION_DRAFT_SAVED",
      resourceType: "AccountVerification",
      resourceId: saved.id,
      metadata: { status, completeness },
    });
    res.json({ verification: formatVerification(saved) });
  }),
);

verificationRouter.post(
  "/submit",
  asyncRoute(async (req, res) => {
    const input = verificationDraftSchema.parse(req.body);
    const { account, kind, verification } = await resolveOwnedVerification(req, input.organizationId);
    const data = normalizeVerificationData(kind, "submit", input.data);
    const docKinds = verification?.documents.map((doc) => doc.kind) ?? [];
    const missing = getMissingRequirements(kind, data, docKinds);
    if (config.requireVerificationDocuments && missing.documents.length > 0) {
      throw new ApiError(
        400,
        "الوثائق الإلزامية ناقصة قبل إرسال طلب التوثيق",
        "VERIFICATION_DOCUMENTS_REQUIRED",
        { documents: missing.documents },
      );
    }

    const completeness = computeVerificationCompleteness(kind, data, docKinds);
    const submitted = await prisma.accountVerification.upsert({
      where: { organizationId: input.organizationId },
      create: {
        organizationId: input.organizationId,
        accountId: account.id,
        kind,
        status: "SUBMITTED",
        data: data as Prisma.InputJsonValue,
        completeness,
        submittedAt: new Date(),
      },
      update: {
        status: "SUBMITTED",
        data: data as Prisma.InputJsonValue,
        completeness,
        submittedAt: new Date(),
        reviewedAt: null,
        reviewerAccountId: null,
        decisionNotes: null,
      },
      include: { documents: { orderBy: { createdAt: "asc" } } },
    });

    await writeAudit({
      actorAccountId: account.id,
      organizationId: input.organizationId,
      action: "ACCOUNT_VERIFICATION_SUBMITTED",
      resourceType: "AccountVerification",
      resourceId: submitted.id,
      metadata: { kind, completeness, missingDocuments: missing.documents },
    });
    await writeOutbox({
      aggregateType: "AccountVerification",
      aggregateId: submitted.id,
      eventType: "account.verification.submitted",
      payload: { verificationId: submitted.id, organizationId: input.organizationId, accountId: account.id, kind },
    });
    await writeNotification({
      accountId: account.id,
      organizationId: input.organizationId,
      kind: "VERIFICATION",
      title: "تم استلام طلب توثيق الحساب",
      body: "سيقوم فريق سفير بمراجعة بيانات المنشأة والوثائق وإشعارك بالقرار.",
      href: "/verification",
      dedupeKey: `verification:submitted:${submitted.id}:${submitted.submittedAt?.getTime() ?? 0}`,
    });
    res.status(201).json({
      verification: formatVerification(submitted),
      missingDocuments: missing.documents,
    });
  }),
);

verificationRouter.post(
  "/documents",
  asyncRoute(async (req, res) => {
    const input = verificationDocumentSchema.parse(req.body);
    const { account, kind, verification } = await resolveOwnedVerification(req, input.organizationId);
    assertVerificationDocumentKind(kind, input.kind as AccountVerificationDocumentKind);
    assertVerificationObjectKey(input.organizationId, input.objectKey);
    if (!VERIFICATION_DOCUMENT_MIME_TYPES.includes(input.mimeType.toLowerCase() as typeof VERIFICATION_DOCUMENT_MIME_TYPES[number])) {
      throw new ApiError(400, "نوع الملف غير مسموح لوثائق التوثيق", "INVALID_MIME_TYPE");
    }
    if (input.sizeBytes > 25 * 1024 * 1024) {
      throw new ApiError(400, "حجم الملف أكبر من الحد المسموح (25 ميجابايت)", "FILE_TOO_LARGE");
    }

    let verificationId = verification?.id;
    if (!verificationId) {
      const created = await prisma.accountVerification.create({
        data: {
          organizationId: input.organizationId,
          accountId: account.id,
          kind,
          status: "DRAFT",
        },
      });
      verificationId = created.id;
    }

    const document = await prisma.$transaction(async (tx) => {
      await tx.accountVerificationDocument.deleteMany({
        where: { verificationId, kind: input.kind as AccountVerificationDocumentKind },
      });
      return tx.accountVerificationDocument.create({
        data: {
          verificationId,
          organizationId: input.organizationId,
          uploadedByAccountId: account.id,
          kind: input.kind as AccountVerificationDocumentKind,
          title: input.title,
          objectKey: input.objectKey,
          checksum: input.checksum,
          mimeType: input.mimeType.toLowerCase(),
          sizeBytes: input.sizeBytes,
        },
      });
    });
    await recalculateCompleteness(verificationId);
    const updated = await findVerificationById(verificationId);
    await writeAudit({
      actorAccountId: account.id,
      organizationId: input.organizationId,
      action: "ACCOUNT_VERIFICATION_DOCUMENT_ADDED",
      resourceType: "AccountVerificationDocument",
      resourceId: document.id,
      metadata: { kind: document.kind, sizeBytes: document.sizeBytes },
    });
    res.status(201).json({ document, verification: updated ? formatVerification(updated) : null });
  }),
);

verificationRouter.delete(
  "/documents/:documentId",
  asyncRoute(async (req, res) => {
    const documentId = routeParam(req.params.documentId);
    const document = await prisma.accountVerificationDocument.findUnique({ where: { id: documentId } });
    if (!document) throw new ApiError(404, "الوثيقة غير موجودة", "NOT_FOUND");
    const { account } = await resolveOwnedVerification(req, document.organizationId);
    await prisma.accountVerificationDocument.delete({ where: { id: document.id } });
    await recalculateCompleteness(document.verificationId);
    const updated = await findVerificationById(document.verificationId);
    await writeAudit({
      actorAccountId: account.id,
      organizationId: document.organizationId,
      action: "ACCOUNT_VERIFICATION_DOCUMENT_REMOVED",
      resourceType: "AccountVerificationDocument",
      resourceId: document.id,
      metadata: { kind: document.kind },
    });
    res.json({ removed: true, verification: updated ? formatVerification(updated) : null });
  }),
);

/** Platform-admin review endpoints, mounted under /api/admin and /api/v1/admin. */
export const adminVerificationRouter = Router();
adminVerificationRouter.use(authenticate, (req, _res, next) => {
  try {
    requirePlatformAdmin(req);
    next();
  } catch (error) {
    next(error);
  }
});

adminVerificationRouter.get(
  "/",
  asyncRoute(async (req, res) => {
    const query = adminVerificationQuerySchema.parse(req.query);
    const { skip, take } = getPagination(req);
    const where: Prisma.AccountVerificationWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.kind ? { kind: query.kind } : {}),
    };
    const [total, records] = await Promise.all([
      prisma.accountVerification.count({ where }),
      prisma.accountVerification.findMany({
        where,
        include: {
          documents: { orderBy: { createdAt: "asc" } },
          organization: { select: { id: true, legalName: true, displayName: true, countryCode: true, type: true } },
          account: { select: { id: true, fullName: true, companyName: true, email: true, phone: true, city: true } },
        },
        orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
        skip,
        take,
      }),
    ]);
    res.json({
      total,
      verifications: records.map((record) => ({
        ...formatVerification(record),
        organization: record.organization,
        account: record.account,
      })),
    });
  }),
);

adminVerificationRouter.patch(
  "/:id",
  asyncRoute(async (req, res) => {
    const id = routeParam(req.params.id);
    const input = adminVerificationDecisionSchema.parse(req.body);
    const reviewer = requireAccount(req);
    const existing = await findVerificationById(id);
    if (!existing) throw new ApiError(404, "طلب التوثيق غير موجود", "NOT_FOUND");

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.accountVerification.update({
        where: { id },
        data: {
          status: input.status,
          decisionNotes: input.decisionNotes ?? null,
          reviewerAccountId: reviewer.id,
          reviewedAt: new Date(),
        },
        include: { documents: { orderBy: { createdAt: "asc" } } },
      });

      if (input.status === "APPROVED") {
        await syncApprovedVerification(tx, record);
      }
      return record;
    });

    await writeAudit({
      actorAccountId: reviewer.id,
      organizationId: existing.organizationId,
      action: "ACCOUNT_VERIFICATION_REVIEWED",
      resourceType: "AccountVerification",
      resourceId: existing.id,
      metadata: { status: input.status, kind: existing.kind },
    });
    await writeOutbox({
      aggregateType: "AccountVerification",
      aggregateId: existing.id,
      eventType: "account.verification.reviewed",
      payload: {
        verificationId: existing.id,
        organizationId: existing.organizationId,
        accountId: existing.accountId,
        status: input.status,
      },
    });
    await writeNotification({
      accountId: existing.accountId,
      organizationId: existing.organizationId,
      kind: "VERIFICATION",
      title:
        input.status === "APPROVED"
          ? "تم اعتماد توثيق حسابك"
          : input.status === "REJECTED"
            ? "تحتاج بيانات التوثيق إلى تصحيح"
            : "تحديث حالة توثيق الحساب",
      body:
        input.status === "APPROVED"
          ? "اكتمل توثيق منشأتك على سفير ويمكنك الآن استخدام كامل خدمات المنصة."
          : input.status === "REJECTED"
            ? `راجع ملاحظات الإدارة وأعد إرسال الطلب: ${input.decisionNotes ?? "يرجى تصحيح البيانات أو استكمال الوثائق."}`
            : `حالة التوثيق الحالية: ${input.status}. ${input.decisionNotes ?? ""}`.trim(),
      href: "/verification",
      dedupeKey: `verification:reviewed:${existing.id}:${input.status}:${Date.now()}`,
    });
    res.json({ verification: formatVerification(updated) });
  }),
);

type Tx = Prisma.TransactionClient;

/** Activate the matching domain profile once the platform approves an account. */
async function syncApprovedVerification(tx: Tx, verification: VerificationWithDocs) {
  const data = toVerificationData(verification.data);
  const organization = await tx.organization.findUnique({ where: { id: verification.organizationId } });
  if (!organization) return;

  if (verification.kind === "FACTORY") {
    const certifications = asStringArray(data.certifications);
    const supplierData = {
      licenseNumber: asString(data.industrialLicenseNumber) ?? asString(data.commercialRegistrationNumber),
      floorAreaSqm: asNumber(data.floorAreaSqm),
      productionLines: asNumber(data.productionLines),
      annualCapacity: asString(data.annualCapacity),
      minOrderQuantity: asNumber(data.minOrderQuantity),
      leadTimeDays: asNumber(data.leadTimeDays),
      website: asString(data.website),
      certifications,
      capabilities: {
        industrySector: asString(data.industrySector),
        mainProducts: asString(data.mainProducts),
        certifications,
        countryCode: asString(data.countryCode) ?? organization.countryCode,
      },
      verificationStatus: "APPROVED" as const,
    };
    await tx.supplierProfile.upsert({
      where: { organizationId: organization.id },
      create: { organizationId: organization.id, ...supplierData },
      update: supplierData,
    });

    const existingFactory = await tx.factory.findFirst({ where: { organizationId: organization.id } });
    const factoryFields = {
      name: asString(data.legalName) ?? organization.legalName,
      countryCode: (asString(data.countryCode) ?? organization.countryCode).slice(0, 2).toUpperCase(),
      city: asString(data.city),
      address: asString(data.address),
      licenseNumber: supplierData.licenseNumber,
      floorAreaSqm: supplierData.floorAreaSqm,
      productionLines: supplierData.productionLines,
      workerCount: asNumber(data.workerCount),
      annualCapacity: supplierData.annualCapacity,
      oemAvailable: asBoolean(data.oemAvailable),
      odmAvailable: asBoolean(data.odmAvailable),
      privateLabelSupported: asBoolean(data.privateLabelSupported),
      minOrderQuantity: supplierData.minOrderQuantity,
      leadTimeDays: supplierData.leadTimeDays,
      industries: asString(data.industrySector) ? [asString(data.industrySector)!] : [],
      capabilities: supplierData.capabilities as Prisma.InputJsonValue,
      verificationStatus: "APPROVED" as const,
    };
    const factory = existingFactory
      ? await tx.factory.update({ where: { id: existingFactory.id }, data: factoryFields })
      : await tx.factory.create({
          data: {
            organizationId: organization.id,
            slug: `${slugBase(factoryFields.name)}-${randomUUID().slice(0, 8)}`,
            ...factoryFields,
          },
        });

    const validDocumentKinds = new Set<string>(Object.values(FactoryDocumentKind));
    for (const document of verification.documents) {
      const exists = await tx.factoryDocument.findFirst({
        where: { factoryId: factory.id, objectKey: document.objectKey },
      });
      if (exists) continue;
      await tx.factoryDocument.create({
        data: {
          factoryId: factory.id,
          organizationId: organization.id,
          uploadedByAccountId: verification.accountId,
          kind: validDocumentKinds.has(document.kind)
            ? (document.kind as FactoryDocumentKind)
            : FactoryDocumentKind.OTHER,
          title: document.title,
          objectKey: document.objectKey,
          checksum: document.checksum,
          mimeType: document.mimeType,
          sizeBytes: document.sizeBytes,
          status: "VERIFIED",
        },
      });
    }
  }

  if (verification.kind === "LOGISTICS") {
    const modes = asStringArray(data.transportModes).map((mode) => mode.toLowerCase());
    const regions = asString(data.serviceRegions)
      ?.split(/[,،\n]/)
      .map((part) => part.trim())
      .filter(Boolean) ?? [];
    const account = await tx.platformAccount.findUnique({
      where: { id: verification.accountId },
      select: { email: true },
    });
    const providerData = {
      name: asString(data.legalName) ?? organization.legalName,
      modes,
      regions,
      customsClearance: asBoolean(data.customsClearance),
      trackingWebhookSupported: asBoolean(data.trackingIntegrationSupported),
      status: "ACTIVE" as const,
      contactEmail: account?.email ?? null,
    };
    await tx.logisticsProvider.upsert({
      where: { organizationId: organization.id },
      create: { organizationId: organization.id, ...providerData },
      update: providerData,
    });
  }
}

