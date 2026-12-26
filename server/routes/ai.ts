import { Router } from "express";

import { config } from "../config";
import { prisma } from "../db";
import { authenticate, requireAccount, requireOrgAccess } from "../auth";
import { getAiProvider, aiProviderStatus, type AiCitation } from "../ai/provider";
import { assertPermission, ROLE_SETS } from "../domain/permissions";
import { ApiError, asyncRoute, routeParam } from "../http";
import {
  aiConversationSchema,
  aiMessageSchema,
  aiSearchSchema,
  factoryRecommendationQuerySchema,
} from "../validation";

export const aiRouter = Router();

aiRouter.use(authenticate);

const rateBuckets = new Map<string, number[]>();

function enforceRateLimit(accountId: string): void {
  const now = Date.now();
  const windowStart = now - config.ai.windowMs;
  const bucket = (rateBuckets.get(accountId) ?? []).filter((timestamp) => timestamp > windowStart);
  if (bucket.length >= config.ai.maxRequests) {
    throw new ApiError(429, "تجاوزت حد استخدام المساعد الذكي. حاول لاحقاً.", "AI_RATE_LIMITED");
  }
  bucket.push(now);
  rateBuckets.set(accountId, bucket);
}

function normalizedTerms(query: string): string[] {
  const terms = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length >= 2);
  return [...new Set(terms)].slice(0, 6);
}

function searchFilter(terms: string[], fields: string[]) {
  return terms.flatMap((term) => fields.map((field) => ({ [field]: { contains: term, mode: "insensitive" } })));
}

async function buildAssistantContext(input: {
  organizationId: string | null;
  question: string;
  locale: "ar" | "en";
}) {
  const terms = normalizedTerms(input.question);
  const productWhere = terms.length
    ? { status: "ACTIVE" as const, OR: searchFilter(terms, ["title", "description", "category", "sku"]) }
    : { status: "ACTIVE" as const };
  const factoryWhere = terms.length
    ? {
        verificationStatus: { not: "REJECTED" as const },
        OR: searchFilter(terms, ["name", "nameEn", "description", "city"]),
      }
    : { verificationStatus: { not: "REJECTED" as const } };
  const [products, factories, suppliers, rfqs, orders] = await Promise.all([
    prisma.product.findMany({
      where: productWhere,
      include: { supplierOrg: { select: { id: true, displayName: true, countryCode: true } } },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    prisma.factory.findMany({
      where: factoryWhere,
      include: { organization: { select: { id: true, displayName: true } } },
      orderBy: [{ verificationStatus: "asc" }, { ratingAvg: "desc" }],
      take: 6,
    }),
    prisma.organization.findMany({
      where: {
        status: "ACTIVE",
        type: "SUPPLIER",
        ...(terms.length ? { OR: searchFilter(terms, ["displayName", "legalName", "countryCode"]) } : {}),
      },
      select: { id: true, displayName: true, legalName: true, countryCode: true },
      take: 5,
    }),
    input.organizationId
      ? prisma.rfq.findMany({
          where: { buyerOrgId: input.organizationId },
          select: { id: true, title: true, status: true, quantity: true, unit: true, currency: true },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : Promise.resolve([]),
    input.organizationId
      ? prisma.purchaseOrder.findMany({
          where: { OR: [{ buyerOrgId: input.organizationId }, { supplierOrgId: input.organizationId }] },
          select: { id: true, status: true, rfq: { select: { title: true } } },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : Promise.resolve([]),
  ]);
  const citations: AiCitation[] = [
    ...products.map((product) => ({ type: "product" as const, id: product.id, title: product.title, href: `/products/${product.id}` })),
    ...factories.map((factory) => ({ type: "factory" as const, id: factory.id, title: factory.name, href: `/factories/${factory.slug}` })),
    ...suppliers.map((supplier) => ({ type: "supplier" as const, id: supplier.id, title: supplier.displayName, href: `/suppliers/${supplier.id}` })),
    ...rfqs.map((rfq) => ({ type: "rfq" as const, id: rfq.id, title: rfq.title, href: `/rfq/${rfq.id}` })),
    ...orders.map((order) => ({ type: "purchaseOrder" as const, id: order.id, title: order.rfq?.title ?? "أمر شراء", href: `/orders/${order.id}` })),
  ];
  const lines = [
    `LOCALE: ${input.locale}`,
    "PRODUCTS:",
    ...products.map((product) => `- ${product.title} | ${product.category} | ${product.currency} ${product.priceCents ?? "?"} | ${product.supplierOrg?.displayName ?? ""} | /products/${product.id}`),
    "FACTORIES:",
    ...factories.map((factory) => `- ${factory.name} | ${factory.countryCode} | ${factory.verificationStatus} | rating ${factory.ratingAvg} | ${factory.capabilities ? JSON.stringify(factory.capabilities) : ""} | /factories/${factory.slug}`),
    "SUPPLIERS:",
    ...suppliers.map((supplier) => `- ${supplier.displayName} | ${supplier.countryCode} | /suppliers/${supplier.id}`),
    "RFQS:",
    ...rfqs.map((rfq) => `- ${rfq.title} | ${rfq.status} | ${rfq.quantity} ${rfq.unit} | ${rfq.currency} | /rfq/${rfq.id}`),
    "PURCHASE_ORDERS:",
    ...orders.map((order) => `- ${order.rfq?.title ?? order.id} | ${order.status} | /orders/${order.id}`),
  ];
  return { context: lines.join("\n"), citations };
}

function systemPrompt(locale: "ar" | "en"): string {
  if (locale === "en") {
    return [
      "You are Safeer, a B2B industrial sourcing assistant.",
      "Answer only from the platform data provided in the context. Never invent products, factories, prices, or statuses.",
      "If the context lacks an answer, say so and suggest creating an RFQ or refining the search.",
      "Respond in English, concisely, with bullet points and cite the provided paths.",
    ].join(" ");
  }
  return [
    "أنت سفير، مساعد مصادر صناعية B2B.",
    "أجب فقط من بيانات المنصة المرفقة في السياق. لا تختلق منتجات أو مصانع أو أسعاراً أو حالات.",
    "إذا لم يتوفر الجواب في السياق فاذكر ذلك واقترح إنشاء طلب عرض سعر أو تحسين البحث.",
    "أجب بالعربية بإيجاز، بنقاط واضحة، مع ذكر المسارات المرفقة.",
  ].join(" ");
}

async function conversationForAccount(accountId: string, conversationId: string) {
  const conversation = await prisma.aiConversation.findUnique({
    where: { id: conversationId },
    include: { messages: { orderBy: { createdAt: "asc" }, take: 40 } },
  });
  if (!conversation || conversation.accountId !== accountId) {
    throw new ApiError(404, "المحادثة غير موجودة.", "NOT_FOUND");
  }
  return conversation;
}

aiRouter.get(
  "/ai/status",
  asyncRoute(async (_req, res) => {
    res.json(aiProviderStatus());
  }),
);

aiRouter.get(
  "/ai/conversations",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const conversations = await prisma.aiConversation.findMany({
      where: { accountId: account.id },
      include: { _count: { select: { messages: true } } },
      orderBy: { updatedAt: "desc" },
      take: 50,
    });
    res.json({ conversations });
  }),
);

aiRouter.post(
  "/ai/conversations",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const input = aiConversationSchema.parse(req.body);
    if (input.organizationId) {
      const context = await requireOrgAccess(req, input.organizationId, ROLE_SETS.manageOrganization);
      assertPermission(context, "rfq.view");
    }
    const conversation = await prisma.aiConversation.create({
      data: {
        accountId: account.id,
        organizationId: input.organizationId ?? null,
        locale: input.locale ?? "ar",
        title: input.title ?? null,
        contextType: input.contextType ?? null,
        contextId: input.contextId ?? null,
      },
      include: { messages: true },
    });
    res.status(201).json({ conversation });
  }),
);

aiRouter.get(
  "/ai/conversations/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const conversation = await conversationForAccount(account.id, routeParam(req.params.id));
    res.json({ conversation });
  }),
);

aiRouter.delete(
  "/ai/conversations/:id",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    const conversation = await conversationForAccount(account.id, routeParam(req.params.id));
    await prisma.aiConversation.delete({ where: { id: conversation.id } });
    res.json({ deleted: true });
  }),
);

aiRouter.post(
  "/ai/conversations/:id/messages",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    enforceRateLimit(account.id);
    const input = aiMessageSchema.parse(req.body);
    const conversation = await conversationForAccount(account.id, routeParam(req.params.id));
    const locale = input.locale ?? (conversation.locale === "en" ? "en" : "ar");
    const question = input.content;
    await prisma.aiMessage.create({
      data: { conversationId: conversation.id, role: "user", content: question },
    });
    const { context, citations } = await buildAssistantContext({
      organizationId: conversation.organizationId,
      question,
      locale,
    });
    const history = [
      ...conversation.messages.slice(-10).map((message) => ({
        role: message.role === "model" || message.role === "assistant" ? "model" as const : "user" as const,
        content: message.content,
      })),
      { role: "user" as const, content: question },
    ];
    const startedAt = Date.now();
    try {
      const answer = await getAiProvider().generate({
        systemPrompt: systemPrompt(locale),
        context,
        history,
        locale,
        citations,
      });
      const [message] = await prisma.$transaction([
        prisma.aiMessage.create({
          data: {
            conversationId: conversation.id,
            role: "model",
            content: answer.content,
            citationsJson: citations,
            model: answer.model,
            promptTokens: answer.promptTokens,
            outputTokens: answer.outputTokens,
          },
        }),
        prisma.aiUsageLog.create({
          data: {
            accountId: account.id,
            organizationId: conversation.organizationId,
            conversationId: conversation.id,
            provider: answer.provider,
            model: answer.model,
            action: "assistant.message",
            promptTokens: answer.promptTokens,
            outputTokens: answer.outputTokens,
            totalTokens: answer.promptTokens + answer.outputTokens,
            latencyMs: Date.now() - startedAt,
            success: true,
          },
        }),
        prisma.aiConversation.update({
          where: { id: conversation.id },
          data: {
            updatedAt: new Date(),
            title: conversation.title ?? question.slice(0, 120),
            locale,
          },
        }),
      ]);
      res.status(201).json({ message, citations, provider: answer.provider, model: answer.model });
    } catch (cause) {
      await prisma.aiUsageLog.create({
        data: {
          accountId: account.id,
          organizationId: conversation.organizationId,
          conversationId: conversation.id,
          provider: getAiProvider().name,
          model: getAiProvider().model,
          action: "assistant.message",
          latencyMs: Date.now() - startedAt,
          success: false,
          errorCode: cause instanceof ApiError ? cause.code : "AI_ERROR",
        },
      });
      throw cause;
    }
  }),
);

aiRouter.post(
  "/ai/search",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    enforceRateLimit(account.id);
    const input = aiSearchSchema.parse(req.body);
    const limit = input.limit ?? 8;
    const terms = normalizedTerms(input.query);
    if (!terms.length) {
      res.json({ query: input.query, products: [], factories: [], suppliers: [], total: 0 });
      return;
    }
    const [products, factories, suppliers] = await Promise.all([
      prisma.product.findMany({
        where: { status: "ACTIVE", OR: searchFilter(terms, ["title", "description", "category", "sku"]) },
        include: { supplierOrg: { select: { id: true, displayName: true, countryCode: true } } },
        orderBy: { updatedAt: "desc" },
        take: limit,
      }),
      prisma.factory.findMany({
        where: {
          verificationStatus: { not: "REJECTED" },
          OR: searchFilter(terms, ["name", "nameEn", "description", "city"]),
        },
        include: { organization: { select: { id: true, displayName: true } } },
        orderBy: [{ ratingAvg: "desc" }, { createdAt: "desc" }],
        take: limit,
      }),
      prisma.organization.findMany({
        where: {
          status: "ACTIVE",
          type: "SUPPLIER",
          OR: searchFilter(terms, ["displayName", "legalName", "countryCode"]),
        },
        select: { id: true, displayName: true, legalName: true, countryCode: true, accountType: true },
        take: limit,
      }),
    ]);
    await prisma.aiUsageLog.create({
      data: {
        accountId: account.id,
        provider: "platform",
        model: "keyword-search-v1",
        action: "search",
        totalTokens: 0,
        success: true,
      },
    });
    res.json({
      query: input.query,
      products,
      factories,
      suppliers,
      total: products.length + factories.length + suppliers.length,
    });
  }),
);

aiRouter.get(
  "/ai/recommendations/factories",
  asyncRoute(async (req, res) => {
    const account = requireAccount(req);
    enforceRateLimit(account.id);
    const query = factoryRecommendationQuerySchema.parse(req.query);
    const limit = query.limit ?? 5;
    const factories = await prisma.factory.findMany({
      where: {
        verificationStatus: { not: "REJECTED" },
        ...(query.countryCode ? { countryCode: query.countryCode } : {}),
        ...(query.privateLabel === "true" ? { privateLabelSupported: true } : {}),
      },
      include: { organization: { select: { id: true, displayName: true, countryCode: true } } },
      take: 60,
    });
    const capability = query.capability?.toLowerCase();
    const scored = factories
      .map((factory) => {
        let score = 20;
        const reasons: string[] = [];
        if (factory.verificationStatus === "APPROVED" || factory.verificationStatus === "AUDITED_SUPPLIER") {
          score += 30;
          reasons.push("مصنع موثّق");
        } else if (factory.verificationStatus !== "REJECTED") {
          score += 10;
        }
        if (query.countryCode && factory.countryCode === query.countryCode) {
          score += 15;
          reasons.push("في الدولة المطلوبة");
        }
        if (query.industryId && factory.industries.includes(query.industryId)) {
          score += 15;
          reasons.push("قطاع مطابق");
        }
        if (capability) {
          const capabilities = JSON.stringify(factory.capabilities ?? "").toLowerCase();
          if (capabilities.includes(capability)) {
            score += 12;
            reasons.push("قدرة تصنيعية مطابقة");
          }
        }
        if (query.privateLabel === "true" && factory.privateLabelSupported) {
          score += 10;
          reasons.push("يدعم العلامة الخاصة");
        }
        score += Math.min(10, Math.round(Number(factory.ratingAvg) * 2));
        if (factory.leadTimeDays && factory.leadTimeDays <= 30) {
          score += 4;
          reasons.push("مدة توريد قصيرة");
        }
        return { factory, score, reasons };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
    await prisma.aiUsageLog.create({
      data: {
        accountId: account.id,
        provider: "platform",
        model: "factory-ranking-v1",
        action: "recommendation",
        totalTokens: 0,
        success: true,
      },
    });
    res.json({ recommendations: scored });
  }),
);
