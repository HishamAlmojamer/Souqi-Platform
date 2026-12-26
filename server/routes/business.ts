import { Router } from "express";
import type { Prisma } from "@prisma/client";

import { authenticate, requireAccount, requireOrgAccess } from "../auth";
import { prisma } from "../db";
import { writeAudit, writeNotification, writeOutbox } from "../domain/events";
import { assertPermission, ROLE_SETS } from "../domain/permissions";
import { assertTransition, BUSINESS_ORDER_TRANSITIONS } from "../domain/transitions";
import { ApiError, asyncRoute, routeParam } from "../http";
import {
  businessOrderQuerySchema,
  businessOrderStatusSchema,
  createBusinessOrderSchema,
  createPaymentIntentSchema,
  paymentDecisionSchema,
  paymentQuerySchema,
} from "../validation";

export const businessRouter = Router();

businessRouter.use(authenticate);

async function activeOrganizationIds(accountId: string): Promise<string[]> {
  const memberships = await prisma.membership.findMany({
    where: { accountId, status: "ACTIVE" },
    select: { organizationId: true },
  });
  return memberships.map((membership) => membership.organizationId);
}

function orderInclude() {
  return {
    buyerOrg: { select: { id: true, displayName: true, countryCode: true } },
    sellerOrg: { select: { id: true, displayName: true, countryCode: true } },
    factory: { select: { id: true, name: true, slug: true } },
    purchaseOrder: { select: { id: true, status: true } },
    items: { orderBy: { createdAt: "asc" as const } },
    paymentTransactions: { orderBy: { createdAt: "desc" as const } },
    shipments: { include: { events: { orderBy: { occurredAt: "asc" as const } } } },
  };
}

async function findOrderForAccount(accountId: string, isPlatformAdmin: boolean, orderId: string) {
  const order = await prisma.businessOrder.findUnique({
    where: { id: orderId },
    include: orderInclude(),
  });
  if (!order) throw new ApiError(404, "أمر العمل غير موجود.", "NOT_FOUND");
  if (isPlatformAdmin) return order;
  const organizationIds = await activeOrganizationIds(accountId);
  const allowed = order.buyerAccountId === accountId
    || (order.buyerOrgId ? organizationIds.includes(order.buyerOrgId) : false)
    || organizationIds.includes(order.sellerOrgId);
  if (!allowed) throw new ApiError(403, "لا تملك صلاحية الوصول إلى أمر العمل.", "FORBIDDEN");
  return order;
}

function orderNumber(): string {
  return `SOQ-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function jsonInput(value: Record<string, unknown> | null | undefined): Prisma.InputJsonValue | undefined {
  return value === null || value === undefined ? undefined : (value as Prisma.InputJsonValue);
}

businessRouter.get(
  "/business-orders",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const query = businessOrderQuerySchema.parse(req.query);
    const organizationIds = await activeOrganizationIds(account.id);
    const ownership = account.isPlatformAdmin && query.scope !== "buyer" && query.scope !== "seller"
      ? {}
      : query.scope === "seller"
        ? { sellerOrgId: { in: organizationIds } }
        : query.scope === "buyer"
          ? { OR: [{ buyerAccountId: account.id }, { buyerOrgId: { in: organizationIds } }] }
          : {
              OR: [
                { buyerAccountId: account.id },
                { buyerOrgId: { in: organizationIds } },
                { sellerOrgId: { in: organizationIds } },
              ],
            };
    const orders = await prisma.businessOrder.findMany({
      where: {
        ...ownership,
        ...(query.status ? { status: query.status } : {}),
        ...(query.orderType ? { orderType: query.orderType } : {}),
      },
      include: orderInclude(),
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ orders });
  }),
);

businessRouter.post(
  "/business-orders",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = createBusinessOrderSchema.parse(req.body);
    const organizationIds = await activeOrganizationIds(account.id);
    const buyerOrgId = input.buyerOrgId ?? organizationIds[0] ?? null;
    if (!buyerOrgId) {
      throw new ApiError(400, "اختر مؤسسة مشترية أولاً.", "ORGANIZATION_REQUIRED");
    }
    const context = await requireOrgAccess(req, buyerOrgId, ROLE_SETS.manageOrder);
    assertPermission(context, "businessOrder.manage");
    if (organizationIds.includes(input.sellerOrgId)) {
      throw new ApiError(400, "لا يمكن إنشاء أمر شراء من مؤسستك إلى نفسها.", "INVALID_SELLER");
    }
    const seller = await prisma.organization.findUnique({
      where: { id: input.sellerOrgId },
      select: { id: true, displayName: true, status: true },
    });
    if (!seller || seller.status !== "ACTIVE") {
      throw new ApiError(400, "المورّد غير متاح.", "INVALID_SELLER");
    }
    if (input.factoryId) {
      const factory = await prisma.factory.findUnique({
        where: { id: input.factoryId },
        select: { id: true, organizationId: true },
      });
      if (!factory) throw new ApiError(400, "المصنع غير موجود.", "INVALID_FACTORY");
      if (factory.organizationId !== input.sellerOrgId) {
        throw new ApiError(400, "المصنع لا يتبع المورّد المحدد.", "INVALID_FACTORY");
      }
    }
    if (input.purchaseOrderId) {
      const purchaseOrder = await prisma.purchaseOrder.findUnique({
        where: { id: input.purchaseOrderId },
        select: { buyerOrgId: true, supplierOrgId: true },
      });
      if (!purchaseOrder || purchaseOrder.buyerOrgId !== buyerOrgId || purchaseOrder.supplierOrgId !== input.sellerOrgId) {
        throw new ApiError(403, "أمر الشراء لا يطرفي الطلب.", "INVALID_PURCHASE_ORDER");
      }
    }
    const subtotal = input.items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
    const shippingCents = input.shippingCents ?? 0;
    const taxCents = input.taxCents ?? 0;
    const discountCents = input.discountCents ?? 0;
    const total = Math.max(0, subtotal + shippingCents + taxCents - discountCents);
    const order = await prisma.businessOrder.create({
      data: {
        orderNumber: orderNumber(),
        orderType: input.orderType,
        status: "PENDING_PAYMENT",
        buyerAccountId: account.id,
        buyerOrgId,
        sellerOrgId: input.sellerOrgId,
        factoryId: input.factoryId ?? null,
        purchaseOrderId: input.purchaseOrderId ?? null,
        subtotalCents: BigInt(subtotal),
        shippingCents: BigInt(shippingCents),
        taxCents: BigInt(taxCents),
        discountCents: BigInt(discountCents),
        totalCents: BigInt(total),
        currency: input.currency,
        shippingAddress: jsonInput(input.shippingAddress),
        notes: input.notes ?? null,
        items: {
          create: input.items.map((item) => ({
            productId: item.productId ?? null,
            title: item.title,
            sku: item.sku ?? null,
            quantity: item.quantity,
            unitPriceCents: BigInt(item.unitPriceCents),
            totalPriceCents: BigInt(item.unitPriceCents * item.quantity),
            specifications: jsonInput(item.specifications),
          })),
        },
      },
      include: orderInclude(),
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: buyerOrgId,
      action: "BUSINESS_ORDER_CREATED",
      resourceType: "BusinessOrder",
      resourceId: order.id,
      metadata: { orderType: order.orderType, totalCents: total.toString(), sellerOrgId: order.sellerOrgId },
    });
    await writeOutbox({
      aggregateType: "BusinessOrder",
      aggregateId: order.id,
      eventType: "BUSINESS_ORDER_CREATED",
      payload: { status: order.status, totalCents: total.toString() },
    });
    await writeNotification({
      accountId: account.id,
      organizationId: buyerOrgId,
      kind: "order",
      title: "تم إنشاء أمر العمل",
      body: `${order.orderNumber} بانتظار الدفع.`,
      href: `/business/${order.id}`,
    });
    res.status(201).json({ order });
  }),
);

businessRouter.get(
  "/business-orders/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const order = await findOrderForAccount(account.id, account.isPlatformAdmin, routeParam(req.params.id));
    res.json({ order });
  }),
);

businessRouter.post(
  "/business-orders/:id/status",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const order = await findOrderForAccount(account.id, account.isPlatformAdmin, routeParam(req.params.id));
    const input = businessOrderStatusSchema.parse(req.body);
    const organizationIds = await activeOrganizationIds(account.id);
    const isBuyer = order.buyerAccountId === account.id || (order.buyerOrgId ? organizationIds.includes(order.buyerOrgId) : false);
    const isSeller = organizationIds.includes(order.sellerOrgId);
    if (!account.isPlatformAdmin && !isBuyer && !isSeller) {
      throw new ApiError(403, "لا تملك صلاحية تحديث أمر العمل.", "FORBIDDEN");
    }
    const orgId = isSeller && !isBuyer ? order.sellerOrgId : order.buyerOrgId ?? order.sellerOrgId;
    if (!account.isPlatformAdmin) {
      const context = await requireOrgAccess(req, orgId, ROLE_SETS.manageOrder);
      assertPermission(context, "businessOrder.manage");
    }
    assertTransition(BUSINESS_ORDER_TRANSITIONS, order.status, input.status, "أمر العمل");
    const updated = await prisma.businessOrder.update({
      where: { id: order.id },
      data: { status: input.status, ...(input.notes ? { notes: input.notes } : {}) },
      include: orderInclude(),
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: orgId,
      action: "BUSINESS_ORDER_STATUS_CHANGED",
      resourceType: "BusinessOrder",
      resourceId: order.id,
      metadata: { from: order.status, to: input.status, notes: input.notes ?? null },
    });
    res.json({ order: updated });
  }),
);

businessRouter.post(
  "/business-orders/:id/payment-intents",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const order = await findOrderForAccount(account.id, account.isPlatformAdmin, routeParam(req.params.id));
    const input = createPaymentIntentSchema.parse(req.body);
    if (order.status !== "PENDING_PAYMENT") {
      throw new ApiError(409, "أمر العمل ليس بانتظار الدفع.", "ORDER_NOT_PAYABLE");
    }
    if (!account.isPlatformAdmin && order.buyerAccountId !== account.id) {
      const organizationIds = await activeOrganizationIds(account.id);
      if (!order.buyerOrgId || !organizationIds.includes(order.buyerOrgId)) {
        throw new ApiError(403, "الدفع متاح للمشتري فقط.", "FORBIDDEN");
      }
    }
    const amount = input.amountCents ? BigInt(input.amountCents) : order.totalCents;
    const transaction = await prisma.paymentTransaction.create({
      data: {
        businessOrderId: order.id,
        payerOrgId: order.buyerOrgId,
        payerAccountId: account.id,
        provider: input.provider,
        amountCents: amount,
        currency: order.currency,
        status: "PENDING",
        idempotencyKey: `payment-intent:${order.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        metadata: jsonInput({
          ...(input.metadata ?? {}),
          orderNumber: order.orderNumber,
          sandbox: input.provider !== "BANK_TRANSFER",
        }),
      },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: order.buyerOrgId,
      action: "PAYMENT_INTENT_CREATED",
      resourceType: "PaymentTransaction",
      resourceId: transaction.id,
      metadata: { provider: transaction.provider, amountCents: amount.toString() },
    });
    res.status(201).json({ transaction });
  }),
);

businessRouter.get(
  "/payments",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const query = paymentQuerySchema.parse(req.query);
    const organizationIds = await activeOrganizationIds(account.id);
    const transactions = await prisma.paymentTransaction.findMany({
      where: {
        ...(account.isPlatformAdmin ? {} : {
          OR: [
            { payerAccountId: account.id },
            { payerOrgId: { in: organizationIds } },
            { businessOrder: { sellerOrgId: { in: organizationIds } } },
            { purchaseOrder: { supplierOrgId: { in: organizationIds } } },
          ],
        }),
        ...(query.status ? { status: query.status } : {}),
      },
      include: {
        businessOrder: { select: { id: true, orderNumber: true, status: true } },
        purchaseOrder: { select: { id: true, status: true } },
        payerOrg: { select: { id: true, displayName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ transactions });
  }),
);

businessRouter.patch(
  "/payments/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = paymentDecisionSchema.parse(req.body);
    const transaction = await prisma.paymentTransaction.findUnique({
      where: { id: routeParam(req.params.id) },
      include: { businessOrder: { select: { id: true, buyerAccountId: true, buyerOrgId: true, sellerOrgId: true } } },
    });
    if (!transaction) throw new ApiError(404, "عملية الدفع غير موجودة.", "NOT_FOUND");
    const organizationIds = await activeOrganizationIds(account.id);
    const canManage = account.isPlatformAdmin
      || transaction.payerAccountId === account.id
      || (transaction.payerOrgId ? organizationIds.includes(transaction.payerOrgId) : false);
    if (!canManage) throw new ApiError(403, "لا تملك صلاحية تحديث الدفع.", "FORBIDDEN");
    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.paymentTransaction.update({
        where: { id: transaction.id },
        data: { status: input.status, ...(input.providerRef ? { providerRef: input.providerRef } : {}) },
      });
      if (input.status === "CAPTURED" && transaction.businessOrderId && transaction.businessOrder) {
        await tx.businessOrder.update({
          where: { id: transaction.businessOrderId },
          data: { status: "CONFIRMED" },
        });
      }
      return payment;
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: transaction.payerOrgId,
      action: "PAYMENT_STATUS_CHANGED",
      resourceType: "PaymentTransaction",
      resourceId: transaction.id,
      metadata: { status: input.status, providerRef: input.providerRef ?? null },
    });
    res.json({ transaction: updated });
  }),
);
