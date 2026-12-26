import type { OutboxEvent, Prisma } from "@prisma/client";

import { config } from "../config.js";
import { prisma } from "../db.js";
import { writeNotification } from "../domain/events.js";
import { sendEmail } from "./email.js";

interface Recipient {
  accountId: string;
  email: string;
  fullName: string;
}

interface DeliveryPlan {
  organizationId?: string | null;
  kind: string;
  title: string;
  body: string;
  href: string;
  recipients: Recipient[];
  inApp?: boolean;
  emailSubject?: string;
}

type Payload = Record<string, unknown>;

function payloadOf(value: Prisma.JsonValue): Payload {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Payload;
  }
  return {};
}

function stringField(payload: Payload, key: string): string | undefined {
  const value = payload[key];
  return typeof value === "string" && value ? value : undefined;
}

function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${config.appUrl.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

async function loadOrgRecipients(organizationIds: string[]): Promise<Recipient[]> {
  const ids = [...new Set(organizationIds.filter(Boolean))];
  if (ids.length === 0) return [];
  const memberships = await prisma.membership.findMany({
    where: { organizationId: { in: ids }, status: "ACTIVE" },
    select: {
      accountId: true,
      account: { select: { email: true, fullName: true } },
    },
  });
  const seen = new Set<string>();
  const recipients: Recipient[] = [];
  for (const membership of memberships) {
    if (seen.has(membership.accountId)) continue;
    seen.add(membership.accountId);
    recipients.push({
      accountId: membership.accountId,
      email: membership.account.email,
      fullName: membership.account.fullName,
    });
  }
  return recipients;
}

function notificationHref(path: string): string {
  return path;
}

const STATUS_LABELS: Record<string, string> = {
  PUBLISHED: "منشور",
  CLOSED: "مغلق",
  CANCELLED: "ملغى",
  ACTIVE: "نشط",
  COMPLETED: "مكتمل",
  REFUNDED: "مسترجع",
  DISPUTED: "قيد النزاع",
  DELIVERED: "تم التسليم",
  SHIPPED: "تم الشحن",
  IN_TRANSIT: "قيد النقل",
  APPROVED: "معتمد",
  REJECTED: "مرفوض",
  REQUESTED: "مطلوب",
  PREPARED: "قيد التجهيز",
  IN_PRODUCTION: "قيد الإنتاج",
  FUNDS_HELD_IN_ESCROW: "الأموال محتجزة",
};

function statusLabel(status: string | undefined): string {
  if (!status) return "";
  return STATUS_LABELS[status] ?? status;
}

async function purchaseOrderParties(purchaseOrderId: string) {
  return prisma.purchaseOrder.findUnique({
    where: { id: purchaseOrderId },
    select: {
      id: true,
      buyerOrgId: true,
      supplierOrgId: true,
      rfq: { select: { title: true } },
    },
  });
}

async function escrowParties(escrowHoldId: string) {
  const hold = await prisma.escrowHold.findUnique({
    where: { id: escrowHoldId },
    select: {
      id: true,
      purchaseOrderId: true,
      buyerOrgId: true,
      supplierOrgId: true,
    },
  });
  if (!hold) return null;
  const order = await purchaseOrderParties(hold.purchaseOrderId);
  return {
    id: hold.id,
    purchaseOrderId: hold.purchaseOrderId,
    buyerOrgId: hold.buyerOrgId,
    supplierOrgId: hold.supplierOrgId,
    title: order?.rfq.title ?? "أمر الشراء",
  };
}

async function shipmentParties(shipmentId: string) {
  const shipment = await prisma.shipment.findUnique({
    where: { id: shipmentId },
    select: { id: true, purchaseOrderId: true, businessOrderId: true },
  });
  if (!shipment) return null;
  if (shipment.purchaseOrderId) {
    const order = await purchaseOrderParties(shipment.purchaseOrderId);
    if (!order) return null;
    return {
      id: shipment.id,
      href: `/orders/${shipment.purchaseOrderId}`,
      buyerOrgId: order.buyerOrgId,
      supplierOrgId: order.supplierOrgId,
      title: order.rfq.title,
    };
  }
  if (shipment.businessOrderId) {
    const bOrder = await prisma.businessOrder.findUnique({
      where: { id: shipment.businessOrderId },
      select: { id: true, orderNumber: true, buyerOrgId: true, sellerOrgId: true },
    });
    if (!bOrder) return null;
    return {
      id: shipment.id,
      href: "/logistics",
      buyerOrgId: bOrder.buyerOrgId,
      supplierOrgId: bOrder.sellerOrgId,
      title: bOrder.orderNumber,
    };
  }
  return null;
}

async function resolveDeliveryPlan(event: OutboxEvent): Promise<DeliveryPlan | null> {
  const payload = payloadOf(event.payload);

  if (event.eventType === "MESSAGE_SENT") {
    const messageId = stringField(payload, "messageId");
    if (!messageId) return null;
    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: {
        body: true,
        senderOrgId: true,
        offerJson: true,
        thread: {
          select: {
            participantOrgIds: true,
            rfqId: true,
            purchaseOrderId: true,
            subject: true,
          },
        },
      },
    });
    if (!message) return null;
    const recipients = await loadOrgRecipients(
      message.thread.participantOrgIds.filter((id) => id !== message.senderOrgId),
    );
    const href = message.thread.rfqId
      ? `/rfq/${message.thread.rfqId}/messages`
      : message.thread.purchaseOrderId
        ? `/orders/${message.thread.purchaseOrderId}`
        : "/workspace";
    return {
      organizationId: message.senderOrgId,
      kind: "message",
      title: message.offerJson ? "عرض جديد في المحادثة" : "رسالة جديدة",
      body: message.body.slice(0, 180),
      href: notificationHref(href),
      recipients,
      inApp: false,
    };
  }

  if (event.eventType === "RFQ_INVITATION_SENT") {
    const rfqId = stringField(payload, "rfqId");
    const supplierOrgId = stringField(payload, "supplierOrgId");
    if (!rfqId || !supplierOrgId) return null;
    const rfq = await prisma.rfq.findUnique({
      where: { id: rfqId },
      select: { id: true, title: true, buyerOrgId: true },
    });
    if (!rfq) return null;
    return {
      organizationId: rfq.buyerOrgId,
      kind: "rfq_invitation",
      title: "دعوة لتقديم عرض",
      body: `تمت دعوتك لتقديم عرض على طلب «${rfq.title}».`,
      href: notificationHref(`/supplier/rfqs/${rfq.id}`),
      recipients: await loadOrgRecipients([supplierOrgId]),
    };
  }

  if (event.eventType === "QUOTE_SUBMITTED") {
    const rfqId = stringField(payload, "rfqId");
    const supplierOrgId = stringField(payload, "supplierOrgId");
    if (!rfqId || !supplierOrgId) return null;
    const [rfq, supplier] = await Promise.all([
      prisma.rfq.findUnique({
        where: { id: rfqId },
        select: { id: true, title: true, buyerOrgId: true },
      }),
      prisma.organization.findUnique({
        where: { id: supplierOrgId },
        select: { displayName: true },
      }),
    ]);
    if (!rfq) return null;
    return {
      organizationId: supplierOrgId,
      kind: "quote",
      title: "عرض سعر جديد",
      body: `قدّم ${supplier?.displayName ?? "مورّد"} عرضًا على «${rfq.title}».`,
      href: notificationHref(`/rfq/${rfq.id}`),
      recipients: await loadOrgRecipients([rfq.buyerOrgId]),
    };
  }

  if (event.eventType === "PURCHASE_ORDER_CREATED") {
    const parties = await purchaseOrderParties(event.aggregateId);
    if (!parties) return null;
    return {
      organizationId: parties.buyerOrgId,
      kind: "purchase_order",
      title: "تم إنشاء أمر شراء",
      body: `بدأت دورة أمر الشراء الخاص بـ«${parties.rfq.title}».`,
      href: notificationHref(`/orders/${parties.id}`),
      recipients: await loadOrgRecipients([parties.buyerOrgId, parties.supplierOrgId]),
    };
  }

  if (event.eventType.startsWith("RFQ_")) {
    const status = event.eventType.slice("RFQ_".length);
    const buyerOrgId = stringField(payload, "buyerOrgId");
    if (!buyerOrgId || status === "INVITATION_SENT") return null;
    const rfq = await prisma.rfq.findUnique({
      where: { id: event.aggregateId },
      select: {
        id: true,
        title: true,
        invitations: { select: { supplierOrgId: true } },
      },
    });
    if (!rfq) return null;
    const supplierIds = rfq.invitations.map((invitation) => invitation.supplierOrgId);
    const recipients = await loadOrgRecipients(
      status === "PUBLISHED" ? supplierIds : [buyerOrgId, ...supplierIds],
    );
    return {
      organizationId: buyerOrgId,
      kind: "rfq",
      title: status === "PUBLISHED" ? "طلب عرض جديد" : "تحديث طلب العرض",
      body: `تم تحديث حالة «${rfq.title}» إلى ${statusLabel(status)}.`,
      href: notificationHref(
        status === "PUBLISHED" ? `/supplier/rfqs/${rfq.id}` : `/rfq/${rfq.id}`,
      ),
      recipients,
    };
  }

  if (event.eventType.startsWith("ESCROW_")) {
    const hold = await escrowParties(event.aggregateId);
    if (!hold) return null;
    const status = event.eventType.slice("ESCROW_".length);
    return {
      organizationId: hold.buyerOrgId,
      kind: "escrow",
      title: "تحديث الضمان",
      body: `تم تحديث ضمان «${hold.title}» إلى ${statusLabel(status)}.`,
      href: notificationHref(`/orders/${hold.purchaseOrderId}/escrow`),
      recipients: await loadOrgRecipients([hold.buyerOrgId, hold.supplierOrgId]),
    };
  }

  if (event.eventType === "SHIPMENT_DELIVERED" || event.eventType.startsWith("SHIPMENT_")) {
    const shipment = await shipmentParties(event.aggregateId);
    if (!shipment) return null;
    const status = event.eventType === "SHIPMENT_DELIVERED"
      ? "DELIVERED"
      : event.eventType.slice("SHIPMENT_".length);
    const orgIds = [shipment.buyerOrgId, shipment.supplierOrgId].filter((id): id is string => Boolean(id));
    return {
      organizationId: shipment.buyerOrgId ?? shipment.supplierOrgId,
      kind: "shipment",
      title: "تحديث الشحنة",
      body: `شحنة «${shipment.title}» أصبحت: ${statusLabel(status)}.`,
      href: notificationHref(shipment.href),
      recipients: await loadOrgRecipients(orgIds),
    };
  }

  if (event.eventType === "SAMPLE_STATUS" || event.eventType.startsWith("SAMPLE_")) {
    const purchaseOrderId = stringField(payload, "purchaseOrderId");
    if (!purchaseOrderId) return null;
    const parties = await purchaseOrderParties(purchaseOrderId);
    if (!parties) return null;
    const status = event.eventType.slice("SAMPLE_".length);
    return {
      organizationId: parties.buyerOrgId,
      kind: "sample",
      title: "تحديث العينة",
      body: `عينة «${parties.rfq.title}» أصبحت: ${statusLabel(status)}.`,
      href: notificationHref(`/orders/${parties.id}`),
      recipients: await loadOrgRecipients([parties.buyerOrgId, parties.supplierOrgId]),
    };
  }

  if (event.eventType.startsWith("MILESTONE_")) {
    const parties = await purchaseOrderParties(event.aggregateId);
    if (!parties) return null;
    const status = event.eventType.slice("MILESTONE_".length);
    return {
      organizationId: parties.buyerOrgId,
      kind: "milestone",
      title: "تحديث مرحلة الإنتاج",
      body: `مرحلة إنتاج «${parties.rfq.title}» أصبحت: ${statusLabel(status)}.`,
      href: notificationHref(`/orders/${parties.id}`),
      recipients: await loadOrgRecipients([parties.buyerOrgId, parties.supplierOrgId]),
    };
  }

  if (event.eventType.startsWith("PURCHASE_ORDER_")) {
    const parties = await purchaseOrderParties(event.aggregateId);
    if (!parties) return null;
    const status = event.eventType.slice("PURCHASE_ORDER_".length);
    return {
      organizationId: parties.buyerOrgId,
      kind: "purchase_order",
      title: "تحديث أمر الشراء",
      body: `أمر شراء «${parties.rfq.title}» أصبح: ${statusLabel(status)}.`,
      href: notificationHref(`/orders/${parties.id}`),
      recipients: await loadOrgRecipients([parties.buyerOrgId, parties.supplierOrgId]),
    };
  }

  if (event.eventType.startsWith("INSPECTION_")) {
    const report = await prisma.inspectionReport.findUnique({
      where: { id: event.aggregateId },
      select: { id: true, organizationId: true, status: true },
    });
    if (!report) return null;
    return {
      organizationId: report.organizationId,
      kind: "inspection",
      title: "تحديث تقرير الفحص",
      body: `تقرير الفحص أصبح: ${statusLabel(event.eventType.slice("INSPECTION_".length))}.`,
      href: notificationHref("/workspace"),
      recipients: await loadOrgRecipients([report.organizationId]),
    };
  }

  return null;
}

let processing = false;

export interface OutboxRunResult {
  processed: number;
  published: number;
  failed: number;
  skipped: boolean;
  dead: number;
}

export async function runOutboxOnce(options: { limit?: number } = {}): Promise<OutboxRunResult> {
  if (processing) {
    return { processed: 0, published: 0, failed: 0, skipped: true, dead: 0 };
  }
  processing = true;
  const limit = options.limit ?? config.outbox.batchSize;
  let published = 0;
  let failed = 0;

  try {
    const [events, dead] = await Promise.all([
      prisma.outboxEvent.findMany({
        where: {
          publishedAt: null,
          availableAt: { lte: new Date() },
          attempts: { lt: config.outbox.maxAttempts },
        },
        orderBy: { createdAt: "asc" },
        take: limit,
      }),
      prisma.outboxEvent.count({
        where: { publishedAt: null, attempts: { gte: config.outbox.maxAttempts } },
      }),
    ]);

    for (const event of events) {
      try {
        const plan = await resolveDeliveryPlan(event);
        if (plan) {
          for (const recipient of plan.recipients) {
            if (plan.inApp !== false) {
              await writeNotification({
                accountId: recipient.accountId,
                organizationId: plan.organizationId ?? null,
                kind: plan.kind,
                title: plan.title,
                body: plan.body,
                href: plan.href,
                dedupeKey: `outbox:${event.id}:${recipient.accountId}`,
              });
            }
            await sendEmail({
              to: recipient.email,
              subject: plan.emailSubject ?? plan.title,
              text: `${plan.title}\n\n${plan.body}\n\n${absoluteUrl(plan.href)}`,
            });
          }
        }
        await prisma.outboxEvent.update({
          where: { id: event.id },
          data: { publishedAt: new Date(), attempts: { increment: 1 }, lastError: null },
        });
        published += 1;
      } catch (error) {
        const attempt = event.attempts + 1;
        const delayMs = Math.min(2 ** Math.min(attempt, 8) * 15_000, 60 * 60 * 1000);
        await prisma.outboxEvent.update({
          where: { id: event.id },
          data: {
            attempts: { increment: 1 },
            lastError: error instanceof Error ? error.message.slice(0, 2000) : String(error).slice(0, 2000),
            availableAt: new Date(Date.now() + delayMs),
          },
        });
        failed += 1;
      }
    }

    return { processed: events.length, published, failed, skipped: false, dead };
  } finally {
    processing = false;
  }
}

export function startOutboxWorker(): () => void {
  if (!config.outbox.workerEnabled) return () => {};

  const tick = () => {
    runOutboxOnce()
      .then((result) => {
        if (result.published > 0 || result.failed > 0) {
          console.log(
            `[outbox] processed=${result.processed} published=${result.published} failed=${result.failed}`,
          );
        }
      })
      .catch((error) => console.error("[outbox] worker tick failed", error));
  };

  tick();
  const timer = setInterval(tick, config.outbox.intervalMs);
  (timer as { unref?: () => void }).unref?.();
  return () => clearInterval(timer);
}
