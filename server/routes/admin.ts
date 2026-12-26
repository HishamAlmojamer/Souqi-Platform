
import { Router } from "express";
import { assertStrongPassword, hashPassword } from "../security/password";
import { authenticate, requirePlatformAdmin } from "../auth";
import { prisma } from "../db";
import { writeAudit } from "../domain/events";
import { assertLastActiveOwner } from "../domain/memberships";
import {
  effectivePermissions,
  highestRole,
  PERMISSION_CATALOG,
  REGISTRATION_ACCOUNT_KIND_ROLES,
  ROLE_LABELS,
  type PlatformRole,
} from "../domain/permissions";
import { ApiError, asyncRoute, getPagination, routeParam } from "../http";
import {
  adminCreateAccountSchema,
  addMemberByEmailSchema,
  createOrganizationSchema,
  membershipRoleSchema,
  membershipStatusSchema,
  organizationStatusSchema,
  platformAdminSchema,
  verifySupplierSchema,
} from "../validation";

export const adminRouter = Router();

adminRouter.get(
  "/permissions",
  authenticate,
  asyncRoute(async (_req, res) => {
    res.json({
      permissions: PERMISSION_CATALOG,
      roles: Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
    });
  }),
);

adminRouter.use("/admin", authenticate);

adminRouter.get(
  "/admin/overview",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const [
      accounts,
      organizations,
      rfqGroups,
      quotes,
      purchaseOrders,
      pendingSuppliers,
      pendingEvents,
      pendingFactories,
      pendingCertificates,
    ] = await Promise.all([
      prisma.platformAccount.count(),
      prisma.organization.count(),
      prisma.rfq.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.quote.count(),
      prisma.purchaseOrder.count(),
      prisma.supplierProfile.count({
        where: { verificationStatus: { in: ["SUBMITTED", "IN_REVIEW"] } },
      }),
      prisma.outboxEvent.count({ where: { publishedAt: null } }),
      prisma.factoryVerification.count({
        where: { status: { in: ["SUBMITTED", "IN_REVIEW"] } },
      }),
      prisma.certificate.count({ where: { status: "PENDING" } }),
    ]);
    res.json({
      overview: {
        accounts,
        organizations,
        quotes,
        purchaseOrders,
        pendingSupplierVerifications: pendingSuppliers,
        pendingFactoryVerifications: pendingFactories,
        pendingCertificates,
        pendingEvents,
        rfqsByStatus: Object.fromEntries(
          rfqGroups.map((group) => [group.status, group._count._all]),
        ),
      },
    });
  }),
);

adminRouter.get(
  "/admin/analytics",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const daysRaw = String(req.query.days ?? "30");
    const days = Math.min(90, Math.max(1, Number(daysRaw) || 30));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

    const [
      accounts,
      organizations,
      rfqs,
      quotes,
      purchaseOrders,
      businessOrders,
      payments,
      manufacturingProjects,
      qualityInspections,
      financialRequests,
      pendingWholesale,
      aiLogs,
      accountTrend,
      rfqTrend,
      orderTrend,
      aiTrend,
      rfqStatusGroups,
      quoteStatusGroups,
      purchaseOrderStatusGroups,
      businessOrderStatusGroups,
      paymentStatusGroups,
      manufacturingStatusGroups,
      inspectionStatusGroups,
      financialRequestStatusGroups,
      wholesaleStatusGroups,
      aiProviderGroups,
    ] = await Promise.all([
      prisma.platformAccount.count(),
      prisma.organization.count(),
      prisma.rfq.count(),
      prisma.quote.count(),
      prisma.purchaseOrder.count(),
      prisma.businessOrder.count(),
      prisma.paymentTransaction.count(),
      prisma.manufacturingProject.count(),
      prisma.qualityInspection.count(),
      prisma.financialServiceRequest.count(),
      prisma.wholesaleAccount.count({ where: { status: "PENDING" } }),
      prisma.aiUsageLog.count(),
      prisma.platformAccount.findMany({
        where: { createdAt: { gte: since } },
        select: { id: true, createdAt: true },
      }),
      prisma.rfq.findMany({
        where: { createdAt: { gte: since } },
        select: { id: true, createdAt: true },
      }),
      prisma.businessOrder.findMany({
        where: { createdAt: { gte: since } },
        select: { id: true, createdAt: true },
      }),
      prisma.aiUsageLog.findMany({
        where: { createdAt: { gte: since } },
        select: { id: true, provider: true, success: true, totalTokens: true, createdAt: true },
      }),
      prisma.rfq.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.quote.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.purchaseOrder.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.businessOrder.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.paymentTransaction.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.manufacturingProject.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.qualityInspection.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.financialServiceRequest.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.wholesaleAccount.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.aiUsageLog.groupBy({ by: ["provider"], _count: { _all: true } }),
    ]);

    let capturedCents = 0n;
    for (const payment of await prisma.paymentTransaction.findMany({
      where: { status: "CAPTURED" },
      select: { amountCents: true },
    })) {
      capturedCents += BigInt(payment.amountCents);
    }

    const groupByDay = (records: { createdAt: Date }[]) => {
      const map = new Map<string, number>();
      for (let i = days - 1; i >= 0; i -= 1) {
        map.set(new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), 0);
      }
      for (const record of records) {
        const day = record.createdAt.toISOString().slice(0, 10);
        map.set(day, (map.get(day) ?? 0) + 1);
      }
      return Array.from(map.entries()).map(([date, count]) => ({ date, count }));
    };

    const statusMap = (groups: { status: string; _count: { _all: number } }[]) =>
      Object.fromEntries(groups.map((group) => [group.status, group._count._all]));

    res.json({
      days,
      since,
      overview: {
        accounts,
        organizations,
        rfqs,
        quotes,
        purchaseOrders,
        businessOrders,
        payments,
        capturedCents: capturedCents.toString(),
        manufacturingProjects,
        qualityInspections,
        financialRequests,
        pendingWholesale,
        aiLogs,
      },
      trends: {
        accounts: groupByDay(accountTrend),
        rfqs: groupByDay(rfqTrend),
        orders: groupByDay(orderTrend),
        aiLogs: groupByDay(aiTrend),
      },
      breakdowns: {
        rfqsByStatus: statusMap(rfqStatusGroups),
        quotesByStatus: statusMap(quoteStatusGroups),
        purchaseOrdersByStatus: statusMap(purchaseOrderStatusGroups),
        businessOrdersByStatus: statusMap(businessOrderStatusGroups),
        paymentsByStatus: statusMap(paymentStatusGroups),
        manufacturingProjectsByStatus: statusMap(manufacturingStatusGroups),
        qualityInspectionsByStatus: statusMap(inspectionStatusGroups),
        financialRequestsByStatus: statusMap(financialRequestStatusGroups),
        wholesaleAccountsByStatus: statusMap(wholesaleStatusGroups),
        aiLogsByProvider: Object.fromEntries(aiProviderGroups.map((group) => [group.provider, group._count._all])),
      },
    });
  }),
);

adminRouter.get(
  "/admin/ai-usage",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const { skip, take } = getPagination(req);
    const [usages, total] = await Promise.all([
      prisma.aiUsageLog.findMany({
        select: {
          id: true,
          accountId: true,
          organizationId: true,
          conversationId: true,
          provider: true,
          model: true,
          action: true,
          promptTokens: true,
          outputTokens: true,
          totalTokens: true,
          latencyMs: true,
          success: true,
          errorCode: true,
          createdAt: true,
          account: { select: { fullName: true, email: true, accountType: true } },
          organization: { select: { displayName: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.aiUsageLog.count(),
    ]);
    res.json({ usages, total, skip, take });
  }),
);

adminRouter.get(
  "/admin/analytics/export",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const dataset = String(req.query.dataset ?? "summary");
    const days = Math.min(90, Math.max(1, Number(req.query.days ?? "30") || 30));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const filename = `safeer-analytics-${dataset}-${days}d.csv`;
    let rows: Record<string, unknown>[] = [];

    if (dataset === "summary") {
      const [
        accounts,
        organizations,
        rfqs,
        quotes,
        purchaseOrders,
        businessOrders,
        payments,
        capturedPayments,
        manufacturingProjects,
        qualityInspections,
        financialRequests,
        pendingWholesale,
        aiLogs,
      ] = await Promise.all([
        prisma.platformAccount.count(),
        prisma.organization.count(),
        prisma.rfq.count(),
        prisma.quote.count(),
        prisma.purchaseOrder.count(),
        prisma.businessOrder.count(),
        prisma.paymentTransaction.count(),
        prisma.paymentTransaction.count({ where: { status: "CAPTURED" } }),
        prisma.manufacturingProject.count(),
        prisma.qualityInspection.count(),
        prisma.financialServiceRequest.count(),
        prisma.wholesaleAccount.count({ where: { status: "PENDING" } }),
        prisma.aiUsageLog.count(),
      ]);
      let capturedCents = 0n;
      for (const payment of await prisma.paymentTransaction.findMany({
        where: { status: "CAPTURED" },
        select: { amountCents: true },
      })) {
        capturedCents += BigInt(payment.amountCents);
      }
      rows = [
        { metric: "platform_accounts", value: accounts },
        { metric: "organizations", value: organizations },
        { metric: "rfqs", value: rfqs },
        { metric: "quotes", value: quotes },
        { metric: "purchase_orders", value: purchaseOrders },
        { metric: "business_orders", value: businessOrders },
        { metric: "payments", value: payments },
        { metric: "captured_payments", value: capturedPayments },
        { metric: "captured_cents", value: capturedCents.toString() },
        { metric: "manufacturing_projects", value: manufacturingProjects },
        { metric: "quality_inspections", value: qualityInspections },
        { metric: "financial_requests", value: financialRequests },
        { metric: "pending_wholesale_accounts", value: pendingWholesale },
        { metric: "ai_usage_logs", value: aiLogs },
        { metric: "period_days", value: days },
      ];
    } else if (dataset === "rfqs") {
      const items = await prisma.rfq.findMany({
        where: { createdAt: { gte: since } },
        select: { id: true, title: true, status: true, buyerOrgId: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });
      rows = items.map((item) => ({
        id: item.id,
        title: item.title,
        status: item.status,
        buyerOrgId: item.buyerOrgId,
        createdAt: item.createdAt.toISOString(),
      }));
    } else if (dataset === "orders") {
      const items = await prisma.businessOrder.findMany({
        where: { createdAt: { gte: since } },
        select: { id: true, orderNumber: true, status: true, buyerOrgId: true, totalCents: true, currency: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });
      rows = items.map((item) => ({
        id: item.id,
        orderNumber: item.orderNumber,
        status: item.status,
        buyerOrgId: item.buyerOrgId,
        totalCents: item.totalCents.toString(),
        currency: item.currency,
        createdAt: item.createdAt.toISOString(),
      }));
    } else if (dataset === "ai-usage") {
      const items = await prisma.aiUsageLog.findMany({
        where: { createdAt: { gte: since } },
        select: {
          id: true,
          accountId: true,
          organizationId: true,
          provider: true,
          model: true,
          action: true,
          totalTokens: true,
          success: true,
          createdAt: true,
          account: { select: { fullName: true, email: true } },
          organization: { select: { displayName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });
      rows = items.map((item) => ({
        id: item.id,
        accountId: item.accountId,
        accountName: item.account?.fullName ?? "",
        accountEmail: item.account?.email ?? "",
        organizationId: item.organizationId ?? "",
        organizationName: item.organization?.displayName ?? "",
        provider: item.provider,
        model: item.model,
        action: item.action,
        totalTokens: item.totalTokens,
        success: item.success,
        createdAt: item.createdAt.toISOString(),
      }));
    }

    const csv = [
      rows.length ? Object.keys(rows[0]).join(",") : "metric,value",
      ...rows.map((row) =>
        Object.values(row)
          .map((value) => {
            const text = String(value ?? "");
            return /[,"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
          })
          .join(","),
      ),
    ].join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(csv);
  }),
);

adminRouter.get(
  "/admin/accounts",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const { skip, take } = getPagination(req);
    const accounts = await prisma.platformAccount.findMany({
      select: {
        id: true,
        fullName: true,
        companyName: true,
        email: true,
        accountType: true,
        primaryRole: true,
        registrationKind: true,
        isPlatformAdmin: true,
        createdAt: true,
        memberships: {
          select: {
            id: true,
            role: true,
            status: true,
            organization: {
              select: { id: true, displayName: true, type: true, status: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    res.json({
      accounts: accounts.map((account) => {
        const roles: PlatformRole[] = account.isPlatformAdmin
          ? ["PLATFORM_ADMIN"]
          : account.memberships.map((membership) => membership.role);
        const role = account.isPlatformAdmin
          ? "PLATFORM_ADMIN"
          : account.registrationKind
            ? REGISTRATION_ACCOUNT_KIND_ROLES[account.registrationKind].businessRole
            : highestRole(roles);
        const permissions = account.isPlatformAdmin
          ? effectivePermissions({ role: "PLATFORM_ADMIN", isPlatformAdmin: true })
          : account.registrationKind
            ? effectivePermissions({
                role: "OWNER",
                isPlatformAdmin: false,
                registrationKind: account.registrationKind,
              })
            : role
              ? effectivePermissions({
                  role,
                  isPlatformAdmin: false,
                  businessRole: account.primaryRole,
                  accountType: account.accountType,
                })
              : [];
        return {
          ...account,
          role,
          roleLabel: role ? ROLE_LABELS[role] : null,
          permissions,
        };
      }),
    });
  }),
);

adminRouter.post(
  "/admin/accounts",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = adminCreateAccountSchema.parse(req.body);
    const existing = await prisma.platformAccount.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "البريد الإلكتروني مستخدم بالفعل", "EMAIL_ALREADY_EXISTS");
    }
    await assertStrongPassword(input.password);
    const passwordHash = await hashPassword(input.password);
    const account = await prisma.$transaction(async (tx) => {
      const created = await tx.platformAccount.create({
        data: {
          fullName: input.fullName,
          companyName: input.companyName,
          email: input.email,
          phone: input.phone,
          city: input.city,
          location: input.location,
          passwordHash,
          accountType: input.accountType,
          primaryRole: input.businessRole,
          registrationKind: input.registrationKind ?? null,
          isPlatformAdmin: input.isPlatformAdmin,
        },
      });
      const organization = await tx.organization.create({
        data: {
          type: input.accountType,
          businessRole: input.businessRole,
          legalName: input.companyName,
          displayName: input.companyName,
          countryCode: "SA",
        },
      });
      await tx.membership.create({
        data: {
          organizationId: organization.id,
          accountId: created.id,
          role: "OWNER",
          businessRole: input.businessRole,
        },
      });
      return created;
    });
    await writeAudit({
      actorAccountId: actor.id,
      action: "ACCOUNT_CREATED_BY_ADMIN",
      resourceType: "PlatformAccount",
      resourceId: account.id,
      metadata: {
        email: account.email,
        accountType: account.accountType,
        primaryRole: input.businessRole,
        registrationKind: account.registrationKind,
        isPlatformAdmin: account.isPlatformAdmin,
      },
    });
    res.status(201).json({
      account: {
        id: account.id,
        fullName: account.fullName,
        companyName: account.companyName,
        email: account.email,
        accountType: account.accountType,
        primaryRole: account.primaryRole,
        registrationKind: account.registrationKind,
        isPlatformAdmin: account.isPlatformAdmin,
        createdAt: account.createdAt,
      },
    });
  }),
);

adminRouter.patch(
  "/admin/accounts/:id/admin",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = platformAdminSchema.parse(req.body);
    const accountId = routeParam(req.params.id);
    const account = await prisma.platformAccount.findUnique({
      where: { id: accountId },
      select: { id: true, isPlatformAdmin: true },
    });
    if (!account) {
      throw new ApiError(404, "الحساب غير موجود", "NOT_FOUND");
    }
    if (account.isPlatformAdmin && !input.isPlatformAdmin) {
      const adminCount = await prisma.platformAccount.count({
        where: { isPlatformAdmin: true },
      });
      if (adminCount <= 1) {
        throw new ApiError(409, "يجب أن يبقى مدير منصة واحد على الأقل", "LAST_ADMIN");
      }
    }
    const updated = await prisma.platformAccount.update({
      where: { id: accountId },
      data: { isPlatformAdmin: input.isPlatformAdmin },
      select: {
        id: true,
        fullName: true,
        email: true,
        isPlatformAdmin: true,
      },
    });
    await writeAudit({
      actorAccountId: actor.id,
      action: "PLATFORM_ADMIN_CHANGED",
      resourceType: "PlatformAccount",
      resourceId: accountId,
      metadata: input,
    });
    res.json({ account: updated });
  }),
);

adminRouter.patch(
  "/admin/memberships/:id/role",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = membershipRoleSchema.parse(req.body);
    const membershipId = routeParam(req.params.id);
    const membership = await prisma.$transaction(async (tx) => {
      const current = await tx.membership.findUnique({
        where: { id: membershipId },
        select: { id: true, role: true, status: true, organizationId: true },
      });
      if (!current) {
        throw new ApiError(404, "العضوية غير موجودة", "NOT_FOUND");
      }
      await assertLastActiveOwner(tx, current, { role: input.role });
      return tx.membership.update({
        where: { id: membershipId },
        data: { role: input.role },
      });
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId: membership.organizationId,
      action: "MEMBERSHIP_ROLE_CHANGED",
      resourceType: "Membership",
      resourceId: membership.id,
      metadata: input,
    });
    res.json({ membership });
  }),
);

adminRouter.patch(
  "/admin/memberships/:id/status",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = membershipStatusSchema.parse(req.body);
    const membershipId = routeParam(req.params.id);
    const membership = await prisma.$transaction(async (tx) => {
      const current = await tx.membership.findUnique({
        where: { id: membershipId },
        select: { id: true, role: true, status: true, organizationId: true },
      });
      if (!current) {
        throw new ApiError(404, "العضوية غير موجودة", "NOT_FOUND");
      }
      await assertLastActiveOwner(tx, current, { status: input.status });
      return tx.membership.update({
        where: { id: membershipId },
        data: { status: input.status },
      });
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId: membership.organizationId,
      action: "MEMBERSHIP_STATUS_CHANGED",
      resourceType: "Membership",
      resourceId: membership.id,
      metadata: input,
    });
    res.json({ membership });
  }),
);

adminRouter.delete(
  "/admin/memberships/:id",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const membershipId = routeParam(req.params.id);
    const membership = await prisma.$transaction(async (tx) => {
      const current = await tx.membership.findUnique({
        where: { id: membershipId },
        select: { id: true, role: true, status: true, organizationId: true, accountId: true },
      });
      if (!current) {
        throw new ApiError(404, "العضوية غير موجودة", "NOT_FOUND");
      }
      await assertLastActiveOwner(tx, current, { removed: true });
      await tx.membership.delete({ where: { id: membershipId } });
      return current;
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId: membership.organizationId,
      action: "MEMBERSHIP_REMOVED_BY_ADMIN",
      resourceType: "Membership",
      resourceId: membership.id,
      metadata: { accountId: membership.accountId, role: membership.role },
    });
    res.json({ membership: { id: membership.id } });
  }),
);

adminRouter.get(
  "/admin/organizations",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const { skip, take } = getPagination(req);
    const organizations = await prisma.organization.findMany({
      include: {
        supplierProfile: { select: { verificationStatus: true } },
        _count: { select: { memberships: true, buyerRfqs: true, quotes: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    res.json({ organizations });
  }),
);

adminRouter.post(
  "/admin/organizations",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = createOrganizationSchema.parse(req.body);
    const organization = await prisma.organization.create({
      data: { ...input, displayName: input.displayName ?? input.legalName },
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId: organization.id,
      action: "ORGANIZATION_CREATED_BY_ADMIN",
      resourceType: "Organization",
      resourceId: organization.id,
      metadata: input,
    });
    res.status(201).json({ organization });
  }),
);

adminRouter.patch(
  "/admin/organizations/:id/status",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = organizationStatusSchema.parse(req.body);
    const organizationId = routeParam(req.params.id);
    const organization = await prisma.organization.update({
      where: { id: organizationId },
      data: { status: input.status },
      select: { id: true, displayName: true, status: true },
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId,
      action: "ORGANIZATION_STATUS_CHANGED",
      resourceType: "Organization",
      resourceId: organizationId,
      metadata: input,
    });
    res.json({ organization });
  }),
);

adminRouter.get(
  "/admin/organizations/:id/members",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const organizationId = routeParam(req.params.id);
    const members = await prisma.membership.findMany({
      where: { organizationId },
      select: {
        id: true,
        role: true,
        status: true,
        createdAt: true,
        account: {
          select: { id: true, fullName: true, email: true, accountType: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ members });
  }),
);

adminRouter.post(
  "/admin/organizations/:id/members",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = addMemberByEmailSchema.parse(req.body);
    const organizationId = routeParam(req.params.id);
    const account = await prisma.platformAccount.findUnique({
      where: { email: input.email.trim().toLowerCase() },
      select: { id: true, fullName: true },
    });
    if (!account) {
      throw new ApiError(404, "الحساب غير موجود", "ACCOUNT_NOT_FOUND");
    }
    const membership = await prisma.membership.create({
      data: { organizationId, accountId: account.id, role: input.role },
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId,
      action: "MEMBERSHIP_ADDED_BY_ADMIN",
      resourceType: "Membership",
      resourceId: membership.id,
      metadata: { accountId: account.id, role: input.role },
    });
    res.status(201).json({ membership, account });
  }),
);

adminRouter.patch(
  "/admin/organizations/:id/verification",
  asyncRoute(async (req, res) => {
    const actor = requirePlatformAdmin(req);
    const input = verifySupplierSchema.parse(req.body);
    const organizationId = routeParam(req.params.id);
    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { type: true },
    });
    if (!organization || organization.type !== "SUPPLIER") {
      throw new ApiError(404, "المورد غير موجود", "NOT_FOUND");
    }
    const profile = await prisma.supplierProfile.upsert({
      where: { organizationId },
      create: { organizationId, verificationStatus: input.status },
      update: { verificationStatus: input.status },
    });
    await writeAudit({
      actorAccountId: actor.id,
      organizationId,
      action: "SUPPLIER_VERIFICATION_CHANGED",
      resourceType: "SupplierProfile",
      resourceId: profile.organizationId,
      metadata: input,
    });
    res.json({ profile });
  }),
);

adminRouter.get(
  "/admin/industries",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const industries = await prisma.industry.findMany({
      include: {
        _count: { select: { schemaVersions: true, rfqs: true } },
        schemaVersions: {
          where: { status: "PUBLISHED" },
          orderBy: { version: "desc" },
          take: 1,
          select: { id: true, version: true, publishedAt: true },
        },
      },
      orderBy: { nameAr: "asc" },
    });
    res.json({ industries });
  }),
);

adminRouter.get(
  "/admin/audit",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const { skip, take } = getPagination(req);
    const action = String(req.query.action ?? "").trim();
    const resourceType = String(req.query.resourceType ?? "").trim();
    const actorId = String(req.query.actorId ?? "").trim();
    const events = await prisma.auditEvent.findMany({
      where: {
        ...(action ? { action: { contains: action } } : {}),
        ...(resourceType ? { resourceType: { contains: resourceType } } : {}),
        ...(actorId ? { actorAccountId: actorId } : {}),
      },
      include: {
        actor: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    res.json({ events });
  }),
);

adminRouter.get(
  "/admin/outbox",
  asyncRoute(async (req, res) => {
    requirePlatformAdmin(req);
    const { skip, take } = getPagination(req);
    const published = String(req.query.published ?? "").trim();
    const eventType = String(req.query.eventType ?? "").trim();
    const events = await prisma.outboxEvent.findMany({
      where: {
        ...(published === "true" ? { publishedAt: { not: null } } : {}),
        ...(published === "false" ? { publishedAt: null } : {}),
        ...(eventType ? { eventType: { contains: eventType } } : {}),
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    res.json({ events });
  }),
);
