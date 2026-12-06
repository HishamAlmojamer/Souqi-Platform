import { Router } from "express";

import { authenticate, requireAccount, requirePlatformAdmin } from "../auth";
import { prisma } from "../db";
import { writeAudit } from "../domain/events";
import { ApiError, asyncRoute, routeParam } from "../http";
import {
  createEntrepreneurResourceSchema,
  createMarketObservatorySchema,
  createReviewSchema,
  entrepreneurPlanSchema,
  entrepreneurResourceQuerySchema,
  marketObservatoryQuerySchema,
  reviewTargetParamsSchema,
  updateEntrepreneurPlanSchema,
} from "../validation";

export const marketplaceRouter = Router();

marketplaceRouter.use(authenticate);

type ReviewTarget = { organizationId: string | null; label: string };

async function resolveReviewTarget(targetType: string, targetId: string): Promise<ReviewTarget> {
  if (targetType === "FACTORY") {
    const factory = await prisma.factory.findUnique({
      where: { id: targetId },
      select: { organizationId: true, name: true },
    });
    if (!factory) throw new ApiError(404, "المصنع غير موجود", "NOT_FOUND");
    return { organizationId: factory.organizationId, label: factory.name };
  }
  if (targetType === "PRODUCT") {
    const product = await prisma.product.findUnique({
      where: { id: targetId },
      select: { supplierOrgId: true, title: true },
    });
    if (!product) throw new ApiError(404, "المنتج غير موجود", "NOT_FOUND");
    return { organizationId: product.supplierOrgId, label: product.title };
  }
  if (targetType === "ORGANIZATION") {
    const organization = await prisma.organization.findUnique({
      where: { id: targetId },
      select: { id: true, displayName: true },
    });
    if (!organization) throw new ApiError(404, "المؤسسة غير موجودة", "NOT_FOUND");
    return { organizationId: organization.id, label: organization.displayName };
  }
  if (targetType === "LOGISTICS_PROVIDER") {
    const provider = await prisma.logisticsProvider.findUnique({
      where: { id: targetId },
      select: { organizationId: true, name: true },
    });
    if (!provider) throw new ApiError(404, "مزود الشحن غير موجود", "NOT_FOUND");
    return { organizationId: provider.organizationId, label: provider.name };
  }
  throw new ApiError(400, "نوع هدف التقييم غير مدعوم", "INVALID_TARGET_TYPE");
}

async function activeOrganizationIds(accountId: string): Promise<string[]> {
  const memberships = await prisma.membership.findMany({
    where: { accountId, status: "ACTIVE" },
    select: { organizationId: true },
  });
  return memberships.map((membership) => membership.organizationId);
}

async function refreshFactoryRating(factoryId: string): Promise<void> {
  const aggregate = await prisma.review.aggregate({
    where: { targetType: "FACTORY", targetId: factoryId, published: true },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await prisma.factory.update({
    where: { id: factoryId },
    data: {
      ratingAvg: aggregate._avg.rating ?? 0,
      reviewCount: aggregate._count._all,
    },
  });
}

async function reviewSummary(targetType: string, targetId: string) {
  const reviews = await prisma.review.findMany({
    where: { targetType: targetType as never, targetId, published: true },
    select: { rating: true },
  });
  const count = reviews.length;
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  const distribution = [1, 2, 3, 4, 5].reduce<Record<string, number>>((acc, rating) => {
    acc[String(rating)] = reviews.filter((review) => review.rating === rating).length;
    return acc;
  }, {});
  return {
    average: count === 0 ? 0 : Math.round((total / count) * 100) / 100,
    count,
    distribution,
  };
}

marketplaceRouter.get(
  "/reviews/:targetType/:targetId",
  asyncRoute(async (req, res) => {
    requireAccount(req);
    const params = reviewTargetParamsSchema.parse(req.params);
    const reviews = await prisma.review.findMany({
      where: { targetType: params.targetType, targetId: params.targetId, published: true },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        reviewer: { select: { id: true, fullName: true, companyName: true } },
        reviewerOrg: { select: { id: true, displayName: true } },
      },
    });
    res.json({ reviews, summary: await reviewSummary(params.targetType, params.targetId) });
  }),
);

marketplaceRouter.post(
  "/reviews",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = createReviewSchema.parse(req.body);
    const target = await resolveReviewTarget(input.targetType, input.targetId);
    const organizationIds = await activeOrganizationIds(account.id);
    if (target.organizationId && organizationIds.includes(target.organizationId)) {
      throw new ApiError(400, "لا يمكنك تقييم مؤسستك أو مصنعك", "SELF_REVIEW");
    }

    let verifiedPurchase = false;
    let buyerOrgId: string | null = null;
    if (input.purchaseOrderId) {
      const order = await prisma.purchaseOrder.findUnique({
        where: { id: input.purchaseOrderId },
        select: { buyerOrgId: true },
      });
      if (!order) throw new ApiError(404, "طلب الشراء غير موجود", "NOT_FOUND");
      if (!organizationIds.includes(order.buyerOrgId)) {
        throw new ApiError(403, "طلب الشراء لا يخص مؤسستك", "FORBIDDEN");
      }
      verifiedPurchase = true;
      buyerOrgId = order.buyerOrgId;
    } else if (input.businessOrderId) {
      const order = await prisma.businessOrder.findUnique({
        where: { id: input.businessOrderId },
        select: { buyerOrgId: true, buyerAccountId: true },
      });
      if (!order) throw new ApiError(404, "الطلب غير موجود", "NOT_FOUND");
      const ownsOrder = order.buyerAccountId === account.id
        || (order.buyerOrgId !== null && organizationIds.includes(order.buyerOrgId));
      if (!ownsOrder) throw new ApiError(403, "الطلب لا يخصك", "FORBIDDEN");
      verifiedPurchase = true;
      buyerOrgId = order.buyerOrgId;
    }

    const existing = await prisma.review.findUnique({
      where: {
        reviewerAccountId_targetType_targetId: {
          reviewerAccountId: account.id,
          targetType: input.targetType,
          targetId: input.targetId,
        },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "لقد قيّمت هذا العنصر مسبقًا", "REVIEW_EXISTS");
    }

    const review = await prisma.review.create({
      data: {
        targetType: input.targetType,
        targetId: input.targetId,
        reviewerAccountId: account.id,
        reviewerOrgId: buyerOrgId ?? organizationIds[0] ?? null,
        businessOrderId: input.businessOrderId ?? null,
        purchaseOrderId: input.purchaseOrderId ?? null,
        rating: input.rating,
        title: input.title ?? null,
        comment: input.comment ?? null,
        verifiedPurchase,
      },
      include: {
        reviewer: { select: { id: true, fullName: true, companyName: true } },
        reviewerOrg: { select: { id: true, displayName: true } },
      },
    });

    if (input.targetType === "FACTORY") {
      await refreshFactoryRating(input.targetId);
    }
    await writeAudit({
      actorAccountId: account.id,
      organizationId: review.reviewerOrgId,
      action: "REVIEW_CREATED",
      resourceType: "Review",
      resourceId: review.id,
      metadata: { targetType: input.targetType, targetId: input.targetId, rating: input.rating, target: target.label },
    });

    res.status(201).json({ review, summary: await reviewSummary(input.targetType, input.targetId) });
  }),
);

marketplaceRouter.delete(
  "/reviews/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const review = await prisma.review.findUnique({
      where: { id: routeParam(req.params.id) },
      select: { id: true, reviewerAccountId: true, targetType: true, targetId: true },
    });
    if (!review) throw new ApiError(404, "التقييم غير موجود", "NOT_FOUND");
    if (review.reviewerAccountId !== account.id && !account.isPlatformAdmin) {
      throw new ApiError(403, "لا يمكنك حذف هذا التقييم", "FORBIDDEN");
    }
    await prisma.review.delete({ where: { id: review.id } });
    if (review.targetType === "FACTORY") {
      await refreshFactoryRating(review.targetId);
    }
    await writeAudit({
      actorAccountId: account.id,
      action: "REVIEW_DELETED",
      resourceType: "Review",
      resourceId: review.id,
      metadata: { targetType: review.targetType, targetId: review.targetId },
    });
    res.json({ deleted: true });
  }),
);

marketplaceRouter.get(
  "/entrepreneur/resources",
  asyncRoute(async (req, res) => {
    requireAccount(req);
    const query = entrepreneurResourceQuerySchema.parse(req.query);
    const resources = await prisma.entrepreneurResource.findMany({
      where: {
        published: true,
        ...(query.category ? { category: { equals: query.category, mode: "insensitive" } } : {}),
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    res.json({ resources });
  }),
);

marketplaceRouter.post(
  "/entrepreneur/resources",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = createEntrepreneurResourceSchema.parse(req.body);
    const resource = await prisma.entrepreneurResource.create({
      data: {
        slug: input.slug,
        category: input.category,
        titleAr: input.titleAr,
        titleEn: input.titleEn,
        summaryAr: input.summaryAr,
        summaryEn: input.summaryEn,
        bodyJson: (input.body ?? {}) as never,
        published: input.published ?? true,
        sortOrder: input.sortOrder ?? 0,
      },
    });
    await writeAudit({
      actorAccountId: actor.id,
      action: "ENTREPRENEUR_RESOURCE_CREATED",
      resourceType: "EntrepreneurResource",
      resourceId: resource.id,
    });
    res.status(201).json({ resource });
  }),
);

marketplaceRouter.delete(
  "/entrepreneur/resources/:id",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const resourceId = routeParam(req.params.id);
    const resource = await prisma.entrepreneurResource.findUnique({ where: { id: resourceId } });
    if (!resource) throw new ApiError(404, "المورد غير موجود", "NOT_FOUND");
    await prisma.entrepreneurResource.delete({ where: { id: resourceId } });
    await writeAudit({
      actorAccountId: actor.id,
      action: "ENTREPRENEUR_RESOURCE_DELETED",
      resourceType: "EntrepreneurResource",
      resourceId,
    });
    res.json({ deleted: true });
  }),
);

marketplaceRouter.get(
  "/entrepreneur/plans",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const plans = await prisma.entrepreneurPlan.findMany({
      where: { accountId: account.id },
      orderBy: { createdAt: "desc" },
    });
    res.json({ plans });
  }),
);

marketplaceRouter.post(
  "/entrepreneur/plans",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = entrepreneurPlanSchema.parse(req.body);
    const plan = await prisma.entrepreneurPlan.create({
      data: {
        accountId: account.id,
        title: input.title,
        industryCode: input.industryCode ?? null,
        targetLaunchDate: input.targetLaunchDate ? new Date(input.targetLaunchDate) : null,
        estimatedBudgetCents: input.estimatedBudgetCents ?? null,
        checklist: (input.checklist ?? {}) as never,
      },
    });
    await writeAudit({
      actorAccountId: account.id,
      action: "ENTREPRENEUR_PLAN_CREATED",
      resourceType: "EntrepreneurPlan",
      resourceId: plan.id,
    });
    res.status(201).json({ plan });
  }),
);

marketplaceRouter.patch(
  "/entrepreneur/plans/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const planId = routeParam(req.params.id);
    const input = updateEntrepreneurPlanSchema.parse(req.body);
    const existing = await prisma.entrepreneurPlan.findUnique({
      where: { id: planId },
      select: { accountId: true },
    });
    if (!existing) throw new ApiError(404, "الخطة غير موجودة", "NOT_FOUND");
    if (existing.accountId !== account.id) {
      throw new ApiError(403, "لا يمكنك تعديل خطة أخرى", "FORBIDDEN");
    }
    const plan = await prisma.entrepreneurPlan.update({
      where: { id: planId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.industryCode !== undefined ? { industryCode: input.industryCode ?? null } : {}),
        ...(input.targetLaunchDate !== undefined
          ? { targetLaunchDate: input.targetLaunchDate ? new Date(input.targetLaunchDate) : null }
          : {}),
        ...(input.estimatedBudgetCents !== undefined
          ? { estimatedBudgetCents: input.estimatedBudgetCents ?? null }
          : {}),
        ...(input.checklist !== undefined ? { checklist: input.checklist as never } : {}),
      },
    });
    res.json({ plan });
  }),
);

marketplaceRouter.delete(
  "/entrepreneur/plans/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const planId = routeParam(req.params.id);
    const existing = await prisma.entrepreneurPlan.findUnique({
      where: { id: planId },
      select: { accountId: true },
    });
    if (!existing) throw new ApiError(404, "الخطة غير موجودة", "NOT_FOUND");
    if (existing.accountId !== account.id) {
      throw new ApiError(403, "لا يمكنك حذف خطة أخرى", "FORBIDDEN");
    }
    await prisma.entrepreneurPlan.delete({ where: { id: planId } });
    res.json({ deleted: true });
  }),
);

marketplaceRouter.get(
  "/market-observatory",
  asyncRoute(async (req, res) => {
    requireAccount(req);
    const query = marketObservatoryQuerySchema.parse(req.query);
    const entries = await prisma.marketObservatoryEntry.findMany({
      where: {
        ...(query.industryCode
          ? { industryCode: { equals: query.industryCode, mode: "insensitive" } }
          : {}),
        ...(query.region ? { region: { equals: query.region, mode: "insensitive" } } : {}),
      },
      orderBy: { publishedAt: "desc" },
      take: query.limit ?? 30,
    });
    res.json({ entries });
  }),
);

marketplaceRouter.post(
  "/market-observatory",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = createMarketObservatorySchema.parse(req.body);
    const entry = await prisma.marketObservatoryEntry.create({
      data: {
        industryCode: input.industryCode,
        region: input.region,
        periodLabel: input.periodLabel,
        avgLeadTimeDays: input.avgLeadTimeDays ?? null,
        avgMoq: input.avgMoq ?? null,
        priceIndex: input.priceIndex ?? null,
        demandChangePct: input.demandChangePct ?? null,
        summaryAr: input.summaryAr,
        summaryEn: input.summaryEn,
        sourceNote: input.sourceNote ?? null,
      },
    });
    await writeAudit({
      actorAccountId: actor.id,
      action: "MARKET_OBSERVATORY_CREATED",
      resourceType: "MarketObservatoryEntry",
      resourceId: entry.id,
    });
    res.status(201).json({ entry });
  }),
);

marketplaceRouter.delete(
  "/market-observatory/:id",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const entryId = routeParam(req.params.id);
    const entry = await prisma.marketObservatoryEntry.findUnique({ where: { id: entryId } });
    if (!entry) throw new ApiError(404, "البيان غير موجود", "NOT_FOUND");
    await prisma.marketObservatoryEntry.delete({ where: { id: entryId } });
    await writeAudit({
      actorAccountId: actor.id,
      action: "MARKET_OBSERVATORY_DELETED",
      resourceType: "MarketObservatoryEntry",
      resourceId: entryId,
    });
    res.json({ deleted: true });
  }),
);
