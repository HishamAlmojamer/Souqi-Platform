import { Router } from "express";

import { config } from "../config.js";
import { createCheckoutSession, verifyStripeSignature } from "../services/payments.js";
import { requirePurchaseOrderAccess } from "../access";
import { authenticate, requireAccount, requireOrgAccess } from "../auth";
import { prisma } from "../db";
import { writeAudit, writeOutbox } from "../domain/events";
import { assertPermission, ROLE_SETS } from "../domain/permissions";
import {
  assertTransition,
  ESCROW_CONDITION_TRANSITIONS,
  ESCROW_HOLD_TRANSITIONS,
} from "../domain/transitions";
import { ApiError, asyncRoute, routeParam } from "../http";
import { createEscrowSchema, escrowConditionSchema, escrowReleaseSchema } from "../validation";

export const escrowRouter = Router();

escrowRouter.post(
  "/escrow/webhook/stripe",
  asyncRoute(async (req, res) => {
    if (escrowMode() !== "STRIPE_SANDBOX") {
      throw new ApiError(409, "Stripe webhook is disabled", "ESCROW_MODE_UNSUPPORTED");
    }
    const raw = (req as typeof req & { rawBody?: Buffer }).rawBody;
    if (!raw) {
      throw new ApiError(400, "Missing raw webhook body", "INVALID_WEBHOOK_BODY");
    }
    verifyStripeSignature(raw, req.header("stripe-signature"));
    const event = parseEvent(raw) as { id?: string; type?: string; data?: { object?: any } } | null;
    if (event?.type !== "checkout.session.completed") {
      res.json({ received: true, ignored: true });
      return;
    }
    const session = event.data?.object ?? {};
    const holdId = metadataString(session.metadata?.escrowHoldId);
    if (!holdId) {
      res.json({ received: true, ignored: true });
      return;
    }
    const hold = await prisma.escrowHold.findUnique({ where: { id: holdId } });
    if (!hold) throw new ApiError(404, "Escrow hold not found", "NOT_FOUND");
    if (hold.status === "FUNDS_HELD_IN_ESCROW") {
      res.json({ received: true, duplicate: true });
      return;
    }
    if (session.payment_status && session.payment_status !== "paid") {
      res.json({ received: true, ignored: true });
      return;
    }
    const paidAmount = Number(session.amount_total);
    if (Number.isFinite(paidAmount) && paidAmount > 0 && paidAmount !== Number(hold.amountCents)) {
      throw new ApiError(400, "Webhook amount does not match the escrow hold", "ESCROW_AMOUNT_MISMATCH");
    }
    if (typeof session.currency === "string" && session.currency.toLowerCase() !== hold.currency.toLowerCase()) {
      throw new ApiError(400, "Webhook currency does not match the escrow hold", "ESCROW_CURRENCY_MISMATCH");
    }
    const idempotencyKey = `stripe:${session.id ?? event?.id ?? hold.id}`;
    const seen = await prisma.escrowLedgerEntry.findUnique({
      where: { idempotencyKey },
      select: { id: true },
    });
    if (seen) {
      res.json({ received: true, duplicate: true });
      return;
    }
    assertTransition(ESCROW_HOLD_TRANSITIONS, hold.status, "FUNDS_HELD_IN_ESCROW", "الضمان");
    await prisma.$transaction(async (tx) => {
      await tx.escrowHold.update({
        where: { id: hold.id },
        data: { status: "FUNDS_HELD_IN_ESCROW", fundedAt: new Date(), paymentRef: session.id ?? hold.paymentRef },
      });
      await tx.escrowLedgerEntry.create({
        data: {
          escrowHoldId: hold.id,
          type: "HOLD_CREATED",
          amountCents: hold.amountCents,
          balanceAfterCents: hold.amountCents,
          currency: hold.currency,
          idempotencyKey,
          actorAccountId: hold.createdByAccountId,
          metadata: { provider: "stripe", sessionId: session.id ?? null },
        },
      });
    });
    await writeOutbox({ aggregateType: "EscrowHold", aggregateId: hold.id, eventType: "ESCROW_FUNDED", payload: { status: "FUNDS_HELD_IN_ESCROW", provider: "stripe" } });
    await writeAudit({ actorAccountId: hold.createdByAccountId, organizationId: hold.buyerOrgId, action: "ESCROW_FUNDED_STRIPE", resourceType: "EscrowHold", resourceId: hold.id, metadata: { sessionId: session.id ?? null } });
    res.json({ received: true });
  }),
);

escrowRouter.use(authenticate);

type EscrowMode = "DEMO" | "STRIPE_SANDBOX";

function escrowMode(): EscrowMode {
  return (process.env.ESCROW_MODE ?? "DEMO").toUpperCase() === "STRIPE_SANDBOX"
    ? "STRIPE_SANDBOX"
    : "DEMO";
}

function assertSupportedMode(): EscrowMode {
  const mode = escrowMode();
  if (mode === "STRIPE_SANDBOX" && !config.stripe.secretKey) {
    throw new ApiError(503, "STRIPE_SECRET_KEY is required for STRIPE_SANDBOX", "ESCROW_NOT_CONFIGURED");
  }
  return mode;
}

function parseEvent(raw: Buffer): unknown {
  try { return JSON.parse(raw.toString("utf8")); } catch { return null; }
}

function metadataString(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

async function escrowAccess(req: Parameters<typeof requireAccount>[0], holdId: string) {
  const account = requireAccount(req);
  const hold = await prisma.escrowHold.findUnique({
    where: { id: holdId },
    select: {
      id: true,
      purchaseOrderId: true,
      buyerOrgId: true,
      supplierOrgId: true,
      status: true,
      amountCents: true,
      currency: true,
      paymentRef: true,
    },
  });
  if (!hold) {
    throw new ApiError(404, "الضمان غير موجود", "NOT_FOUND");
  }
  const orgIds = account.isPlatformAdmin
    ? [hold.buyerOrgId, hold.supplierOrgId]
    : (
        await prisma.membership.findMany({
          where: { accountId: account.id, status: "ACTIVE" },
          select: { organizationId: true },
        })
      ).map((membership) => membership.organizationId);
  const allowed =
    account.isPlatformAdmin ||
    orgIds.includes(hold.buyerOrgId) ||
    orgIds.includes(hold.supplierOrgId);
  if (!allowed) {
    throw new ApiError(403, "غير مسموح لك بعرض هذا الضمان", "FORBIDDEN");
  }
  return { account, hold, orgIds, isBuyer: orgIds.includes(hold.buyerOrgId) };
}

escrowRouter.get(
  "/purchase-orders/:id/escrow",
  asyncRoute(async (req, res) => {
    const purchaseOrderId = routeParam(req.params.id);
    await requirePurchaseOrderAccess(req, purchaseOrderId);
    const holds = await prisma.escrowHold.findMany({
      where: { purchaseOrderId },
      include: { conditions: true, ledger: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ hold: holds[0] ?? null, holds });
  }),
);

escrowRouter.post(
  "/purchase-orders/:id/escrow",
  asyncRoute(async (req, res) => {
    assertSupportedMode();
    const input = createEscrowSchema.parse(req.body);
    const account = requireAccount(req);
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: routeParam(req.params.id) },
      select: { id: true, buyerOrgId: true, supplierOrgId: true, agreedTermsSnapshot: true },
    });
    if (!po) {
      throw new ApiError(404, "أمر الشراء غير موجود", "NOT_FOUND");
    }
    const context = await requireOrgAccess(req, po.buyerOrgId, ROLE_SETS.manageEscrow);
    assertPermission(context, "escrow.manage");
    const total = input.conditions.reduce((sum, condition) => sum + condition.percentage, 0);
    if (total !== 100) {
      throw new ApiError(400, "مجموع نسب الشروط يجب أن يساوي 100", "INVALID_CONDITIONS");
    }
    const existing = await prisma.escrowHold.findUnique({ where: { purchaseOrderId: po.id } });
    if (existing) {
      res.json({ hold: existing, duplicate: true });
      return;
    }

    const hold = await prisma.escrowHold.create({
      data: {
        purchaseOrderId: po.id,
        buyerOrgId: po.buyerOrgId,
        supplierOrgId: po.supplierOrgId,
        amountCents: BigInt(input.amountCents),
        currency: input.currency,
        idempotencyKey: input.idempotencyKey,
        createdByAccountId: account.id,
        mode: "DEMO",
        conditions: {
          create: input.conditions.map((condition) => ({
            kind: condition.kind,
            title: condition.title,
            percentage: condition.percentage,
            description: condition.description,
          })),
        },
      },
      include: { conditions: true },
    });
    await writeAudit({
      actorAccountId: account.id,
      organizationId: po.buyerOrgId,
      action: "ESCROW_HOLD_CREATED",
      resourceType: "EscrowHold",
      resourceId: hold.id,
      metadata: { amountCents: input.amountCents.toString(), terms: po.agreedTermsSnapshot },
    });
    res.status(201).json({ hold });
  }),
);

escrowRouter.post(
  "/escrow/:id/fund",
  asyncRoute(async (req, res) => {
    const mode = assertSupportedMode();
    const { account, hold, isBuyer } = await escrowAccess(req, routeParam(req.params.id));
    if (!isBuyer && !account.isPlatformAdmin) {
      throw new ApiError(403, "فقط المشتري يمكنه تمويل الضمان", "FORBIDDEN");
    }
    assertTransition(ESCROW_HOLD_TRANSITIONS, hold.status, "FUNDS_HELD_IN_ESCROW", "الضمان");

    if (mode === "STRIPE_SANDBOX") {
      if (hold.paymentRef) {
        res.json({ hold, checkoutUrl: null, duplicate: true, mode });
        return;
      }
      const session = await createCheckoutSession({
        escrowHoldId: hold.id,
        purchaseOrderId: hold.purchaseOrderId,
        organizationId: hold.buyerOrgId,
        amountCents: Number(hold.amountCents),
        currency: hold.currency,
      });
      const updated = await prisma.escrowHold.update({
        where: { id: hold.id },
        data: { paymentRef: session.id },
      });
      await writeAudit({
        actorAccountId: account.id,
        organizationId: hold.buyerOrgId,
        action: "ESCROW_CHECKOUT_CREATED",
        resourceType: "EscrowHold",
        resourceId: hold.id,
        metadata: { paymentRef: session.id },
      });
      res.json({ hold: updated, checkoutUrl: session.url, mode });
      return;
    }

    const updated = await prisma.escrowHold.update({
      where: { id: hold.id },
      data: { status: "FUNDS_HELD_IN_ESCROW", fundedAt: new Date() },
    });
    await prisma.escrowLedgerEntry.create({
      data: {
        escrowHoldId: hold.id,
        type: "HOLD_CREATED",
        amountCents: hold.amountCents,
        balanceAfterCents: hold.amountCents,
        currency: hold.currency,
        idempotencyKey: `fund:${hold.id}`,
        actorAccountId: account.id,
      },
    });
    await writeOutbox({
      aggregateType: "EscrowHold",
      aggregateId: hold.id,
      eventType: "ESCROW_FUNDED",
      payload: { status: "FUNDS_HELD_IN_ESCROW" },
    });
    res.json({ hold: updated, mode });
  }),
);

escrowRouter.post(
  "/escrow/:id/conditions/:conditionId/met",
  asyncRoute(async (req, res) => {
    assertSupportedMode();
    const input = escrowConditionSchema.parse(req.body);
    const { account, hold, isBuyer } = await escrowAccess(
      req,
      routeParam(req.params.id),
    );
    if (!isBuyer && !account.isPlatformAdmin) {
      throw new ApiError(
        403,
        "تحديث شرط الضمان من قبل المشتري أو مدير المنصة فقط",
        "FORBIDDEN",
      );
    }
    const buyerContext = await requireOrgAccess(
      req,
      hold.buyerOrgId,
      ROLE_SETS.manageEscrow,
    );
    assertPermission(buyerContext, "escrow.manage");
    const condition = await prisma.escrowCondition.findFirst({
      where: { id: routeParam(req.params.conditionId), escrowHoldId: hold.id },
    });
    if (!condition) {
      throw new ApiError(404, "الشرط غير موجود", "NOT_FOUND");
    }
    assertTransition(ESCROW_CONDITION_TRANSITIONS, condition.status, "MET", "شرط الضمان");
    const updated = await prisma.escrowCondition.update({
      where: { id: condition.id },
      data: { status: "MET", metAt: new Date(), metByAccountId: account.id },
    });
    await prisma.escrowLedgerEntry.create({
      data: {
        escrowHoldId: hold.id,
        type: "CONDITION_MET",
        amountCents: 0n,
        balanceAfterCents: hold.amountCents,
        currency: hold.currency,
        idempotencyKey: input.idempotencyKey,
        actorAccountId: account.id,
        metadata: { conditionId: condition.id },
      },
    });
    res.json({ condition: updated });
  }),
);

escrowRouter.post(
  "/escrow/:id/release",
  asyncRoute(async (req, res) => {
    assertSupportedMode();
    const input = escrowReleaseSchema.parse(req.body);
    const { account, hold } = await escrowAccess(req, routeParam(req.params.id));
    assertTransition(ESCROW_HOLD_TRANSITIONS, hold.status, input.status, "الضمان");
    const conditions = await prisma.escrowCondition.findMany({ where: { escrowHoldId: hold.id } });
    const pending = conditions.filter((condition) => condition.status === "PENDING");

    if (input.status === "COMPLETED" && pending.length > 0) {
      throw new ApiError(409, "لا يمكن التحرير قبل تحقق جميع الشروط", "ESCROW_CONDITIONS_PENDING");
    }
    if (input.status === "REFUNDED" && !account.isPlatformAdmin) {
      throw new ApiError(403, "الاسترداد من قبل مدير المنصة فقط", "FORBIDDEN");
    }
    if (input.status === "COMPLETED") {
      const context = await requireOrgAccess(req, hold.buyerOrgId, ROLE_SETS.manageEscrow);
      assertPermission(context, "escrow.release");
    }

    const updated = await prisma.escrowHold.update({
      where: { id: hold.id },
      data: {
        status: input.status,
        releasedAt: input.status === "COMPLETED" ? new Date() : undefined,
      },
    });
    await prisma.escrowLedgerEntry.create({
      data: {
        escrowHoldId: hold.id,
        type: input.status === "COMPLETED" ? "RELEASED" : input.status === "REFUNDED" ? "REFUNDED" : "DISPUTED",
        amountCents: input.status === "COMPLETED" ? hold.amountCents : 0n,
        balanceAfterCents: input.status === "COMPLETED" ? 0n : hold.amountCents,
        currency: hold.currency,
        idempotencyKey: input.idempotencyKey,
        actorAccountId: account.id,
      },
    });
    await writeOutbox({
      aggregateType: "EscrowHold",
      aggregateId: hold.id,
      eventType: `ESCROW_${input.status}`,
      payload: { status: input.status },
    });
    res.json({ hold: updated });
  }),
);

escrowRouter.get(
  "/escrow/:id/ledger",
  asyncRoute(async (req, res) => {
    const { hold } = await escrowAccess(req, routeParam(req.params.id));
    const ledger = await prisma.escrowLedgerEntry.findMany({
      where: { escrowHoldId: hold.id },
      orderBy: { createdAt: "asc" },
    });
    res.json({ ledger });
  }),
);
