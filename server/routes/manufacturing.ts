import { Router } from "express";
import type { Prisma } from "@prisma/client";

import { authenticate, requireAccount, requireOrgAccess, requirePlatformAdmin } from "../auth";
import { prisma } from "../db";
import { writeAudit } from "../domain/events";
import { assertPermission, ROLE_SETS } from "../domain/permissions";
import { assertTransition, MANUFACTURING_PROJECT_TRANSITIONS, QUALITY_INSPECTION_TRANSITIONS } from "../domain/transitions";
import { ApiError, asyncRoute, getPagination, routeParam } from "../http";
import {
  createManufacturingProjectSchema,
  createQualityInspectionSchema,
  manufacturingProjectQuerySchema,
  manufacturingStatusSchema,
  qualityInspectionDecisionSchema,
  qualityInspectionQuerySchema,
  updateManufacturingProjectSchema,
} from "../validation";

export const manufacturingRouter = Router();

manufacturingRouter.use(authenticate);

function jsonInput(value: Record<string, unknown> | null | undefined): Prisma.InputJsonValue | undefined {
  return value === null || value === undefined ? undefined : (value as Prisma.InputJsonValue);
}

async function activeOrganizationIds(accountId: string): Promise<string[]> {
  const memberships = await prisma.membership.findMany({
    where: { accountId, status: "ACTIVE" },
    select: { organizationId: true },
  });
  return memberships.map((membership) => membership.organizationId);
}

function manufacturingInclude() {
  return {
    buyerOrg: { select: { id: true, displayName: true, legalName: true, countryCode: true } },
    supplierOrg: { select: { id: true, displayName: true, legalName: true, countryCode: true } },
    factory: { select: { id: true, name: true, slug: true, verificationStatus: true, countryCode: true } },
    rfq: { select: { id: true, title: true, status: true } },
    purchaseOrder: { select: { id: true, status: true } },
    qualityInspections: {
      include: { inspector: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: "desc" as const },
    },
  };
}

async function findProjectForAccount(accountId: string, isPlatformAdmin: boolean, projectId: string) {
  const project = await prisma.manufacturingProject.findUnique({
    where: { id: projectId },
    include: manufacturingInclude(),
  });
  if (!project) {
    throw new ApiError(404, "ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹ ط·آ§ط¸â€‍ط·ع¾ط·آµط¸â€ ط¸ظ¹ط·آ¹ ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط¸ث†ط·آ¬ط¸ث†ط·آ¯", "NOT_FOUND");
  }
  if (isPlatformAdmin) return project;
  const organizationIds = await activeOrganizationIds(accountId);
  const allowed = organizationIds.includes(project.buyerOrgId)
    || (project.supplierOrgId ? organizationIds.includes(project.supplierOrgId) : false);
  if (!allowed) {
    throw new ApiError(403, "ط¸â€‍ط·آ§ ط·ع¾ط¸â€¦ط¸â€‍ط¸ئ’ ط·آµط¸â€‍ط·آ§ط·آ­ط¸ظ¹ط·آ© ط·آ§ط¸â€‍ط¸ث†ط·آµط¸ث†ط¸â€‍ ط·آ¥ط¸â€‍ط¸â€° ط¸â€،ط·آ°ط·آ§ ط·آ§ط¸â€‍ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹", "FORBIDDEN");
  }
  return project;
}

manufacturingRouter.get(
  "/manufacturing/projects",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const query = manufacturingProjectQuerySchema.parse(req.query);
    const organizationIds = await activeOrganizationIds(account.id);
    const ownership = account.isPlatformAdmin && query.scope !== "buyer" && query.scope !== "supplier"
      ? {}
      : query.scope === "buyer"
        ? { buyerOrgId: { in: organizationIds } }
        : query.scope === "supplier"
          ? { supplierOrgId: { in: organizationIds } }
          : {
              OR: [
                { buyerOrgId: { in: organizationIds } },
                { supplierOrgId: { in: organizationIds } },
              ],
            };
    const projects = await prisma.manufacturingProject.findMany({
      where: {
        ...ownership,
        ...(query.status ? { status: query.status } : {}),
        ...(query.projectType ? { projectType: query.projectType } : {}),
      },
      include: manufacturingInclude(),
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ projects });
  }),
);

manufacturingRouter.post(
  "/manufacturing/projects",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = createManufacturingProjectSchema.parse(req.body);
    const context = await requireOrgAccess(req, input.buyerOrgId, ROLE_SETS.manageManufacturing);
    assertPermission(context, "manufacturing.manage");
    if (context.organization.type !== "BUYER") {
      throw new ApiError(400, "ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹ ط·آ§ط¸â€‍ط·ع¾ط·آµط¸â€ ط¸ظ¹ط·آ¹ ط¸ظ¹ط¸عˆط¸â€ ط·آ´ط·آ£ ط¸â€¦ط¸â€  ط¸â€¦ط·آ¤ط·آ³ط·آ³ط·آ© ط¸â€¦ط·آ´ط·ع¾ط·آ±ط¸ظ¹ط·آ©", "INVALID_ORGANIZATION_TYPE");
    }
    if (input.factoryId) {
      const factory = await prisma.factory.findUnique({ where: { id: input.factoryId }, select: { id: true } });
      if (!factory) throw new ApiError(400, "ط·آ§ط¸â€‍ط¸â€¦ط·آµط¸â€ ط·آ¹ ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط¸ث†ط·آ¬ط¸ث†ط·آ¯", "INVALID_FACTORY");
    }
    if (input.supplierOrgId) {
      const supplier = await prisma.organization.findUnique({ where: { id: input.supplierOrgId }, select: { id: true } });
      if (!supplier) throw new ApiError(400, "ط·آ§ط¸â€‍ط¸â€¦ط¸ث†ط·آ±ط·آ¯ ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط¸ث†ط·آ¬ط¸ث†ط·آ¯", "INVALID_SUPPLIER");
    }
    const project = await prisma.manufacturingProject.create({
      data: {
        buyerOrgId: input.buyerOrgId,
        factoryId: input.factoryId ?? null,
        supplierOrgId: input.supplierOrgId ?? null,
        rfqId: input.rfqId ?? null,
        projectType: input.projectType,
        title: input.title,
        description: input.description ?? null,
        productCategory: input.productCategory ?? null,
        targetQuantity: input.targetQuantity,
        unit: input.unit,
        currency: input.currency,
        targetBudgetCents:
          input.targetBudgetCents === null || input.targetBudgetCents === undefined
            ? null
            : BigInt(input.targetBudgetCents),
        brandingSpecs: jsonInput(input.brandingSpecs),
        packagingSpecs: jsonInput(input.packagingSpecs),
        formulationSpecs: jsonInput(input.formulationSpecs),
        createdByAccountId: account.id,
      },
      include: manufacturingInclude(),
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: input.buyerOrgId,
      action: "MANUFACTURING_PROJECT_CREATED",
      resourceType: "ManufacturingProject",
      resourceId: project.id,
      metadata: { projectType: input.projectType, targetQuantity: input.targetQuantity },
    });
    res.status(201).json({ project });
  }),
);

manufacturingRouter.get(
  "/manufacturing/projects/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const project = await findProjectForAccount(account.id, account.isPlatformAdmin, routeParam(req.params.id));
    res.json({ project });
  }),
);

manufacturingRouter.patch(
  "/manufacturing/projects/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const projectId = routeParam(req.params.id);
    const input = updateManufacturingProjectSchema.parse(req.body);
    const existing = await prisma.manufacturingProject.findUnique({
      where: { id: projectId },
      select: { id: true, buyerOrgId: true },
    });
    if (!existing) throw new ApiError(404, "ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹ ط·آ§ط¸â€‍ط·ع¾ط·آµط¸â€ ط¸ظ¹ط·آ¹ ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط¸ث†ط·آ¬ط¸ث†ط·آ¯", "NOT_FOUND");
    const context = await requireOrgAccess(req, existing.buyerOrgId, ROLE_SETS.manageManufacturing);
    assertPermission(context, "manufacturing.manage");
    const project = await prisma.manufacturingProject.update({
      where: { id: projectId },
      data: {
        ...(input.factoryId !== undefined
          ? { factory: input.factoryId ? { connect: { id: input.factoryId } } : { disconnect: true } }
          : {}),
        ...(input.supplierOrgId !== undefined
          ? { supplierOrg: input.supplierOrgId ? { connect: { id: input.supplierOrgId } } : { disconnect: true } }
          : {}),
        ...(input.title ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.productCategory !== undefined ? { productCategory: input.productCategory } : {}),
        ...(input.targetQuantity ? { targetQuantity: input.targetQuantity } : {}),
        ...(input.unit ? { unit: input.unit } : {}),
        ...(input.currency ? { currency: input.currency } : {}),
        ...(input.targetBudgetCents !== undefined
          ? {
              targetBudgetCents:
                input.targetBudgetCents === null ? null : BigInt(input.targetBudgetCents),
            }
          : {}),
        ...(input.brandingSpecs !== undefined ? { brandingSpecs: jsonInput(input.brandingSpecs) } : {}),
        ...(input.packagingSpecs !== undefined ? { packagingSpecs: jsonInput(input.packagingSpecs) } : {}),
        ...(input.formulationSpecs !== undefined ? { formulationSpecs: jsonInput(input.formulationSpecs) } : {}),
      },
      include: manufacturingInclude(),
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: existing.buyerOrgId,
      action: "MANUFACTURING_PROJECT_UPDATED",
      resourceType: "ManufacturingProject",
      resourceId: projectId,
      metadata: { fields: Object.keys(input) },
    });
    res.json({ project });
  }),
);

manufacturingRouter.post(
  "/manufacturing/projects/:id/status",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const projectId = routeParam(req.params.id);
    const input = manufacturingStatusSchema.parse(req.body);
    const project = await prisma.manufacturingProject.findUnique({
      where: { id: projectId },
      select: { id: true, buyerOrgId: true, supplierOrgId: true, status: true },
    });
    if (!project) throw new ApiError(404, "ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹ ط·آ§ط¸â€‍ط·ع¾ط·آµط¸â€ ط¸ظ¹ط·آ¹ ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط¸ث†ط·آ¬ط¸ث†ط·آ¯", "NOT_FOUND");
    const organizationIds = await activeOrganizationIds(account.id);
    const isBuyer = organizationIds.includes(project.buyerOrgId);
    const isSupplier = project.supplierOrgId ? organizationIds.includes(project.supplierOrgId) : false;
    if (!account.isPlatformAdmin && !isBuyer && !isSupplier) {
      throw new ApiError(403, "ط¸â€‍ط·آ§ ط·ع¾ط¸â€¦ط¸â€‍ط¸ئ’ ط·آµط¸â€‍ط·آ§ط·آ­ط¸ظ¹ط·آ© ط·ع¾ط·آ­ط·آ¯ط¸ظ¹ط·آ« ط¸â€،ط·آ°ط·آ§ ط·آ§ط¸â€‍ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹", "FORBIDDEN");
    }
    const orgId = isSupplier && !isBuyer ? project.supplierOrgId! : project.buyerOrgId;
    const context = await requireOrgAccess(req, orgId, ROLE_SETS.manageManufacturing);
    assertPermission(context, "manufacturing.manage");
    assertTransition(MANUFACTURING_PROJECT_TRANSITIONS, project.status, input.status, "ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹ ط·آ§ط¸â€‍ط·ع¾ط·آµط¸â€ ط¸ظ¹ط·آ¹");
    const updated = await prisma.manufacturingProject.update({
      where: { id: projectId },
      data: { status: input.status },
      include: manufacturingInclude(),
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: orgId,
      action: "MANUFACTURING_PROJECT_STATUS_CHANGED",
      resourceType: "ManufacturingProject",
      resourceId: projectId,
      metadata: { from: project.status, to: input.status, notes: input.notes ?? null },
    });
    res.json({ project: updated });
  }),
);

manufacturingRouter.post(
  "/manufacturing/projects/:id/inspections",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const projectId = routeParam(req.params.id);
    const input = createQualityInspectionSchema.parse(req.body);
    const project = await prisma.manufacturingProject.findUnique({
      where: { id: projectId },
      select: { id: true, buyerOrgId: true, supplierOrgId: true, factoryId: true, purchaseOrderId: true, title: true },
    });
    if (!project) throw new ApiError(404, "ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹ ط·آ§ط¸â€‍ط·ع¾ط·آµط¸â€ ط¸ظ¹ط·آ¹ ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط¸ث†ط·آ¬ط¸ث†ط·آ¯", "NOT_FOUND");
    const organizationIds = await activeOrganizationIds(account.id);
    const isBuyer = organizationIds.includes(project.buyerOrgId);
    const isSupplier = project.supplierOrgId ? organizationIds.includes(project.supplierOrgId) : false;
    if (!account.isPlatformAdmin && !isBuyer && !isSupplier) {
      throw new ApiError(403, "ط¸â€‍ط·آ§ ط·ع¾ط¸â€¦ط¸â€‍ط¸ئ’ ط·آµط¸â€‍ط·آ§ط·آ­ط¸ظ¹ط·آ© ط·آ·ط¸â€‍ط·آ¨ ط¸ظ¾ط·آ­ط·آµ ط¸â€‍ط¸â€،ط·آ°ط·آ§ ط·آ§ط¸â€‍ط¸â€¦ط·آ´ط·آ±ط¸ث†ط·آ¹", "FORBIDDEN");
    }
    const orgId = isSupplier && !isBuyer ? project.supplierOrgId! : project.buyerOrgId;
    const context = await requireOrgAccess(req, orgId, ROLE_SETS.manageInspection);
    assertPermission(context, "qualityInspection.manage");
    const inspection = await prisma.qualityInspection.create({
      data: {
        organizationId: project.supplierOrgId ?? project.buyerOrgId,
        factoryId: input.factoryId ?? project.factoryId,
        purchaseOrderId: input.purchaseOrderId ?? project.purchaseOrderId,
        manufacturingProjectId: project.id,
        kind: input.kind,
        status: "REQUESTED",
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        notes: input.notes ?? null,
      },
      include: { inspector: { select: { id: true, fullName: true } } },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: orgId,
      action: "QUALITY_INSPECTION_REQUESTED",
      resourceType: "QualityInspection",
      resourceId: inspection.id,
      metadata: { projectId: project.id, kind: input.kind },
    });
    res.status(201).json({ inspection });
  }),
);

manufacturingRouter.get(
  "/quality-inspections",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const query = qualityInspectionQuerySchema.parse(req.query);
    const organizationIds = await activeOrganizationIds(account.id);
    const inspections = await prisma.qualityInspection.findMany({
      where: {
        ...(account.isPlatformAdmin ? {} : { organizationId: { in: organizationIds } }),
        ...(query.status ? { status: query.status } : {}),
        ...(query.mine === "true" ? { inspectorAccountId: account.id } : {}),
      },
      include: {
        organization: { select: { id: true, displayName: true } },
        factory: { select: { id: true, name: true, slug: true } },
        manufacturingProject: { select: { id: true, title: true, status: true } },
        purchaseOrder: { select: { id: true, status: true } },
        inspector: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ inspections });
  }),
);

manufacturingRouter.get(
  "/admin/quality-inspections",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const query = qualityInspectionQuerySchema.parse(req.query);
    const { skip, take } = getPagination(req);
    const inspections = await prisma.qualityInspection.findMany({
      where: query.status ? { status: query.status } : {},
      include: {
        organization: { select: { id: true, displayName: true } },
        factory: { select: { id: true, name: true, slug: true } },
        manufacturingProject: { select: { id: true, title: true, status: true } },
        purchaseOrder: { select: { id: true, status: true } },
        inspector: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    res.json({ inspections });
  }),
);

manufacturingRouter.patch(
  "/quality-inspections/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const inspectionId = routeParam(req.params.id);
    const input = qualityInspectionDecisionSchema.parse(req.body);
    const inspection = await prisma.qualityInspection.findUnique({
      where: { id: inspectionId },
      select: {
        id: true,
        organizationId: true,
        status: true,
        inspectorAccountId: true,
        manufacturingProjectId: true,
      },
    });
    if (!inspection) throw new ApiError(404, "ط·آ·ط¸â€‍ط·آ¨ ط·آ§ط¸â€‍ط¸ظ¾ط·آ­ط·آµ ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط¸ث†ط·آ¬ط¸ث†ط·آ¯", "NOT_FOUND");
    if (!account.isPlatformAdmin) {
      const isAssignedInspector = inspection.inspectorAccountId === account.id;
      const context = await requireOrgAccess(req, inspection.organizationId, ROLE_SETS.manageInspection);
      assertPermission(context, "qualityInspection.inspect");
      if (!isAssignedInspector && !input.inspectorAccountId) {
        throw new ApiError(403, "ط¸â€‍ط·آ§ ط·ع¾ط¸â€¦ط¸â€‍ط¸ئ’ ط·آµط¸â€‍ط·آ§ط·آ­ط¸ظ¹ط·آ© ط·آ¥ط·آ¯ط·آ§ط·آ±ط·آ© ط¸â€،ط·آ°ط·آ§ ط·آ§ط¸â€‍ط¸ظ¾ط·آ­ط·آµ", "FORBIDDEN");
      }
    }
    assertTransition(QUALITY_INSPECTION_TRANSITIONS, inspection.status, input.status, "ط·آ·ط¸â€‍ط·آ¨ ط·آ§ط¸â€‍ط¸ظ¾ط·آ­ط·آµ");
    const terminal = input.status === "PASSED" || input.status === "FAILED" || input.status === "CONDITIONAL_PASS";
    const updated = await prisma.qualityInspection.update({
      where: { id: inspectionId },
      data: {
        status: input.status,
        ...(input.inspectorAccountId !== undefined
          ? { inspector: input.inspectorAccountId ? { connect: { id: input.inspectorAccountId } } : { disconnect: true } }
          : {}),
        ...(input.checklistResults !== undefined ? { checklistResults: jsonInput(input.checklistResults) } : {}),
        ...(input.defectRate !== undefined
          ? { defectRate: input.defectRate === null ? null : input.defectRate }
          : {}),
        ...(input.score !== undefined ? { score: input.score } : {}),
        ...(input.reportObjectKey !== undefined ? { reportObjectKey: input.reportObjectKey } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(terminal ? { completedAt: new Date() } : {}),
      },
      include: { inspector: { select: { id: true, fullName: true } } },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: inspection.organizationId,
      action: "QUALITY_INSPECTION_UPDATED",
      resourceType: "QualityInspection",
      resourceId: inspectionId,
      metadata: { from: inspection.status, to: input.status, projectId: inspection.manufacturingProjectId },
    });
    res.json({ inspection: updated });
  }),
);
