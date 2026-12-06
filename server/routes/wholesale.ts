import { Router } from "express";

import { authenticate, requireAccount, requireOrgAccess, requirePlatformAdmin } from "../auth";
import { prisma } from "../db";
import { writeAudit } from "../domain/events";
import { assertPermission, ROLE_SETS } from "../domain/permissions";
import { ApiError, asyncRoute, routeParam } from "../http";
import {
  replaceWholesaleTiersSchema,
  wholesaleAccountApplicationSchema,
  wholesaleAccountDecisionSchema,
  wholesaleAccountQuerySchema,
  wholesaleProductQuerySchema,
} from "../validation";

export const wholesaleRouter = Router();

wholesaleRouter.use(authenticate);

async function activeOrganizationIds(accountId: string): Promise<string[]> {
  const memberships = await prisma.membership.findMany({
    where: { accountId, status: "ACTIVE" },
    select: { organizationId: true },
  });
  return memberships.map((membership) => membership.organizationId);
}

wholesaleRouter.get(
  "/wholesale/products",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    if (!account.isPlatformAdmin) {
      const membership = await prisma.membership.findFirst({
        where: { accountId: account.id, status: "ACTIVE" },
        select: { id: true },
      });
      if (!membership) {
        throw new ApiError(403, "لا تملك صلاحية الوصول إلى سوق الجملة", "FORBIDDEN");
      }
    }
    const query = wholesaleProductQuerySchema.parse(req.query);
    const products = await prisma.product.findMany({
      where: {
        status: "ACTIVE",
        wholesaleEnabled: true,
        ...(query.industryId ? { industryId: query.industryId } : {}),
        ...(query.supplierOrgId ? { supplierOrgId: query.supplierOrgId } : {}),
        ...(query.q
          ? {
              OR: [
                { title: { contains: query.q, mode: "insensitive" } },
                { description: { contains: query.q, mode: "insensitive" } },
                { category: { contains: query.q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        supplierOrg: {
          select: {
            id: true,
            displayName: true,
            legalName: true,
            countryCode: true,
            supplierProfile: { select: { verificationStatus: true } },
          },
        },
        industry: { select: { id: true, code: true, nameAr: true } },
        media: { orderBy: { sortOrder: "asc" }, take: 1 },
        wholesalePriceTiers: { orderBy: { minQuantity: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const visible = query.minQuantity
      ? products.filter((product) => product.wholesalePriceTiers.some((tier) => tier.minQuantity <= query.minQuantity!))
      : products;
    res.json({ products: visible });
  }),
);

wholesaleRouter.get(
  "/wholesale/account",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const organizationId = typeof req.query.organizationId === "string" ? req.query.organizationId : "";
    if (!organizationId) {
      const memberships = await activeOrganizationIds(account.id);
      if (memberships.length === 0) {
        throw new ApiError(400, "لا توجد مؤسسة نشطة", "NO_ORGANIZATION");
      }
      const existing = await prisma.wholesaleAccount.findFirst({
        where: { organizationId: { in: memberships } },
        include: { organization: { select: { id: true, displayName: true, countryCode: true } } },
      });
      res.json({ account: existing });
      return;
    }
    const context = await requireOrgAccess(req, organizationId, ROLE_SETS.manageOrder);
    assertPermission(context, "wholesale.view");
    const wholesaleAccount = await prisma.wholesaleAccount.findUnique({
      where: { organizationId },
      include: { organization: { select: { id: true, displayName: true, countryCode: true } } },
    });
    res.json({ account: wholesaleAccount });
  }),
);

wholesaleRouter.post(
  "/wholesale/accounts",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = wholesaleAccountApplicationSchema.parse(req.body);
    const context = await requireOrgAccess(req, input.organizationId, ROLE_SETS.manageOrder);
    assertPermission(context, "wholesale.manage");
    if (context.organization.type !== "BUYER") {
      throw new ApiError(400, "حساب الجملة يُطلب من مؤسسة مشترية", "INVALID_ORGANIZATION_TYPE");
    }
    const existing = await prisma.wholesaleAccount.findUnique({ where: { organizationId: input.organizationId } });
    if (existing) {
      throw new ApiError(409, "يوجد طلب حساب جملة لهذه المؤسسة", "WHOLESALE_ACCOUNT_EXISTS");
    }
    const wholesaleAccount = await prisma.wholesaleAccount.create({
      data: {
        organizationId: input.organizationId,
        accountId: account.id,
        businessType: input.businessType,
        taxId: input.taxId ?? null,
        commercialRegNumber: input.commercialRegNumber ?? null,
        creditLimitCents:
          input.requestedCreditLimitCents === null || input.requestedCreditLimitCents === undefined
            ? null
            : BigInt(input.requestedCreditLimitCents),
        currency: input.currency,
        paymentTerms: input.paymentTerms?.trim() || "PREPAID",
        status: "PENDING",
      },
      include: { organization: { select: { id: true, displayName: true, countryCode: true } } },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: input.organizationId,
      action: "WHOLESALE_ACCOUNT_REQUESTED",
      resourceType: "WholesaleAccount",
      resourceId: wholesaleAccount.id,
      metadata: { businessType: input.businessType },
    });
    res.status(201).json({ account: wholesaleAccount });
  }),
);

wholesaleRouter.get(
  "/admin/wholesale/accounts",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const query = wholesaleAccountQuerySchema.parse(req.query);
    const accounts = await prisma.wholesaleAccount.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      },
      include: {
        organization: { select: { id: true, displayName: true, legalName: true, countryCode: true } },
        account: { select: { id: true, fullName: true, email: true } },
        approvedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ accounts });
  }),
);

wholesaleRouter.patch(
  "/admin/wholesale/accounts/:id",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = wholesaleAccountDecisionSchema.parse(req.body);
    const accountId = routeParam(req.params.id);
    const existing = await prisma.wholesaleAccount.findUnique({
      where: { id: accountId },
      select: { id: true, organizationId: true, status: true },
    });
    if (!existing) {
      throw new ApiError(404, "حساب الجملة غير موجود", "NOT_FOUND");
    }
    const wholesaleAccount = await prisma.wholesaleAccount.update({
      where: { id: accountId },
      data: {
        status: input.status,
        ...(input.tier ? { tier: input.tier } : {}),
        ...(input.creditLimitCents !== undefined
          ? {
              creditLimitCents:
                input.creditLimitCents === null ? null : BigInt(input.creditLimitCents),
            }
          : {}),
        ...(input.status === "APPROVED"
          ? { approvedByAccountId: actor.id, approvedAt: new Date() }
          : {}),
      },
      include: { organization: { select: { id: true, displayName: true } } },
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId: existing.organizationId,
      action: "WHOLESALE_ACCOUNT_DECIDED",
      resourceType: "WholesaleAccount",
      resourceId: wholesaleAccount.id,
      metadata: { from: existing.status, to: input.status, tier: input.tier ?? null, notes: input.notes ?? null },
    });
    res.json({ account: wholesaleAccount });
  }),
);

wholesaleRouter.put(
  "/products/:id/wholesale-tiers",
  asyncRoute(async (req, res) => {
    const input = replaceWholesaleTiersSchema.parse(req.body);
    const productId = routeParam(req.params.id);
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, supplierOrgId: true, title: true },
    });
    if (!product) {
      throw new ApiError(404, "المنتج غير موجود", "NOT_FOUND");
    }
    const account = requireAccount(req);
    const context = await requireOrgAccess(req, product.supplierOrgId, ROLE_SETS.manageProduct);
    assertPermission(context, "product.manage");
    await prisma.$transaction([
      prisma.wholesalePriceTier.deleteMany({ where: { productId } }),
      ...input.tiers.map((tier) => prisma.wholesalePriceTier.create({
        data: {
          productId,
          minQuantity: tier.minQuantity,
          maxQuantity: tier.maxQuantity ?? null,
          unitPriceCents: BigInt(tier.unitPriceCents),
          currency: tier.currency,
        },
      })),
    ]);
    const tiers = await prisma.wholesalePriceTier.findMany({
      where: { productId },
      orderBy: { minQuantity: "asc" },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: product.supplierOrgId,
      action: "WHOLESALE_TIERS_UPDATED",
      resourceType: "Product",
      resourceId: productId,
      metadata: { tiers: input.tiers.length },
    });
    res.json({ tiers });
  }),
);

wholesaleRouter.get(
  "/wholesale/rfqs/:id/comparison",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const rfqId = routeParam(req.params.id);
    const rfq = await prisma.rfq.findUnique({
      where: { id: rfqId },
      include: {
        buyerOrganization: { select: { id: true, displayName: true } },
        industry: { select: { id: true, code: true, nameAr: true } },
      },
    });
    if (!rfq) {
      throw new ApiError(404, "طلب العرض غير موجود", "NOT_FOUND");
    }
    const organizationIds = await activeOrganizationIds(account.id);
    const isBuyer = organizationIds.includes(rfq.buyerOrgId);
    let invited = false;
    if (!isBuyer && organizationIds.length > 0) {
      const invitation = await prisma.rfqInvitation.findFirst({
        where: { rfqId, supplierOrgId: { in: organizationIds } },
        select: { id: true },
      });
      invited = Boolean(invitation);
    }
    if (!account.isPlatformAdmin && !isBuyer && !invited) {
      throw new ApiError(403, "لا تملك صلاحية مقارنة عروض هذا الطلب", "FORBIDDEN");
    }
    const quotes = await prisma.quote.findMany({
      where: { rfqId },
      include: {
        lines: { orderBy: { sortOrder: "asc" } },
        supplierOrg: {
          select: {
            id: true,
            displayName: true,
            legalName: true,
            countryCode: true,
            supplierProfile: { select: { verificationStatus: true } },
          },
        },
      },
      orderBy: [{ revision: "desc" }, { submittedAt: "desc" }],
    });
    const withTotals = quotes.map((quote) => ({
      ...quote,
      totalCents: quote.lines.reduce((sum, line) => sum + Number(line.totalPriceCents), 0),
    }));
    withTotals.sort((a, b) => a.totalCents - b.totalCents);
    res.json({
      rfq,
      quotes: withTotals,
      lowestTotalCents: withTotals[0]?.totalCents ?? null,
    });
  }),
);
