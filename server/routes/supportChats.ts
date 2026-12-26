import { Router } from "express";

import { authenticate, requireAccount, requirePlatformAdmin } from "../auth";
import { prisma } from "../db";
import { writeAudit, writeNotification, writeOutbox } from "../domain/events";
import { ApiError, asyncRoute, routeParam } from "../http";
import {
  createSupportChatSchema,
  sendSupportMessageSchema,
  supportChatAssignSchema,
  supportChatQuerySchema,
  supportChatStatusSchema,
} from "../validation.js";

export const supportChatsRouter = Router();

supportChatsRouter.use(authenticate);

const chatHref = (ticketId: string) => `/messages?ticket=${ticketId}`;

async function activeAdmins(excludeAccountId?: string) {
  return prisma.platformAccount.findMany({
    where: {
      isPlatformAdmin: true,
      status: "ACTIVE",
      ...(excludeAccountId ? { id: { not: excludeAccountId } } : {}),
    },
    select: { id: true },
  });
}

async function activeOrganizationIds(accountId: string): Promise<string[]> {
  return (
    await prisma.membership.findMany({
      where: { accountId, status: "ACTIVE" },
      select: { organizationId: true },
    })
  ).map((membership) => membership.organizationId);
}

async function ticketForAccess(req: Parameters<typeof requireAccount>[0], ticketId: string) {
  const account = requireAccount(req);
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    include: {
      openedBy: { select: { id: true, fullName: true, companyName: true, email: true } },
      organization: { select: { id: true, displayName: true, legalName: true } },
    },
  });
  if (!ticket) {
    throw new ApiError(404, "المحادثة غير موجودة", "NOT_FOUND");
  }
  const isOwner = ticket.openedByAccountId === account.id;
  const isAdmin = account.isPlatformAdmin;
  const isAssignee = ticket.assignedToId === account.id;
  if (!isAdmin && !isOwner && !isAssignee) {
    throw new ApiError(403, "غير مسموح لك بعرض هذه المحادثة", "FORBIDDEN");
  }
  return { account, ticket, isOwner, isAdmin };
}

async function serializeChat(ticket: {
  id: string;
  subject: string;
  status: string;
  category: string;
  priority: string;
  openedByAccountId: string;
  assignedToId: string | null;
  organizationId: string | null;
  userLastReadAt: Date | null;
  adminLastReadAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  openedBy?: { id: string; fullName: string; companyName: string; email: string } | null;
  organization?: { id: string; displayName: string; legalName: string } | null;
}, isAdmin: boolean) {
  const [lastMessage, messageCount, unreadMessages] = await Promise.all([
    prisma.supportMessage.findFirst({
      where: {
        ticketId: ticket.id,
        ...(isAdmin ? {} : { internalNote: false }),
      },
      include: { sender: { select: { id: true, fullName: true, isPlatformAdmin: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.supportMessage.count({
      where: { ticketId: ticket.id, ...(isAdmin ? {} : { internalNote: false }) },
    }),
    prisma.supportMessage.count({
      where: {
        ticketId: ticket.id,
        ...(isAdmin ? { sender: { isPlatformAdmin: false } } : { senderAccountId: { not: ticket.openedByAccountId }, internalNote: false }),
        ...(isAdmin
          ? ticket.adminLastReadAt
            ? { createdAt: { gt: ticket.adminLastReadAt } }
            : {}
          : ticket.userLastReadAt
            ? { createdAt: { gt: ticket.userLastReadAt } }
            : {}),
      },
    }),
  ]);

  return {
    id: ticket.id,
    subject: ticket.subject,
    status: ticket.status,
    category: ticket.category,
    priority: ticket.priority,
    openedByAccountId: ticket.openedByAccountId,
    assignedToId: ticket.assignedToId,
    organizationId: ticket.organizationId,
    openedBy: ticket.openedBy ?? null,
    organization: ticket.organization ?? null,
    lastMessage,
    lastMessageAt: lastMessage?.createdAt ?? ticket.updatedAt,
    messageCount,
    unreadCount: unreadMessages,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}

supportChatsRouter.get(
  "/support-chats",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const query = supportChatQuerySchema.parse(req.query);
    const isAdmin = account.isPlatformAdmin;
    const tickets = await prisma.supportTicket.findMany({
      where: {
        ...(isAdmin ? {} : { OR: [{ openedByAccountId: account.id }, { assignedToId: account.id }] }),
        ...(query.status && query.status !== "ALL" ? { status: query.status } : {}),
      },
      include: {
        openedBy: { select: { id: true, fullName: true, companyName: true, email: true } },
        organization: { select: { id: true, displayName: true, legalName: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: query.limit ?? 100,
    });
    const chats = await Promise.all(tickets.map((ticket) => serializeChat(ticket, isAdmin)));
    res.json({ chats, unreadCount: chats.reduce((sum, chat) => sum + chat.unreadCount, 0) });
  }),
);

supportChatsRouter.post(
  "/support-chats",
  asyncRoute(async (req, res) => {
    const input = createSupportChatSchema.parse(req.body ?? {});
    const account = requireAccount(req);
    const orgIds = await activeOrganizationIds(account.id);
    let organizationId: string | null = orgIds[0] ?? null;
    if (input.organizationId) {
      if (!account.isPlatformAdmin && !orgIds.includes(input.organizationId)) {
        throw new ApiError(403, "لا تملك صلاحية لهذه المؤسسة", "FORBIDDEN");
      }
      const organization = await prisma.organization.findFirst({
        where: { id: input.organizationId, status: "ACTIVE" },
        select: { id: true },
      });
      if (!organization) {
        throw new ApiError(404, "المؤسسة غير موجودة أو غير نشطة", "NOT_FOUND");
      }
      organizationId = organization.id;
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        openedByAccountId: account.id,
        organizationId,
        subject: input.subject ?? "محادثة مع إدارة المنصة",
        category: "GENERAL",
        priority: "NORMAL",
        status: "OPEN",
        ...(input.body
          ? {
              messages: {
                create: {
                  senderAccountId: account.id,
                  body: input.body,
                },
              },
            }
          : {}),
      },
      include: {
        openedBy: { select: { id: true, fullName: true, companyName: true, email: true } },
        organization: { select: { id: true, displayName: true, legalName: true } },
      },
    });

    await writeAudit({
      actorAccountId: account.id,
      organizationId,
      action: "SUPPORT_CHAT_CREATED",
      resourceType: "SupportTicket",
      resourceId: ticket.id,
    });

    const admins = await activeAdmins(account.id);
    for (const admin of admins) {
      await writeNotification({
        accountId: admin.id,
        organizationId,
        kind: "message",
        title: "محادثة جديدة مع الإدارة",
        body: input.body ? input.body.slice(0, 180) : "فتح مستخدم محادثة جديدة مع الإدارة",
        href: chatHref(ticket.id),
        dedupeKey: `support_chat:${ticket.id}:${admin.id}`,
      });
    }

    res.status(201).json({ chat: await serializeChat(ticket, false) });
  }),
);

supportChatsRouter.get(
  "/support-chats/:id/messages",
  asyncRoute(async (req, res) => {
    const { ticket, isAdmin } = await ticketForAccess(req, routeParam(req.params.id));
    const messages = await prisma.supportMessage.findMany({
      where: {
        ticketId: ticket.id,
        ...(isAdmin ? {} : { internalNote: false }),
      },
      include: { sender: { select: { id: true, fullName: true, companyName: true, isPlatformAdmin: true } } },
      orderBy: { createdAt: "asc" },
      take: 200,
    });
    res.json({ chat: await serializeChat(ticket, isAdmin), messages });
  }),
);

supportChatsRouter.post(
  "/support-chats/:id/messages",
  asyncRoute(async (req, res) => {
    const input = sendSupportMessageSchema.parse(req.body);
    const { account, ticket, isAdmin } = await ticketForAccess(req, routeParam(req.params.id));
    const internalNote = Boolean(input.internalNote);
    if (internalNote && !isAdmin) {
      throw new ApiError(403, "الملاحظات الداخلية متاحة للإدارة فقط", "FORBIDDEN");
    }

    const reopen = ticket.status === "CLOSED" || ticket.status === "RESOLVED";
    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.supportMessage.create({
        data: {
          ticketId: ticket.id,
          senderAccountId: account.id,
          body: input.body,
          internalNote,
        },
        include: { sender: { select: { id: true, fullName: true, companyName: true, isPlatformAdmin: true } } },
      });
      if (reopen) {
        await tx.supportTicket.update({ where: { id: ticket.id }, data: { status: "OPEN" } });
      } else {
        await tx.supportTicket.update({ where: { id: ticket.id }, data: { updatedAt: new Date() } });
      }
      return created;
    });

    await writeOutbox({
      aggregateType: "SupportTicket",
      aggregateId: ticket.id,
      eventType: "SUPPORT_MESSAGE_SENT",
      payload: { messageId: message.id, senderAccountId: account.id, internalNote },
    });

    if (internalNote) {
      for (const admin of await activeAdmins(account.id)) {
        await writeNotification({
          accountId: admin.id,
          organizationId: ticket.organizationId,
          kind: "message",
          title: "ملاحظة داخلية جديدة",
          body: input.body.slice(0, 180),
          href: chatHref(ticket.id),
          dedupeKey: `support_message:${message.id}:${admin.id}`,
        });
      }
    } else if (isAdmin) {
      if (ticket.openedByAccountId !== account.id) {
        await writeNotification({
          accountId: ticket.openedByAccountId,
          organizationId: ticket.organizationId,
          kind: "message",
          title: "رد من إدارة المنصة",
          body: input.body.slice(0, 180),
          href: chatHref(ticket.id),
          dedupeKey: `support_message:${message.id}:${ticket.openedByAccountId}`,
        });
      }
    } else {
      for (const admin of await activeAdmins(account.id)) {
        await writeNotification({
          accountId: admin.id,
          organizationId: ticket.organizationId,
          kind: "message",
          title: "رسالة جديدة في محادثة الدعم",
          body: input.body.slice(0, 180),
          href: chatHref(ticket.id),
          dedupeKey: `support_message:${message.id}:${admin.id}`,
        });
      }
    }

    res.status(201).json({ message });
  }),
);

supportChatsRouter.post(
  "/support-chats/:id/read",
  asyncRoute(async (req, res) => {
    const { ticket, isOwner, isAdmin } = await ticketForAccess(req, routeParam(req.params.id));
    const now = new Date();
    await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        ...(isOwner && !isAdmin ? { userLastReadAt: now } : {}),
        ...(isAdmin ? { adminLastReadAt: now } : {}),
      },
    });
    res.json({ read: true });
  }),
);

supportChatsRouter.post(
  "/support-chats/:id/status",
  asyncRoute(async (req, res) => {
    const admin = requirePlatformAdmin(req);
    const { status } = supportChatStatusSchema.parse(req.body);
    const { ticket } = await ticketForAccess(req, routeParam(req.params.id));
    await prisma.supportTicket.update({ where: { id: ticket.id }, data: { status } });
    await writeAudit({
      actorAccountId: admin.id,
      organizationId: ticket.organizationId,
      action: "SUPPORT_CHAT_STATUS_CHANGED",
      resourceType: "SupportTicket",
      resourceId: ticket.id,
      metadata: { status },
    });
    await writeNotification({
      accountId: ticket.openedByAccountId,
      organizationId: ticket.organizationId,
      kind: "message",
      title: "تحديث حالة المحادثة",
      body: `حالة محادثتك مع الإدارة: ${status}`,
      href: chatHref(ticket.id),
      dedupeKey: `support_status:${ticket.id}:${status}:${Date.now()}`,
    });
    res.json({ status });
  }),
);

supportChatsRouter.post(
  "/support-chats/:id/assign",
  asyncRoute(async (req, res) => {
    const admin = requirePlatformAdmin(req);
    const { assignToId } = supportChatAssignSchema.parse(req.body ?? {});
    const targetId = assignToId ?? admin.id;
    const target = await prisma.platformAccount.findFirst({
      where: { id: targetId, isPlatformAdmin: true, status: "ACTIVE" },
      select: { id: true },
    });
    if (!target) {
      throw new ApiError(404, "مسؤول المنصة غير موجود", "NOT_FOUND");
    }
    const { ticket } = await ticketForAccess(req, routeParam(req.params.id));
    await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: { assignedToId: target.id, ...(ticket.status === "OPEN" ? { status: "IN_PROGRESS" } : {}) },
    });
    await writeAudit({
      actorAccountId: admin.id,
      organizationId: ticket.organizationId,
      action: "SUPPORT_CHAT_ASSIGNED",
      resourceType: "SupportTicket",
      resourceId: ticket.id,
      metadata: { assignedToId: target.id },
    });
    res.json({ assignedToId: target.id });
  }),
);
