import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { after, before, describe, it } from "node:test";
import dotenv from "dotenv";
import type { PrismaClient } from "@prisma/client";

dotenv.config();

const explicitTestUrl = process.env.API_TEST_DATABASE_URL?.trim();
if (explicitTestUrl) {
  process.env.DATABASE_URL = explicitTestUrl;
}
process.env.NODE_ENV = "test";
process.env.LOG_REQUESTS = "false";
process.env.RATE_LIMIT_MAX = "1000";
process.env.AUTH_RATE_LIMIT_MAX = "1000";
process.env.STORAGE_MODE = process.env.STORAGE_MODE ?? "none";

const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
const password = "Passw0rd!123";
const testStartedAt = new Date();

interface SessionResponse {
  token: string;
  refreshToken: string;
  account: { id: string; email: string };
  organization: { id: string; type: "BUYER" | "SUPPLIER" };
}

interface Account {
  token: string;
  refreshToken: string;
  accountId: string;
  organizationId: string;
  email: string;
}

interface ApiResponse<T> {
  status: number;
  data: T;
}

let baseUrl = "";
let server: Server | undefined;
let prisma: PrismaClient | undefined;
const accountIds: string[] = [];
const organizationIds: string[] = [];
let cleanupIndustryId = "";
let cleanupSchemaVersionId = "";

async function api<T = unknown>(
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  if (options.token) {
    headers.authorization = `Bearer ${options.token}`;
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  const data = text ? (JSON.parse(text) as T) : (null as T);
  return { status: response.status, data };
}

async function register(
  accountType: "BUYER" | "SUPPLIER",
  label: string,
  registrationKind?: string,
): Promise<Account> {
  const email = `api-test-${suffix}-${label}@example.com`;
  const response = await api<SessionResponse>("POST", "/auth/register", {
    body: {
      fullName: `API ${label}`,
      companyName: `API ${label} Co`,
      email,
      password,
      accountType,
      ...(registrationKind ? { registrationKind } : {}),
    },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const account = response.data;
  accountIds.push(account.account.id);
  organizationIds.push(account.organization.id);
  return {
    token: account.token,
    refreshToken: account.refreshToken,
    accountId: account.account.id,
    organizationId: account.organization.id,
    email,
  };
}

function requirePrisma(): PrismaClient {
  assert.ok(prisma, "Prisma client was not initialized");
  return prisma;
}

before(async () => {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (!explicitTestUrl) {
    let databaseName = "";
    try {
      databaseName = new URL(databaseUrl).pathname.replace(/^\/+/, "");
    } catch {
      databaseName = "";
    }
    assert.match(
      databaseName,
      /test/i,
      "Refusing to run API tests against a non-test database. Set API_TEST_DATABASE_URL.",
    );
  }

  const [{ createApp }, db] = await Promise.all([
    import("./index.js"),
    import("./db.js"),
  ]);
  prisma = db.prisma;
  await prisma.$queryRaw`SELECT 1`;

  const app = createApp();
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object", "Server did not bind a port");
  baseUrl = `http://127.0.0.1:${address.port}/api`;
});

after(async () => {
  try {
    if (prisma) {
      await prisma.outboxEvent.deleteMany({ where: { createdAt: { gte: testStartedAt } } });
    }
    if (prisma && organizationIds.length > 0) {
      const orgFilter = { in: organizationIds };
      const escrowFilter = {
        OR: [{ buyerOrgId: orgFilter }, { supplierOrgId: orgFilter }],
      };
      await prisma.escrowLedgerEntry.deleteMany({
        where: { hold: escrowFilter },
      });
      await prisma.escrowCondition.deleteMany({
        where: { hold: escrowFilter },
      });
      await prisma.escrowHold.deleteMany({ where: escrowFilter });
      await prisma.purchaseOrder.deleteMany({
        where: { OR: [{ buyerOrgId: orgFilter }, { supplierOrgId: orgFilter }] },
      });
      await prisma.quote.deleteMany({ where: { supplierOrgId: orgFilter } });
      await prisma.rfqInvitation.deleteMany({ where: { supplierOrgId: orgFilter } });
      await prisma.rfqAttachment.deleteMany({ where: { organizationId: orgFilter } });
      await prisma.rfq.deleteMany({ where: { buyerOrgId: orgFilter } });
      await prisma.product.deleteMany({ where: { supplierOrgId: orgFilter } });
      await prisma.inspectionReport.deleteMany({ where: { organizationId: orgFilter } });
      await prisma.supplierProfile.deleteMany({ where: { organizationId: orgFilter } });
      await prisma.accountVerificationDocument.deleteMany({ where: { organizationId: orgFilter } });
      await prisma.accountVerification.deleteMany({ where: { organizationId: orgFilter } });
      await prisma.membership.deleteMany({ where: { organizationId: orgFilter } });
      await prisma.organization.deleteMany({ where: { id: orgFilter } });
    }
    if (prisma && cleanupSchemaVersionId) {
      await prisma.industrySchemaVersion.deleteMany({ where: { id: cleanupSchemaVersionId } });
    }
    if (prisma && cleanupIndustryId) {
      await prisma.industry.deleteMany({ where: { id: cleanupIndustryId } });
    }
    if (prisma && accountIds.length > 0) {
      await prisma.refreshToken.deleteMany({ where: { accountId: { in: accountIds } } });
      await prisma.platformAccount.deleteMany({ where: { id: { in: accountIds } } });
    }
  } finally {
    if (prisma) {
      await prisma.$disconnect();
    }
    if (server) {
      server.close();
    }
  }
});

describe("API integration", () => {
  let buyerA: Account;
  let buyerB: Account;
  let supplierA: Account;
  let supplierB: Account;
  let admin: Account;
  let industryId = "";
  let schemaVersionId = "";
  let rfqId = "";
  let quoteId = "";
  let productId = "";
  let purchaseOrderId = "";

  it("reports database readiness from the health endpoint", async () => {
    const response = await api<{ status: string; database: string }>("GET", "/health");
    assert.equal(response.status, 200);
    assert.equal(response.data.database, "ok");
  });

  it("rejects unauthenticated access to protected routes", async () => {
    const response = await api("GET", "/rfqs");
    assert.equal(response.status, 401);
  });

  it("registers buyer and supplier accounts with isolated organizations", async () => {
    buyerA = await register("BUYER", "buyer-a");
    buyerB = await register("BUYER", "buyer-b");
    supplierA = await register("SUPPLIER", "supplier-a");
    supplierB = await register("SUPPLIER", "supplier-b");
    admin = await register("BUYER", "admin");
    assert.notEqual(buyerA.organizationId, buyerB.organizationId);
    assert.notEqual(supplierA.organizationId, supplierB.organizationId);
  });

  it("rotates refresh tokens once and revokes the session on logout", async () => {
    const first = await api<{ token: string; refreshToken: string }>(
      "POST",
      "/auth/refresh",
      { body: { refreshToken: buyerB.refreshToken } },
    );
    assert.equal(first.status, 200);
    assert.notEqual(first.data.refreshToken, buyerB.refreshToken);

    const replay = await api("POST", "/auth/refresh", {
      body: { refreshToken: buyerB.refreshToken },
    });
    assert.equal(replay.status, 401);

    const logout = await api("POST", "/auth/logout", {
      body: { refreshToken: first.data.refreshToken },
    });
    assert.equal(logout.status, 200);

    const afterLogout = await api("POST", "/auth/refresh", {
      body: { refreshToken: first.data.refreshToken },
    });
    assert.equal(afterLogout.status, 401);
  });

  it("promotes the admin account and approves supplier profiles", async () => {
    const db = requirePrisma();
    await db.platformAccount.update({
      where: { id: admin.accountId },
      data: { isPlatformAdmin: true },
    });

    for (const supplier of [supplierA, supplierB]) {
      const profile = await api("PUT", `/organizations/${supplier.organizationId}/supplier-profile`, {
        token: supplier.token,
        body: { capabilities: { categories: ["test"] }, minOrderQuantity: 10, leadTimeDays: 7 },
      });
      assert.equal(profile.status, 200, JSON.stringify(profile.data));
      const approval = await api("PATCH", `/admin/organizations/${supplier.organizationId}/verification`, {
        token: admin.token,
        body: { status: "APPROVED" },
      });
      assert.equal(approval.status, 200, JSON.stringify(approval.data));
    }
  });

  it("blocks demoting, deactivating, or removing the last active owner", async () => {
    const db = requirePrisma();
    const membership = await db.membership.findUnique({
      where: {
        organizationId_accountId: {
          organizationId: buyerA.organizationId,
          accountId: buyerA.accountId,
        },
      },
      select: { id: true },
    });
    assert.ok(membership);

    const demote = await api("PATCH", `/admin/memberships/${membership.id}/role`, {
      token: admin.token,
      body: { role: "ADMIN" },
    });
    assert.equal(demote.status, 409, JSON.stringify(demote.data));

    const deactivate = await api("PATCH", `/admin/memberships/${membership.id}/status`, {
      token: admin.token,
      body: { status: "INACTIVE" },
    });
    assert.equal(deactivate.status, 409, JSON.stringify(deactivate.data));

    const remove = await api("DELETE", `/admin/memberships/${membership.id}`, {
      token: admin.token,
    });
    assert.equal(remove.status, 409, JSON.stringify(remove.data));

    const selfDemote = await api(
      "PATCH",
      `/organizations/${buyerA.organizationId}/members/${buyerA.accountId}`,
      { token: buyerA.token, body: { role: "ADMIN" } },
    );
    assert.equal(selfDemote.status, 409, JSON.stringify(selfDemote.data));

    const selfDeactivate = await api(
      "PATCH",
      `/organizations/${buyerA.organizationId}/members/${buyerA.accountId}`,
      { token: buyerA.token, body: { status: "INACTIVE" } },
    );
    assert.equal(selfDeactivate.status, 409, JSON.stringify(selfDeactivate.data));
  });

  it("publishes an industry schema and creates an RFQ", async () => {
    const db = requirePrisma();
    const industry = await db.industry.create({
      data: { code: `api-test-${suffix}`.slice(0, 40), nameAr: "اختبار التكامل" },
    });
    industryId = industry.id;
    cleanupIndustryId = industry.id;
    const schemaVersion = await db.industrySchemaVersion.create({
      data: {
        industryId: industry.id,
        version: 1,
        status: "PUBLISHED",
        publishedAt: new Date(),
        schemaJson: {
          type: "object",
          required: ["color"],
          properties: { color: { type: "string" } },
        },
      },
    });
    schemaVersionId = schemaVersion.id;
    cleanupSchemaVersionId = schemaVersion.id;

    const response = await api<{ rfq: { id: string } }>("POST", "/rfqs", {
      token: buyerA.token,
      body: {
        buyerOrgId: buyerA.organizationId,
        industryId,
        schemaVersionId,
        title: "RFQ integration test",
        category: "test",
        quantity: 100,
        unit: "pcs",
        currency: "SAR",
        destination: "Riyadh",
        requirements: { color: "red" },
      },
    });
    assert.equal(response.status, 201, JSON.stringify(response.data));
    rfqId = response.data.rfq.id;
  });

  it("hides non-active products from unrelated accounts", async () => {
    const created = await api<{ product: { id: string; status: string } }>("POST", "/products", {
      token: supplierA.token,
      body: {
        supplierOrgId: supplierA.organizationId,
        industryId,
        title: "Draft product",
        description: "Not yet published",
        category: "test",
        specifications: { material: "cotton" },
        unit: "pcs",
        currency: "SAR",
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    productId = created.data.product.id;
    assert.equal(created.data.product.status, "DRAFT");

    for (const account of [buyerB, supplierB]) {
      const hidden = await api("GET", `/products/${productId}`, { token: account.token });
      assert.equal(hidden.status, 403);
    }

    const ownerView = await api("GET", `/products/${productId}`, { token: supplierA.token });
    assert.equal(ownerView.status, 200);

    const adminView = await api("GET", `/products/${productId}`, { token: admin.token });
    assert.equal(adminView.status, 200);

    const activate = await api("POST", `/products/${productId}/status`, {
      token: supplierA.token,
      body: { status: "ACTIVE" },
    });
    assert.equal(activate.status, 200, JSON.stringify(activate.data));

    const publicView = await api("GET", `/products/${productId}`, { token: buyerB.token });
    assert.equal(publicView.status, 200);
  });

  it("hides draft inspection reports from unrelated accounts", async () => {
    const created = await api<{ report: { id: string } }>("POST", "/inspection-reports", {
      token: supplierA.token,
      body: {
        organizationId: supplierA.organizationId,
        kind: "DOCUMENT",
        issuer: "API Test",
        objectKey: `${supplierA.organizationId}/reports/test.pdf`,
        checksum: "abcdef12",
        mimeType: "application/pdf",
        sizeBytes: 1024,
        scope: "Draft report",
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const reportId = created.data.report.id;

    for (const account of [buyerA, buyerB, supplierB]) {
      const hidden = await api("GET", `/inspection-reports/${reportId}`, {
        token: account.token,
      });
      assert.equal(hidden.status, 403);
    }

    const ownerView = await api("GET", `/inspection-reports/${reportId}`, {
      token: supplierA.token,
    });
    assert.equal(ownerView.status, 200);

    const adminView = await api("GET", `/inspection-reports/${reportId}`, {
      token: admin.token,
    });
    assert.equal(adminView.status, 200);
  });

  it("prevents another buyer from reading or awarding the RFQ", async () => {
    const read = await api("GET", `/rfqs/${rfqId}`, { token: buyerB.token });
    assert.equal(read.status, 403);

    const publish = await api("POST", `/rfqs/${rfqId}/status`, {
      token: buyerA.token,
      body: { status: "PUBLISHED" },
    });
    assert.equal(publish.status, 200, JSON.stringify(publish.data));

    const award = await api("POST", `/rfqs/${rfqId}/award`, {
      token: buyerB.token,
      body: { quoteId: randomUUID() },
    });
    assert.equal(award.status, 403);
  });

  it("only allows invited, approved suppliers to submit a quote", async () => {
    const invite = await api("POST", `/rfqs/${rfqId}/invitations`, {
      token: buyerA.token,
      body: { supplierOrgIds: [supplierA.organizationId] },
    });
    assert.equal(invite.status, 201, JSON.stringify(invite.data));

    const quoteBody = {
      rfqId,
      supplierOrgId: supplierB.organizationId,
      revision: 1,
      currency: "SAR",
      leadTimeDays: 14,
      validUntil: new Date(Date.now() + 86_400_000).toISOString(),
      lines: [{ name: "Widget", quantity: 100, unitPriceCents: 500 }],
    };

    const notInvited = await api("POST", "/quotes", {
      token: supplierB.token,
      body: quoteBody,
    });
    assert.equal(notInvited.status, 403);
    assert.equal((notInvited.data as { code?: string }).code, "NOT_INVITED");

    const accepted = await api<{ quote: { id: string } }>("POST", "/quotes", {
      token: supplierA.token,
      body: { ...quoteBody, supplierOrgId: supplierA.organizationId },
    });
    assert.equal(accepted.status, 201, JSON.stringify(accepted.data));
    quoteId = accepted.data.quote.id;
  });

  it("accepts a supplier revision and supersedes the previous quote", async () => {
    const firstQuoteId = quoteId;
    const revised = await api<{ quote: { id: string; revision: number } }>(
      "POST",
      "/quotes",
      {
        token: supplierA.token,
        body: {
          rfqId,
          supplierOrgId: supplierA.organizationId,
          revision: 2,
          currency: "SAR",
          leadTimeDays: 12,
          validUntil: new Date(Date.now() + 2 * 86_400_000).toISOString(),
          notes: "Revised delivery",
          lines: [{ name: "Widget", quantity: 100, unitPriceCents: 450 }],
        },
      },
    );
    assert.equal(revised.status, 201, JSON.stringify(revised.data));
    assert.equal(revised.data.quote.revision, 2);
    quoteId = revised.data.quote.id;

    const previous = await api<{ quote: { status: string } }>(
      "GET",
      `/quotes/${firstQuoteId}`,
      { token: supplierA.token },
    );
    assert.equal(previous.status, 200, JSON.stringify(previous.data));
    assert.equal(previous.data.quote.status, "SUPERSEDED");
  });

  it("blocks cross-organization access to the quote", async () => {
    const read = await api("GET", `/quotes/${quoteId}`, { token: supplierB.token });
    assert.equal(read.status, 403);

    const withdraw = await api("POST", `/quotes/${quoteId}/status`, {
      token: buyerA.token,
      body: { status: "WITHDRAWN" },
    });
    assert.equal(withdraw.status, 403);
  });

  it("awards the quote once and closes the RFQ", async () => {
    const awarded = await api<{ purchaseOrder: { id: string } }>(
      "POST",
      `/rfqs/${rfqId}/award`,
      { token: buyerA.token, body: { quoteId } },
    );
    assert.equal(awarded.status, 201, JSON.stringify(awarded.data));
    purchaseOrderId = awarded.data.purchaseOrder.id;

    const rfqResponse = await api<{ rfq: { status: string } }>("GET", `/rfqs/${rfqId}`, {
      token: buyerA.token,
    });
    assert.equal(rfqResponse.status, 200);
    assert.equal(rfqResponse.data.rfq.status, "CLOSED");

    const secondAward = await api("POST", `/rfqs/${rfqId}/award`, {
      token: buyerA.token,
      body: { quoteId },
    });
    assert.equal(secondAward.status, 409);

    const withdrawAwarded = await api<{ code?: string }>(
      "POST",
      `/quotes/${quoteId}/status`,
      { token: supplierA.token, body: { status: "WITHDRAWN" } },
    );
    assert.equal(withdrawAwarded.status, 409);
    assert.equal(withdrawAwarded.data.code, "QUOTE_LOCKED");

    const reopen = await api("POST", `/rfqs/${rfqId}/status`, {
      token: buyerA.token,
      body: { status: "PUBLISHED" },
    });
    assert.equal(reopen.status, 409);
  });

  it("restricts purchase-order shipments and escrow to the parties", async () => {
    for (const path of ["shipments", "escrow"]) {
      for (const outsider of [buyerB, supplierB]) {
        const denied = await api("GET", `/purchase-orders/${purchaseOrderId}/${path}`, {
          token: outsider.token,
        });
        assert.equal(denied.status, 403);
      }
      for (const party of [buyerA, supplierA]) {
        const allowed = await api("GET", `/purchase-orders/${purchaseOrderId}/${path}`, {
          token: party.token,
        });
        assert.equal(allowed.status, 200);
      }
    }
  });

  it("only lets the buyer mark escrow conditions as met", async () => {
    const created = await api<{
      hold: { id: string; conditions: { id: string }[] };
    }>("POST", `/purchase-orders/${purchaseOrderId}/escrow`, {
      token: buyerA.token,
      body: {
        amountCents: 100_000,
        currency: "SAR",
        idempotencyKey: `escrow-test-${suffix}`,
        conditions: [
          {
            kind: "SAMPLE_APPROVED",
            title: "Sample approval",
            percentage: 100,
          },
        ],
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));

    const conditionId = created.data.hold.conditions[0].id;
    const denied = await api("POST", `/escrow/${created.data.hold.id}/conditions/${conditionId}/met`, {
      token: supplierA.token,
      body: { idempotencyKey: `condition-denied-${suffix}` },
    });
    assert.equal(denied.status, 403);

    const accepted = await api("POST", `/escrow/${created.data.hold.id}/conditions/${conditionId}/met`, {
      token: buyerA.token,
      body: { idempotencyKey: `condition-met-${suffix}` },
    });
    assert.equal(accepted.status, 200, JSON.stringify(accepted.data));
  });

  it("scopes upload signing to the organization and reports missing storage", async () => {
    const config = await api<{ mode: string; configured: boolean }>("GET", "/uploads/config", {
      token: supplierA.token,
    });
    assert.equal(config.status, 200);
    assert.equal(config.data.mode, "none");
    assert.equal(config.data.configured, false);

    const denied = await api("POST", "/uploads/presign", {
      token: buyerB.token,
      body: {
        organizationId: supplierA.organizationId,
        purpose: "rfq-attachments",
        fileName: "spec.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      },
    });
    assert.equal(denied.status, 403);

    const invalid = await api("POST", "/uploads/presign", {
      token: buyerA.token,
      body: {
        organizationId: buyerA.organizationId,
        purpose: "unknown",
        fileName: "spec.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      },
    });
    assert.equal(invalid.status, 400);

    const blockedMime = await api("POST", "/uploads/presign", {
      token: buyerA.token,
      body: {
        organizationId: buyerA.organizationId,
        purpose: "rfq-attachments",
        fileName: "spec.pdf",
        mimeType: "text/html",
        sizeBytes: 1024,
      },
    });
    assert.equal(blockedMime.status, 400);

    const blockedExtension = await api("POST", "/uploads/presign", {
      token: buyerA.token,
      body: {
        organizationId: buyerA.organizationId,
        purpose: "rfq-attachments",
        fileName: "payload.exe",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      },
    });
    assert.equal(blockedExtension.status, 400);

    const missingStorage = await api<{ code: string }>("POST", "/uploads/presign", {
      token: buyerA.token,
      body: {
        organizationId: buyerA.organizationId,
        purpose: "rfq-attachments",
        fileName: "spec.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      },
    });
    assert.equal(missingStorage.status, 503);
    assert.equal(missingStorage.data.code, "STORAGE_NOT_CONFIGURED");
  });

  it("completes account verification after registration and activates the approved factory", async () => {
    const factoryAccount = await register("SUPPLIER", "verification-factory", "FACTORY");
    const orgId = factoryAccount.organizationId;

    const initial = await api<{
      kind: string;
      schema: { fields: unknown[]; documents: unknown[] };
      storageConfigured: boolean;
    }>("GET", "/verification", { token: factoryAccount.token });
    assert.equal(initial.status, 200, JSON.stringify(initial.data));
    assert.equal(initial.data.kind, "FACTORY");
    assert.ok(initial.data.schema.fields.length > 12);
    assert.equal(initial.data.storageConfigured, false);

    const draft = await api<{ verification: { status: string; completeness: number } }>(
      "PUT",
      "/verification/draft",
      {
        token: factoryAccount.token,
        body: { organizationId: orgId, data: { legalName: "مصنع الاختبار", city: "الرياض" } },
      },
    );
    assert.equal(draft.status, 200, JSON.stringify(draft.data));
    assert.equal(draft.data.verification.status, "DRAFT");
    assert.ok(draft.data.verification.completeness > 0);

    const invalidDoc = await api("POST", "/verification/documents", {
      token: factoryAccount.token,
      body: {
        organizationId: orgId,
        kind: "PROFESSIONAL_LICENSE",
        title: "invalid.pdf",
        objectKey: `${orgId}/account-verification/invalid.pdf`,
        checksum: "sha256:1234567890abcdef",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      },
    });
    assert.equal(invalidDoc.status, 400);

    const document = await api("POST", "/verification/documents", {
      token: factoryAccount.token,
      body: {
        organizationId: orgId,
        kind: "COMMERCIAL_REGISTER",
        title: "commercial-register.pdf",
        objectKey: `${orgId}/account-verification/commercial-register.pdf`,
        checksum: "sha256:1234567890abcdef",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      },
    });
    assert.equal(document.status, 201, JSON.stringify(document.data));

    const incompleteSubmit = await api("POST", "/verification/submit", {
      token: factoryAccount.token,
      body: { organizationId: orgId, data: { legalName: "ناقص" } },
    });
    assert.equal(incompleteSubmit.status, 400);

    const fullData = {
      legalName: "مصنع الاختبار المتقدم",
      commercialRegistrationNumber: "CR-TEST-001",
      taxNumber: "VA-TEST-001",
      countryCode: "sa",
      city: "الرياض",
      address: "طريق الملك فهد، مبنى 12",
      establishedYear: 2016,
      employeeCount: 80,
      industrySector: "FOOD",
      mainProducts: "منتجات ألبان",
      industrialLicenseNumber: "IND-TEST-001",
      floorAreaSqm: 2400,
      productionLines: 2,
      workerCount: 60,
      annualCapacity: "5000 طن",
      contactPersonName: "أحمد العتيبي",
      contactPersonRole: "مدير الامتثال",
      contactPhone: "+966501234567",
      declarationAccepted: true,
    };
    const submitted = await api<{
      verification: { id: string; status: string; completeness: number };
      missingDocuments: string[];
    }>("POST", "/verification/submit", {
      token: factoryAccount.token,
      body: { organizationId: orgId, data: fullData },
    });
    assert.equal(submitted.status, 201, JSON.stringify(submitted.data));
    assert.equal(submitted.data.verification.status, "SUBMITTED");
    // All required fields are present, but 2 of 3 required documents are still missing.
    assert.equal(submitted.data.verification.completeness, 83);
    assert.deepEqual(submitted.data.missingDocuments, ["TAX_CERTIFICATE", "INDUSTRIAL_LICENSE"]);

    const locked = await api("PUT", "/verification/draft", {
      token: factoryAccount.token,
      body: { organizationId: orgId, data: fullData },
    });
    assert.equal(locked.status, 409);

    const forbidden = await api("GET", "/admin/verifications", { token: factoryAccount.token });
    assert.equal(forbidden.status, 403);

    const queue = await api<{ total: number; verifications: { id: string }[] }>(
      "GET",
      "/admin/verifications?status=SUBMITTED",
      { token: admin.token },
    );
    assert.equal(queue.status, 200, JSON.stringify(queue.data));
    const item = queue.data.verifications.find(
      (entry) => entry.id === submitted.data.verification.id,
    );
    assert.ok(item, "submitted verification should appear in admin queue");

    const inReview = await api(
      "PATCH",
      `/admin/verifications/${submitted.data.verification.id}`,
      { token: admin.token, body: { status: "IN_REVIEW" } },
    );
    assert.equal(inReview.status, 200, JSON.stringify(inReview.data));

    const approved = await api(
      "PATCH",
      `/admin/verifications/${submitted.data.verification.id}`,
      { token: admin.token, body: { status: "APPROVED", decisionNotes: "مطابق" } },
    );
    assert.equal(approved.status, 200, JSON.stringify(approved.data));

    const supplierProfile = await prisma!.supplierProfile.findUnique({
      where: { organizationId: orgId },
    });
    assert.equal(supplierProfile?.verificationStatus, "APPROVED");
    const factory = await prisma!.factory.findFirst({ where: { organizationId: orgId } });
    assert.ok(factory, "approval should create the factory record");
    assert.equal(factory?.verificationStatus, "APPROVED");
    const factoryDocs = await prisma!.factoryDocument.count({ where: { factoryId: factory!.id } });
    assert.equal(factoryDocs, 1);
  });

  it("publishes outbox events into notifications and email delivery", async () => {
    const { runOutboxOnce } = await import("./services/outbox.js");
    const result = await runOutboxOnce({ limit: 500 });
    assert.ok(result.processed > 0, JSON.stringify(result));
    assert.equal(result.failed, 0, JSON.stringify(result));
    assert.equal(result.published, result.processed);

    const pending = await prisma!.outboxEvent.count({
      where: { publishedAt: null, attempts: { lt: 8 } },
    });
    assert.equal(pending, 0);

    const notifications = await prisma!.notification.count({
      where: { accountId: { in: accountIds } },
    });
    assert.ok(notifications > 0);
  });

  it("runs the outbox cron endpoint when no secret is configured in test", async () => {
    const response = await api<{ processed: number }>("GET", "/cron/outbox");
    assert.equal(response.status, 200, JSON.stringify(response.data));
    assert.equal(response.data.processed, 0);
  });
});
