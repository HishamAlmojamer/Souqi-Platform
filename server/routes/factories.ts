import { Prisma, type VerificationStatus } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { Router } from "express";

import {
  authenticate,
  requireAccount,
  requireOrgAccess,
  requirePlatformAdmin,
} from "../auth";
import { prisma } from "../db";
import { writeAudit, writeOutbox } from "../domain/events";
import { assertPermission, ROLE_SETS } from "../domain/permissions";
import { ApiError, asyncRoute, getPagination, routeParam } from "../http";
import {
  certificateQuerySchema,
  certificateStatusSchema,
  createCertificateSchema,
  createFactoryDocumentSchema,
  createFactorySchema,
  factoryQuerySchema,
  factoryVerificationDecisionSchema,
  factoryVerificationQuerySchema,
  factoryVerificationSubmitSchema,
  updateFactorySchema,
} from "../validation";

export const factoriesRouter = Router();

factoriesRouter.use(authenticate);

function slugBase(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 48);
}

function resolveSlug(name: string, provided?: string): string {
  if (provided) return provided;
  return `${slugBase(name) || "factory"}-${randomUUID().slice(0, 8)}`;
}

function toDate(value?: string | null): Date | null {
  return value ? new Date(value) : null;
}

function jsonInput(
  value: Record<string, unknown> | null | undefined,
): Prisma.InputJsonValue | undefined {
  return value === null || value === undefined ? undefined : (value as Prisma.InputJsonValue);
}

async function activeOrganizationIds(accountId: string): Promise<string[]> {
  const memberships = await prisma.membership.findMany({
    where: { accountId, status: "ACTIVE" },
    select: { organizationId: true },
  });
  return memberships.map((membership) => membership.organizationId);
}

async function isActiveMember(accountId: string, organizationId: string): Promise<boolean> {
  const membership = await prisma.membership.findUnique({
    where: { organizationId_accountId: { organizationId, accountId } },
    select: { status: true },
  });
  return membership?.status === "ACTIVE";
}

async function managedFactory(req: Parameters<typeof requireAccount>[0], factoryId: string) {
  const factory = await prisma.factory.findUnique({
    where: { id: factoryId },
    select: {
      id: true,
      organizationId: true,
      verificationStatus: true,
      _count: { select: { documents: true } },
    },
  });
  if (!factory) {
    throw new ApiError(404, "المصنع غير موجود", "NOT_FOUND");
  }
  const context = await requireOrgAccess(req, factory.organizationId, ROLE_SETS.manageFactory);
  assertPermission(context, "factory.manage");
  return { factory, context };
}

factoriesRouter.get(
  "/factories",
  asyncRoute(async (req, res) => {
    requireAccount(req);
    const query = factoryQuerySchema.parse(req.query);
    const { skip, take } = getPagination(req);
    const verifiedOnly = query.verifiedOnly === true;
    const where: Prisma.FactoryWhereInput = {
      verificationStatus: verifiedOnly
        ? { in: ["APPROVED", "AUDITED_SUPPLIER"] }
        : { in: ["SUBMITTED", "IN_REVIEW", "PENDING_AUDIT", "APPROVED", "AUDITED_SUPPLIER"] },
      ...(query.countryCode ? { countryCode: query.countryCode } : {}),
      ...(query.industry ? { industries: { has: query.industry } } : {}),
      ...(query.oem === true ? { oemAvailable: true } : {}),
      ...(query.odm === true ? { odmAvailable: true } : {}),
      ...(query.privateLabel === true ? { privateLabelSupported: true } : {}),
      ...(query.minOrderQuantity ? { minOrderQuantity: { gte: query.minOrderQuantity } } : {}),
      ...(query.maxLeadTimeDays ? { leadTimeDays: { lte: query.maxLeadTimeDays } } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: "insensitive" } },
              { nameEn: { contains: query.q, mode: "insensitive" } },
              { city: { contains: query.q, mode: "insensitive" } },
              { description: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const factories = await prisma.factory.findMany({
      where,
      include: {
        organization: {
          select: { id: true, displayName: true, legalName: true, countryCode: true },
        },
        _count: { select: { documents: true, certificates: true, products: true } },
      },
      orderBy: [{ ratingAvg: "desc" }, { createdAt: "desc" }],
      skip,
      take,
    });
    res.json({ factories });
  }),
);

factoriesRouter.get(
  "/factories/mine",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const organizationIds = await activeOrganizationIds(account.id);
    const factories = organizationIds.length
      ? await prisma.factory.findMany({
          where: { organizationId: { in: organizationIds } },
          include: {
            organization: {
              select: { id: true, displayName: true, legalName: true, countryCode: true },
            },
            _count: { select: { documents: true, certificates: true, products: true } },
          },
          orderBy: { createdAt: "desc" },
        })
      : [];
    res.json({ factories });
  }),
);

factoriesRouter.get(
  "/factories/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const factoryId = routeParam(req.params.id);
    const base = await prisma.factory.findUnique({
      where: { id: factoryId },
      include: {
        organization: {
          select: { id: true, displayName: true, legalName: true, countryCode: true },
        },
        products: {
          where: { status: "ACTIVE" },
          select: { id: true, title: true, category: true, unit: true, leadTimeDays: true },
          take: 20,
        },
        certificates: {
          where: { status: "VERIFIED" },
          select: { id: true, name: true, standardCode: true, issuer: true, expiresAt: true },
        },
        _count: { select: { documents: true, certificates: true, products: true } },
      },
    });
    if (!base) {
      throw new ApiError(404, "المصنع غير موجود", "NOT_FOUND");
    }
    const canManage =
      account.isPlatformAdmin || (await isActiveMember(account.id, base.organizationId));

    if (!canManage) {
      res.json({ factory: base, canManage: false });
      return;
    }

    const [documents, verifications, certificates] = await Promise.all([
      prisma.factoryDocument.findMany({
        where: { factoryId: base.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          kind: true,
          title: true,
          objectKey: true,
          mimeType: true,
          sizeBytes: true,
          status: true,
          expiresAt: true,
          createdAt: true,
        },
      }),
      prisma.factoryVerification.findMany({
        where: { factoryId: base.id },
        orderBy: { submittedAt: "desc" },
        take: 10,
        select: {
          id: true,
          status: true,
          score: true,
          decisionNotes: true,
          submittedAt: true,
          reviewedAt: true,
          expiresAt: true,
        },
      }),
      prisma.certificate.findMany({
        where: { factoryId: base.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          standardCode: true,
          issuer: true,
          certificateNumber: true,
          status: true,
          issuedAt: true,
          expiresAt: true,
        },
      }),
    ]);

    res.json({ factory: { ...base, documents, verifications, certificates }, canManage: true });
  }),
);

factoriesRouter.post(
  "/factories",
  asyncRoute(async (req, res) => {
    const input = createFactorySchema.parse(req.body);
    const context = await requireOrgAccess(req, input.organizationId, ROLE_SETS.manageFactory);
    assertPermission(context, "factory.manage");
    if (context.organization.type !== "SUPPLIER") {
      throw new ApiError(400, "المصنع يجب أن يتبع مؤسسة مورد", "INVALID_ORGANIZATION_TYPE");
    }
    const account = requireAccount(req);
    const factory = await prisma.factory.create({
      data: {
        organizationId: input.organizationId,
        name: input.name,
        nameEn: input.nameEn ?? null,
        slug: resolveSlug(input.name, input.slug),
        description: input.description ?? null,
        countryCode: input.countryCode,
        city: input.city ?? null,
        address: input.address ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        licenseNumber: input.licenseNumber ?? null,
        floorAreaSqm: input.floorAreaSqm ?? null,
        productionLines: input.productionLines ?? null,
        rdStaffCount: input.rdStaffCount ?? null,
        workerCount: input.workerCount ?? null,
        annualCapacity: input.annualCapacity ?? null,
        oemAvailable: input.oemAvailable ?? true,
        odmAvailable: input.odmAvailable ?? false,
        privateLabelSupported: input.privateLabelSupported ?? false,
        minOrderQuantity: input.minOrderQuantity ?? null,
        leadTimeDays: input.leadTimeDays ?? null,
        capabilities: jsonInput(input.capabilities),
        industries: input.industries ?? [],
      },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: factory.organizationId,
      action: "FACTORY_CREATED",
      resourceType: "Factory",
      resourceId: factory.id,
    });
    res.status(201).json({ factory });
  }),
);

factoriesRouter.patch(
  "/factories/:id",
  asyncRoute(async (req, res) => {
    const input = updateFactorySchema.parse(req.body);
    const { factory } = await managedFactory(req, routeParam(req.params.id));
    const account = requireAccount(req);
    const updated = await prisma.factory.update({
      where: { id: factory.id },
      data: {
        ...(input.name === undefined ? {} : { name: input.name }),
        ...(input.nameEn === undefined ? {} : { nameEn: input.nameEn }),
        ...(input.slug === undefined ? {} : { slug: input.slug }),
        ...(input.description === undefined ? {} : { description: input.description }),
        ...(input.countryCode === undefined ? {} : { countryCode: input.countryCode }),
        ...(input.city === undefined ? {} : { city: input.city }),
        ...(input.address === undefined ? {} : { address: input.address }),
        ...(input.latitude === undefined ? {} : { latitude: input.latitude }),
        ...(input.longitude === undefined ? {} : { longitude: input.longitude }),
        ...(input.licenseNumber === undefined ? {} : { licenseNumber: input.licenseNumber }),
        ...(input.floorAreaSqm === undefined ? {} : { floorAreaSqm: input.floorAreaSqm }),
        ...(input.productionLines === undefined ? {} : { productionLines: input.productionLines }),
        ...(input.rdStaffCount === undefined ? {} : { rdStaffCount: input.rdStaffCount }),
        ...(input.workerCount === undefined ? {} : { workerCount: input.workerCount }),
        ...(input.annualCapacity === undefined ? {} : { annualCapacity: input.annualCapacity }),
        ...(input.oemAvailable === undefined ? {} : { oemAvailable: input.oemAvailable }),
        ...(input.odmAvailable === undefined ? {} : { odmAvailable: input.odmAvailable }),
        ...(input.privateLabelSupported === undefined
          ? {}
          : { privateLabelSupported: input.privateLabelSupported }),
        ...(input.minOrderQuantity === undefined
          ? {}
          : { minOrderQuantity: input.minOrderQuantity }),
        ...(input.leadTimeDays === undefined ? {} : { leadTimeDays: input.leadTimeDays }),
        ...(input.capabilities === undefined
          ? {}
          : {
              capabilities:
                input.capabilities === null ? Prisma.JsonNull : jsonInput(input.capabilities),
            }),
        ...(input.industries === undefined ? {} : { industries: input.industries }),
      },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: factory.organizationId,
      action: "FACTORY_UPDATED",
      resourceType: "Factory",
      resourceId: factory.id,
    });
    res.json({ factory: updated });
  }),
);

factoriesRouter.post(
  "/factories/:id/documents",
  asyncRoute(async (req, res) => {
    const input = createFactoryDocumentSchema.parse(req.body);
    const { factory, context } = await managedFactory(req, routeParam(req.params.id));
    const account = requireAccount(req);
    if (!input.objectKey.startsWith(`${context.organizationId}/`)) {
      throw new ApiError(400, "مفتاح الملف يجب أن يبدأ بمعرّف المؤسسة", "INVALID_OBJECT_KEY");
    }
    const document = await prisma.factoryDocument.create({
      data: {
        factoryId: factory.id,
        organizationId: context.organizationId,
        uploadedByAccountId: account.id,
        kind: input.kind,
        title: input.title,
        objectKey: input.objectKey,
        checksum: input.checksum,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        expiresAt: toDate(input.expiresAt),
      },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: context.organizationId,
      action: "FACTORY_DOCUMENT_ADDED",
      resourceType: "FactoryDocument",
      resourceId: document.id,
      metadata: { kind: document.kind },
    });
    res.status(201).json({ document });
  }),
);

factoriesRouter.delete(
  "/factories/:id/documents/:documentId",
  asyncRoute(async (req, res) => {
    const { factory, context } = await managedFactory(req, routeParam(req.params.id));
    const account = requireAccount(req);
    const document = await prisma.factoryDocument.findFirst({
      where: { id: routeParam(req.params.documentId), factoryId: factory.id },
    });
    if (!document) {
      throw new ApiError(404, "الوثيقة غير موجودة", "NOT_FOUND");
    }
    await prisma.factoryDocument.delete({ where: { id: document.id } });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: context.organizationId,
      action: "FACTORY_DOCUMENT_REMOVED",
      resourceType: "FactoryDocument",
      resourceId: document.id,
    });
    res.json({ removed: true });
  }),
);

factoriesRouter.post(
  "/factories/:id/verification",
  asyncRoute(async (req, res) => {
    const input = factoryVerificationSubmitSchema.parse(req.body);
    const { factory, context } = await managedFactory(req, routeParam(req.params.id));
    const account = requireAccount(req);
    if (factory._count.documents === 0) {
      throw new ApiError(409, "أضف وثيقة واحدة على الأقل قبل طلب التوثيق", "DOCUMENTS_REQUIRED");
    }
    const verification = await prisma.$transaction(async (tx) => {
      const created = await tx.factoryVerification.create({
        data: {
          factoryId: factory.id,
          organizationId: context.organizationId,
          status: "SUBMITTED",
          checklist: jsonInput(input.checklist),
        },
      });
      await tx.factory.update({
        where: { id: factory.id },
        data: { verificationStatus: "SUBMITTED" },
      });
      return created;
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: context.organizationId,
      action: "FACTORY_VERIFICATION_SUBMITTED",
      resourceType: "FactoryVerification",
      resourceId: verification.id,
    });
    await writeOutbox({
      aggregateType: "Factory",
      aggregateId: factory.id,
      eventType: "factory.verification.submitted",
      payload: { factoryId: factory.id, organizationId: context.organizationId },
    });
    res.status(201).json({ verification });
  }),
);

factoriesRouter.get(
  "/admin/factories/verifications",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const query = factoryVerificationQuerySchema.parse(req.query);
    const { skip, take } = getPagination(req);
    const verifications = await prisma.factoryVerification.findMany({
      where: {
        status: query.status ?? { in: ["SUBMITTED", "IN_REVIEW", "PENDING_AUDIT"] },
      },
      include: {
        factory: {
          select: {
            id: true,
            name: true,
            nameEn: true,
            slug: true,
            verificationStatus: true,
            organizationId: true,
            organization: {
              select: { id: true, displayName: true, legalName: true, countryCode: true },
            },
          },
        },
      },
      orderBy: { submittedAt: "asc" },
      skip,
      take,
    });
    res.json({ verifications });
  }),
);

factoriesRouter.patch(
  "/admin/factories/verifications/:id",
  asyncRoute(async (req, res) => {
    const account = requirePlatformAdmin(req);
    const input = factoryVerificationDecisionSchema.parse(req.body);
    const verificationId = routeParam(req.params.id);
    const existing = await prisma.factoryVerification.findUnique({
      where: { id: verificationId },
      select: { id: true, factoryId: true, organizationId: true, reviewerAccountId: true },
    });
    if (!existing) {
      throw new ApiError(404, "طلب التوثيق غير موجود", "NOT_FOUND");
    }
    const result = await prisma.$transaction(async (tx) => {
      const verification = await tx.factoryVerification.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          score: input.score ?? undefined,
          decisionNotes: input.decisionNotes ?? undefined,
          expiresAt: input.expiresAt === undefined ? undefined : toDate(input.expiresAt),
          reviewerAccountId: existing.reviewerAccountId ?? account.id,
          reviewedAt: new Date(),
        },
      });
      const factory = await tx.factory.update({
        where: { id: existing.factoryId },
        data: { verificationStatus: input.status as VerificationStatus },
      });
      return { verification, factory };
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: existing.organizationId,
      action: "FACTORY_VERIFICATION_REVIEWED",
      resourceType: "FactoryVerification",
      resourceId: existing.id,
      metadata: { status: input.status, score: input.score ?? null },
    });
    await writeOutbox({
      aggregateType: "Factory",
      aggregateId: existing.factoryId,
      eventType: "factory.verification.reviewed",
      payload: {
        factoryId: existing.factoryId,
        organizationId: existing.organizationId,
        status: input.status,
      },
    });
    res.json(result);
  }),
);

factoriesRouter.get(
  "/certificates",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const query = certificateQuerySchema.parse(req.query);
    const { skip, take } = getPagination(req);
    const myOrgIds = account.isPlatformAdmin ? [] : await activeOrganizationIds(account.id);
    const canSeeAllStatuses = query.organizationId
      ? account.isPlatformAdmin || myOrgIds.includes(query.organizationId)
      : false;
    const where: Prisma.CertificateWhereInput = {
      status: query.status ?? (canSeeAllStatuses ? undefined : "VERIFIED"),
      ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      ...(query.factoryId ? { factoryId: query.factoryId } : {}),
      ...(query.productId ? { productId: query.productId } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: "insensitive" } },
              { standardCode: { contains: query.q, mode: "insensitive" } },
              { issuer: { contains: query.q, mode: "insensitive" } },
              { certificateNumber: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const certificates = await prisma.certificate.findMany({
      where,
      include: {
        organization: { select: { id: true, displayName: true, legalName: true } },
        factory: { select: { id: true, name: true, slug: true, countryCode: true } },
        product: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    res.json({ certificates });
  }),
);

factoriesRouter.post(
  "/certificates",
  asyncRoute(async (req, res) => {
    const input = createCertificateSchema.parse(req.body);
    const context = await requireOrgAccess(req, input.organizationId, ROLE_SETS.manageFactory);
    assertPermission(context, "certificate.manage");
    const account = requireAccount(req);
    if (input.objectKey && !input.objectKey.startsWith(`${context.organizationId}/`)) {
      throw new ApiError(400, "مفتاح الملف يجب أن يبدأ بمعرّف المؤسسة", "INVALID_OBJECT_KEY");
    }
    if (input.factoryId) {
      const factory = await prisma.factory.findFirst({
        where: { id: input.factoryId, organizationId: context.organizationId },
        select: { id: true },
      });
      if (!factory) {
        throw new ApiError(404, "المصنع غير موجود", "NOT_FOUND");
      }
    }
    if (input.productId) {
      const product = await prisma.product.findFirst({
        where: { id: input.productId, supplierOrgId: context.organizationId },
        select: { id: true },
      });
      if (!product) {
        throw new ApiError(404, "المنتج غير موجود", "NOT_FOUND");
      }
    }
    const certificate = await prisma.certificate.create({
      data: {
        organizationId: context.organizationId,
        factoryId: input.factoryId ?? null,
        productId: input.productId ?? null,
        name: input.name,
        standardCode: input.standardCode,
        issuer: input.issuer,
        certificateNumber: input.certificateNumber ?? null,
        objectKey: input.objectKey ?? null,
        issuedAt: toDate(input.issuedAt),
        expiresAt: toDate(input.expiresAt),
      },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: context.organizationId,
      action: "CERTIFICATE_ADDED",
      resourceType: "Certificate",
      resourceId: certificate.id,
      metadata: { standardCode: certificate.standardCode },
    });
    res.status(201).json({ certificate });
  }),
);

factoriesRouter.patch(
  "/admin/certificates/:id",
  asyncRoute(async (req, res) => {
    const account = requirePlatformAdmin(req);
    const input = certificateStatusSchema.parse(req.body);
    const certificateId = routeParam(req.params.id);
    const existing = await prisma.certificate.findUnique({
      where: { id: certificateId },
      select: { id: true, organizationId: true },
    });
    if (!existing) {
      throw new ApiError(404, "الشهادة غير موجودة", "NOT_FOUND");
    }
    const certificate = await prisma.certificate.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        verifiedByAccountId: input.status === "VERIFIED" ? account.id : null,
      },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: existing.organizationId,
      action: "CERTIFICATE_REVIEWED",
      resourceType: "Certificate",
      resourceId: existing.id,
      metadata: { status: input.status, notes: input.notes ?? null },
    });
    res.json({ certificate });
  }),
);

factoriesRouter.delete(
  "/certificates/:id",
  asyncRoute(async (req, res) => {
    const certificateId = routeParam(req.params.id);
    const certificate = await prisma.certificate.findUnique({
      where: { id: certificateId },
      select: { id: true, organizationId: true },
    });
    if (!certificate) {
      throw new ApiError(404, "الشهادة غير موجودة", "NOT_FOUND");
    }
    const context = await requireOrgAccess(req, certificate.organizationId, ROLE_SETS.manageFactory);
    assertPermission(context, "certificate.manage");
    const account = requireAccount(req);
    await prisma.certificate.delete({ where: { id: certificate.id } });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: certificate.organizationId,
      action: "CERTIFICATE_REMOVED",
      resourceType: "Certificate",
      resourceId: certificate.id,
    });
    res.json({ removed: true });
  }),
);
