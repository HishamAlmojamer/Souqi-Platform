import { Router } from "express";

import { authenticate, requireAccount, requireOrgAccess, requirePlatformAdmin } from "../auth";
import { prisma } from "../db";
import { writeAudit } from "../domain/events";
import { assertPermission, ROLE_SETS } from "../domain/permissions";
import { ApiError, asyncRoute, getPagination, routeParam } from "../http";
import {
  createFinancialServiceSchema,
  financialServiceDecisionSchema,
  financialServiceQuerySchema,
  financialServiceRequestQuerySchema,
  financialServiceRequestSchema,
  logisticsProviderQuerySchema,
  logisticsProviderSchema,
  loyaltyRedeemSchema,
} from "../validation";

export const financeRouter = Router();

financeRouter.use(authenticate);

async function activeOrganizationIds(accountId: string): Promise<string[]> {
  const memberships = await prisma.membership.findMany({
    where: { accountId, status: "ACTIVE" },
    select: { organizationId: true },
  });
  return memberships.map((membership) => membership.organizationId);
}

financeRouter.get(
  "/logistics/providers",
  asyncRoute(async (req, res) => {
    const query = logisticsProviderQuerySchema.parse(req.query);
    const providers = await prisma.logisticsProvider.findMany({
      where: {
        status: "ACTIVE",
        ...(query.mode ? { modes: { has: query.mode } } : {}),
        ...(query.region ? { regions: { has: query.region } } : {}),
      },
      include: { organization: { select: { id: true, displayName: true } } },
      orderBy: { name: "asc" },
      take: 100,
    });
    res.json({ providers });
  }),
);

financeRouter.post(
  "/admin/logistics/providers",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = logisticsProviderSchema.parse(req.body);
    const provider = await prisma.logisticsProvider.create({
      data: {
        organizationId: input.organizationId ?? null,
        name: input.name,
        nameEn: input.nameEn ?? null,
        modes: input.modes ?? [],
        regions: input.regions ?? [],
        customsClearance: input.customsClearance ?? false,
        trackingWebhookSupported: input.trackingWebhookSupported ?? false,
        contactEmail: input.contactEmail ?? null,
      },
      include: { organization: { select: { id: true, displayName: true } } },
    });
    await writeAudit({
      actorAccountId: actor.id,
      action: "LOGISTICS_PROVIDER_CREATED",
      resourceType: "LogisticsProvider",
      resourceId: provider.id,
      metadata: { name: provider.name },
    });
    res.status(201).json({ provider });
  }),
);

financeRouter.patch(
  "/admin/logistics/providers/:id",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = logisticsProviderSchema.partial().parse(req.body);
    const provider = await prisma.logisticsProvider.update({
      where: { id: routeParam(req.params.id) },
      data: {
        ...(input.organizationId !== undefined ? { organizationId: input.organizationId } : {}),
        ...(input.name ? { name: input.name } : {}),
        ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
        ...(input.modes ? { modes: input.modes } : {}),
        ...(input.regions ? { regions: input.regions } : {}),
        ...(input.customsClearance !== undefined ? { customsClearance: input.customsClearance } : {}),
        ...(input.trackingWebhookSupported !== undefined ? { trackingWebhookSupported: input.trackingWebhookSupported } : {}),
        ...(input.contactEmail !== undefined ? { contactEmail: input.contactEmail } : {}),
      },
    });
    await writeAudit({
      actorAccountId: actor.id,
      action: "LOGISTICS_PROVIDER_UPDATED",
      resourceType: "LogisticsProvider",
      resourceId: provider.id,
    });
    res.json({ provider });
  }),
);

financeRouter.get(
  "/financial-services",
  asyncRoute(async (req, res) => {
    const query = financialServiceQuerySchema.parse(req.query);
    const services = await prisma.financialService.findMany({
      where: {
        ...(query.active === "false" ? {} : { active: true }),
        ...(query.serviceType ? { serviceType: query.serviceType } : {}),
      },
      orderBy: { providerName: "asc" },
      take: 100,
    });
    res.json({ services });
  }),
);

financeRouter.post(
  "/admin/financial-services",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = createFinancialServiceSchema.parse(req.body);
    if (input.minAmountCents && input.maxAmountCents && input.maxAmountCents < input.minAmountCents) {
      throw new ApiError(400, "ط§ظ„ط­ط¯ ط§ظ„ط£ط¹ظ„ظ‰ ظٹط¬ط¨ ط£ظ† ظٹظƒظˆظ† ط£ظƒط¨ط± ظ…ظ† ط§ظ„ط­ط¯ ط§ظ„ط£ط¯ظ†ظ‰.", "INVALID_AMOUNT_RANGE");
    }
    const service = await prisma.financialService.create({
      data: {
        providerName: input.providerName,
        providerNameEn: input.providerNameEn ?? null,
        serviceType: input.serviceType,
        titleAr: input.titleAr,
        titleEn: input.titleEn,
        descriptionAr: input.descriptionAr,
        descriptionEn: input.descriptionEn,
        minAmountCents: input.minAmountCents === null || input.minAmountCents === undefined ? null : BigInt(input.minAmountCents),
        maxAmountCents: input.maxAmountCents === null || input.maxAmountCents === undefined ? null : BigInt(input.maxAmountCents),
        currency: input.currency,
        termsSummary: input.termsSummary ?? null,
        active: input.active ?? true,
        isSandbox: input.isSandbox ?? true,
      },
    });
    await writeAudit({
      actorAccountId: actor.id,
      action: "FINANCIAL_SERVICE_CREATED",
      resourceType: "FinancialService",
      resourceId: service.id,
      metadata: { serviceType: service.serviceType },
    });
    res.status(201).json({ service });
  }),
);

financeRouter.post(
  "/financial-services/requests",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = financialServiceRequestSchema.parse(req.body);
    const context = await requireOrgAccess(req, input.organizationId, ROLE_SETS.manageOrder);
    assertPermission(context, "financialService.request");
    const service = await prisma.financialService.findUnique({ where: { id: input.serviceId } });
    if (!service || !service.active) throw new ApiError(400, "ط§ظ„ط®ط¯ظ…ط© ط§ظ„ظ…ط§ظ„ظٹط© ط؛ظٹط± ظ…طھط§ط­ط©.", "INVALID_SERVICE");
    const amount = BigInt(input.requestedAmountCents);
    if (service.minAmountCents !== null && amount < service.minAmountCents) {
      throw new ApiError(400, "ط§ظ„ظ…ط¨ظ„ط؛ ط£ظ‚ظ„ ظ…ظ† ط§ظ„ط­ط¯ ط§ظ„ط£ط¯ظ†ظ‰ ظ„ظ„ط®ط¯ظ…ط©.", "AMOUNT_TOO_LOW");
    }
    if (service.maxAmountCents !== null && amount > service.maxAmountCents) {
      throw new ApiError(400, "ط§ظ„ظ…ط¨ظ„ط؛ ط£ط¹ظ„ظ‰ ظ…ظ† ط§ظ„ط­ط¯ ط§ظ„ط£ط¹ظ„ظ‰ ظ„ظ„ط®ط¯ظ…ط©.", "AMOUNT_TOO_HIGH");
    }
    const request = await prisma.financialServiceRequest.create({
      data: {
        serviceId: service.id,
        organizationId: input.organizationId,
        requesterAccountId: account.id,
        requestedAmountCents: amount,
        currency: service.currency,
        purpose: input.purpose,
      },
      include: { service: true, organization: { select: { id: true, displayName: true } } },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: input.organizationId,
      action: "FINANCIAL_SERVICE_REQUESTED",
      resourceType: "FinancialServiceRequest",
      resourceId: request.id,
      metadata: { serviceId: service.id, amountCents: input.requestedAmountCents },
    });
    res.status(201).json({ request });
  }),
);

financeRouter.get(
  "/financial-services/requests",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const query = financialServiceRequestQuerySchema.parse(req.query);
    const organizationIds = await activeOrganizationIds(account.id);
    const requests = await prisma.financialServiceRequest.findMany({
      where: {
        ...(account.isPlatformAdmin ? {} : { organizationId: { in: organizationIds } }),
        ...(query.status ? { status: query.status } : {}),
        ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      },
      include: {
        service: true,
        organization: { select: { id: true, displayName: true } },
        requester: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ requests });
  }),
);

financeRouter.get(
  "/admin/financial-services/requests",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const query = financialServiceRequestQuerySchema.parse(req.query);
    const { skip, take } = getPagination(req);
    const requests = await prisma.financialServiceRequest.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      },
      include: {
        service: true,
        organization: { select: { id: true, displayName: true } },
        requester: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    res.json({ requests });
  }),
);

financeRouter.patch(
  "/admin/financial-services/requests/:id",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = financialServiceDecisionSchema.parse(req.body);
    const request = await prisma.financialServiceRequest.update({
      where: { id: routeParam(req.params.id) },
      data: { status: input.status, reviewerNotes: input.reviewerNotes ?? null },
      include: { service: true, organization: { select: { id: true, displayName: true } } },
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId: request.organizationId,
      action: "FINANCIAL_SERVICE_REQUEST_DECIDED",
      resourceType: "FinancialServiceRequest",
      resourceId: request.id,
      metadata: { status: request.status },
    });
    res.json({ request });
  }),
);

financeRouter.get(
  "/loyalty",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const loyalty = await prisma.loyaltyAccount.upsert({
      where: { accountId: account.id },
      create: { accountId: account.id },
      update: {},
      include: {
        transactions: { orderBy: { createdAt: "desc" }, take: 50 },
        organization: { select: { id: true, displayName: true } },
      },
    });
    res.json({ loyalty });
  }),
);

financeRouter.post(
  "/loyalty/redeem",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = loyaltyRedeemSchema.parse(req.body);
    const loyalty = await prisma.loyaltyAccount.upsert({
      where: { accountId: account.id },
      create: { accountId: account.id },
      update: {},
    });
    if (loyalty.pointsBalance < input.points) {
      throw new ApiError(400, "ط±طµظٹط¯ ط§ظ„ظ†ظ‚ط§ط· ط؛ظٹط± ظƒط§ظپظچ.", "INSUFFICIENT_POINTS");
    }
    const updated = await prisma.$transaction(async (tx) => {
      await tx.rewardTransaction.create({
        data: {
          loyaltyAccountId: loyalty.id,
          type: "REDEEMED",
          points: -input.points,
          reason: input.reason,
          idempotencyKey: `redeem:${loyalty.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        },
      });
      return tx.loyaltyAccount.update({
        where: { id: loyalty.id },
        data: { pointsBalance: loyalty.pointsBalance - input.points },
        include: { transactions: { orderBy: { createdAt: "desc" }, take: 50 } },
      });
    });
    await writeAudit({
      actorAccountId: account.id,
      action: "LOYALTY_POINTS_REDEEMED",
      resourceType: "LoyaltyAccount",
      resourceId: loyalty.id,
      metadata: { points: input.points, reason: input.reason },
    });
    res.json({ loyalty: updated });
  }),
);
