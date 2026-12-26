import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requirePlatformAdmin, type AccessContext, type AuthAccount } from "./auth.js";
import {
  assertPermission,
  assertRole,
  effectivePermissions,
  hasPermission,
  hasRole,
  highestRole,
  PERMISSION_KEYS,
  permissionsForRole,
  ROLE_SETS,
} from "./domain/permissions.js";
import { validateRequirements } from "./domain/rules.js";
import {
  BUSINESS_ORDER_TRANSITIONS,
  ESCROW_CONDITION_TRANSITIONS,
  ESCROW_HOLD_TRANSITIONS,
  INSPECTION_REPORT_TRANSITIONS,
  MANUFACTURING_PROJECT_TRANSITIONS,
  MESSAGE_THREAD_TRANSITIONS,
  MILESTONE_TRANSITIONS,
  PRODUCT_TRANSITIONS,
  QUALITY_INSPECTION_TRANSITIONS,
  QUOTE_TRANSITIONS,
  RFQ_TRANSITIONS,
  SAMPLE_TRANSITIONS,
  SHIPMENT_TRANSITIONS,
  assertTransition,
} from "./domain/transitions.js";
import { ApiError } from "./http.js";
import {
  adminCreateAccountSchema,
  aiConversationSchema,
  aiMessageSchema,
  aiSearchSchema,
  factoryRecommendationQuerySchema,
  certificateStatusSchema,
  createEscrowSchema,
  createFactoryDocumentSchema,
  createFactorySchema,
  createQuoteSchema,
  createEntrepreneurResourceSchema,
  createMarketObservatorySchema,
  createBusinessOrderSchema,
  createFinancialServiceSchema,
  createManufacturingProjectSchema,
  createPaymentIntentSchema,
  financialServiceRequestSchema,
  logisticsProviderSchema,
  loyaltyEarnSchema,
  loyaltyRedeemSchema,
  createQualityInspectionSchema,
  createReviewSchema,
  manufacturingProjectQuerySchema,
  manufacturingStatusSchema,
  qualityInspectionDecisionSchema,
  qualityInspectionQuerySchema,
  updateManufacturingProjectSchema,
  createRfqAttachmentSchema,
  createShipmentSchema,
  escrowReleaseSchema,
  factoryQuerySchema,
  entrepreneurPlanSchema,
  factoryVerificationDecisionSchema,
  marketObservatoryQuerySchema,
  inspectionStatusSchema,
  membershipStatusSchema,
  messageThreadStatusSchema,
  registerSchema,
  registrationAccountKindSchema,
  resolveRegistrationAccount,
  replaceWholesaleTiersSchema,
  wholesaleAccountApplicationSchema,
  wholesaleAccountDecisionSchema,
  wholesaleAccountQuerySchema,
  wholesaleProductQuerySchema,
  sendMessageSchema,
  shipmentEventSchema,
  updateEntrepreneurPlanSchema,
  updateFactorySchema,
} from "./validation.js";

function context(role: AccessContext["role"], isPlatformAdmin = false): AccessContext {
  return {
    organizationId: "org",
    role,
    isPlatformAdmin,
    organization: {
      id: "org",
      type: "BUYER",
      status: "ACTIVE",
      legalName: "Org",
      displayName: "Org",
      countryCode: "SA",
    },
  };
}

describe("status transitions", () => {
  it("allows publishing a draft RFQ", () => {
    assert.doesNotThrow(() =>
      assertTransition(RFQ_TRANSITIONS, "DRAFT", "PUBLISHED", "RFQ"),
    );
  });

  it("rejects reopening a closed RFQ", () => {
    assert.throws(
      () => assertTransition(RFQ_TRANSITIONS, "CLOSED", "PUBLISHED", "RFQ"),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    );
  });

  it("allows superseding a submitted quote", () => {
    assert.doesNotThrow(() =>
      assertTransition(QUOTE_TRANSITIONS, "SUBMITTED", "SUPERSEDED", "quote"),
    );
  });

  it("freezes awarded quotes", () => {
    assert.doesNotThrow(() =>
      assertTransition(QUOTE_TRANSITIONS, "SUBMITTED", "AWARDED", "quote"),
    );
    assert.throws(() =>
      assertTransition(QUOTE_TRANSITIONS, "AWARDED", "WITHDRAWN", "quote"),
    );
  });

  it("allows shipping a prepared sample but not approving it directly", () => {
    assert.doesNotThrow(() =>
      assertTransition(SAMPLE_TRANSITIONS, "IN_PREPARATION", "SHIPPED", "sample"),
    );
    assert.throws(() =>
      assertTransition(SAMPLE_TRANSITIONS, "IN_PREPARATION", "APPROVED", "sample"),
    );
  });

  it("blocks done milestones from changing status", () => {
    assert.throws(() =>
      assertTransition(MILESTONE_TRANSITIONS, "DONE", "ACTIVE", "milestone"),
    );
  });
});

describe("role checks", () => {
  it("grants members limited access", () => {
    assert.equal(hasRole(context("MEMBER"), ROLE_SETS.createRfq), true);
    assert.equal(hasRole(context("MEMBER"), ROLE_SETS.awardQuote), false);
    assert.throws(() => assertRole(context("MEMBER"), ROLE_SETS.awardQuote));
  });

  it("grants admins full access", () => {
    assert.equal(hasRole(context("OWNER"), ROLE_SETS.verifySupplier), true);
    assert.equal(hasRole(context("MEMBER", true), ROLE_SETS.verifySupplier), true);
  });
});

describe("permission matrix", () => {
  it("grants platform admins every catalog permission", () => {
    for (const permission of PERMISSION_KEYS) {
      assert.equal(hasPermission(context("MEMBER", true), permission), true);
    }
  });

  it("keeps award and verification away from members", () => {
    assert.equal(hasPermission(context("MEMBER"), "rfq.create"), true);
    assert.equal(hasPermission(context("MEMBER"), "rfq.award"), false);
    assert.equal(hasPermission(context("MEMBER"), "supplier.verification.review"), false);
    assert.throws(() => assertPermission(context("MEMBER"), "rfq.award"));
  });

  it("lets quality roles manage evidence but not create RFQs", () => {
    assert.equal(hasPermission(context("QUALITY"), "evidence.upload"), true);
    assert.equal(hasPermission(context("QUALITY"), "milestone.manage"), true);
    assert.equal(hasPermission(context("QUALITY"), "rfq.create"), false);
  });

  it("resolves the highest role across memberships", () => {
    assert.equal(highestRole(["MEMBER", "OWNER", "QUALITY"]), "OWNER");
    assert.equal(permissionsForRole("PLATFORM_ADMIN").length, PERMISSION_KEYS.length);
  });
});

describe("requirements validation", () => {
  const schema = {
    required: ["material"],
    properties: {
      material: { type: "string" },
      quantity: { type: "integer" },
    },
    sections: [
      {
        key: "certificates",
        required: ["iso"],
        properties: { iso: { type: "boolean" } },
      },
    ],
  };

  it("accepts payloads matching the schema", () => {
    assert.doesNotThrow(() =>
      validateRequirements(schema, {
        material: "steel",
        quantity: 10,
        certificates: { iso: true },
      }),
    );
  });

  it("rejects missing required fields", () => {
    assert.throws(
      () => validateRequirements(schema, { quantity: 10 }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    );
  });

  it("rejects wrong field types", () => {
    assert.throws(() =>
      validateRequirements(schema, { material: "steel", quantity: "many" }),
    );
  });

  it("validates nested sections", () => {
    assert.throws(() =>
      validateRequirements(schema, {
        material: "steel",
        certificates: { iso: "yes" },
      }),
    );
  });
});

describe("request validation", () => {
  it("normalizes lowercase account types from the mobile client", () => {
    const parsed = registerSchema.parse({
      name: "Test User",
      companyName: "Test Co",
      email: "Test@Example.com",
      password: "StrongPass123!",
      accountType: "buyer",
    });
    assert.equal(parsed.accountType, "BUYER");
    assert.equal(parsed.email, "test@example.com");
  });

  it("maps merchant to supplier", () => {
    const parsed = registerSchema.parse({
      fullName: "Test User",
      companyName: "Test Co",
      email: "test@example.com",
      password: "StrongPass123!",
      role: "merchant",
    });
    assert.equal(parsed.accountType, "SUPPLIER");
  });

  it("accepts and normalizes registration contact details and matching password confirmation", () => {
    const parsed = registerSchema.parse({
      fullName: "Test User",
      companyName: "Test Co",
      email: "Test@Example.com",
      phone: " +967 777529994 ",
      city: " صنعاء ",
      location: "صنعاء، شارع الستين",
      password: "StrongPass123!",
      confirmPassword: "StrongPass123!",
      registrationKind: "FACTORY",
    });
    assert.equal(parsed.phone, "+967 777529994");
    assert.equal(parsed.city, "صنعاء");
    assert.equal(parsed.location, "صنعاء، شارع الستين");
    assert.equal(parsed.registrationKind, "FACTORY");
  });

  it("rejects mismatched password confirmation and invalid phone numbers", () => {
    const base = {
      fullName: "Test User",
      companyName: "Test Co",
      email: "test@example.com",
      phone: "+967777529994",
      city: "Sanaa",
      location: "Sanaa, 60th Street",
      password: "StrongPass123!",
      registrationKind: "FACTORY" as const,
    };
    assert.throws(() => registerSchema.parse({ ...base, confirmPassword: "DifferentPass123!" }));
    assert.throws(() => registerSchema.parse({ ...base, phone: "not-a-phone" }));
  });

  it("normalizes admin-created accounts", () => {
    const parsed = adminCreateAccountSchema.parse({
      fullName: " Admin User ",
      companyName: " Admin Co ",
      email: "Admin@Example.com",
      password: "StrongPass123!",
      accountType: "supplier",
      isPlatformAdmin: true,
    });
    assert.equal(parsed.accountType, "SUPPLIER");
    assert.equal(parsed.email, "admin@example.com");
    assert.equal(parsed.fullName, "Admin User");
    assert.equal(parsed.isPlatformAdmin, true);
  });

  it("resolves all five user-selectable registration account kinds with distinct permissions", () => {
    const expected = [
      { registrationKind: "FACTORY", accountType: "SUPPLIER", businessRole: "FACTORY_OWNER" },
      { registrationKind: "TRADING_COMPANY", accountType: "BUYER", businessRole: "TRADER" },
      { registrationKind: "SUPPLY_CHAIN", accountType: "BUYER", businessRole: "SUPPLY_CHAIN" },
      { registrationKind: "LOGISTICS", accountType: "BUYER", businessRole: "LOGISTICS_PROVIDER" },
      { registrationKind: "CONSULTING_OFFICE", accountType: "BUYER", businessRole: "CONSULTING_OFFICE" },
    ] as const;

    assert.deepEqual(registrationAccountKindSchema.options, expected.map((item) => item.registrationKind));
    const rolePermissionSets = new Set<string>();

    for (const item of expected) {
      const parsed = registerSchema.parse({
        fullName: "Test User",
        companyName: "Test Co",
        email: `${item.registrationKind.toLowerCase()}@example.com`,
        password: "StrongPass123!",
        registrationKind: item.registrationKind,
      });
      assert.equal(parsed.accountType, item.accountType);
      assert.equal(parsed.businessRole, item.businessRole);
      assert.equal(parsed.registrationKind, item.registrationKind);
      assert.deepEqual(
        resolveRegistrationAccount({ registrationKind: item.registrationKind }),
        { accountType: item.accountType, businessRole: item.businessRole },
      );
      const permissions = permissionsForRole(item.businessRole);
      assert.ok(permissions.includes("dashboard.view"));
      assert.deepEqual(
        effectivePermissions({ role: "OWNER", isPlatformAdmin: false, registrationKind: item.registrationKind }),
        permissions,
      );
      rolePermissionSets.add(permissions.join(","));
    }

    assert.equal(rolePermissionSets.size, expected.length);
    const ownerContext = (registrationKind: (typeof expected)[number]["registrationKind"]) => ({
      role: "OWNER" as const,
      isPlatformAdmin: false,
      registrationKind,
    });
    assert.equal(hasPermission(ownerContext("FACTORY"), "quote.create"), true);
    assert.equal(hasPermission(ownerContext("FACTORY"), "rfq.create"), false);
    assert.equal(hasPermission(ownerContext("TRADING_COMPANY"), "rfq.create"), true);
    assert.equal(hasPermission(ownerContext("TRADING_COMPANY"), "shipment.manage"), false);
    assert.equal(hasPermission(ownerContext("SUPPLY_CHAIN"), "shipment.manage"), true);
    assert.equal(hasPermission(ownerContext("SUPPLY_CHAIN"), "quote.create"), false);
    assert.equal(hasPermission(ownerContext("LOGISTICS"), "logistics.manage"), true);
    assert.equal(hasPermission(ownerContext("LOGISTICS"), "rfq.create"), false);
    assert.equal(hasPermission(ownerContext("CONSULTING_OFFICE"), "observatory.view"), true);
    assert.equal(hasPermission(ownerContext("CONSULTING_OFFICE"), "rfq.create"), false);
  });

  it("accepts registration kinds in admin-created accounts", () => {
    const parsed = adminCreateAccountSchema.parse({
      fullName: "Consultant",
      companyName: "Advisory Co",
      email: "advisory@example.com",
      password: "StrongPass123!",
      registrationKind: "CONSULTING_OFFICE",
      isPlatformAdmin: false,
    });
    assert.equal(parsed.accountType, "BUYER");
    assert.equal(parsed.businessRole, "CONSULTING_OFFICE");
    assert.equal(parsed.registrationKind, "CONSULTING_OFFICE");
  });

  it("requires a membership status", () => {
    assert.throws(() => membershipStatusSchema.parse({}));
    assert.deepEqual(membershipStatusSchema.parse({ status: "INACTIVE" }), {
      status: "INACTIVE",
    });
  });

  it("rejects expired quotes", () => {
    assert.throws(() =>
      createQuoteSchema.parse({
        rfqId: "0f4b2c3a-6e3c-4f0b-8e2e-8f0c9a1b2c3d",
        supplierOrgId: "1f4b2c3a-6e3c-4f0b-8e2e-8f0c9a1b2c3d",
        revision: 1,
        currency: "SAR",
        leadTimeDays: 10,
        validUntil: "2020-01-01T00:00:00.000Z",
        lines: [{ name: "Part", quantity: 2, unitPriceCents: 1000 }],
      }),
    );
  });

  it("accepts structured RFQ commercial fields", () => {
    const parsed = createQuoteSchema.parse({
      rfqId: "0f4b2c3a-6e3c-4f0b-8e2e-8f0c9a1b2c3d",
      supplierOrgId: "1f4b2c3a-6e3c-4f0b-8e2e-8f0c9a1b2c3d",
      revision: 1,
      currency: "SAR",
      leadTimeDays: 10,
      validUntil: "2030-01-01T00:00:00.000Z",
      lines: [{ name: "Part", quantity: 2, unitPriceCents: 1000 }],
    });
    assert.equal(parsed.lines[0].unitPriceCents, 1000);
  });

  it("validates RFQ attachment metadata", () => {
    const parsed = createRfqAttachmentSchema.parse({
      label: "CAD drawing",
      objectKey: "org/rfq/design.dwg",
      checksum: "sha256-abcdef123456",
      mimeType: "application/vnd.autocad.dwg",
      sizeBytes: 2048,
      classification: "CAD",
    });
    assert.equal(parsed.confidentiality, "INVITED_SUPPLIERS");
  });

  it("validates negotiation offer cards and thread status", () => {
    const message = sendMessageSchema.parse({
      body: "Our best offer",
      idempotencyKey: "offer-2026-001",
      offer: {
        title: "Bulk order",
        quantity: 1000,
        unitPriceCents: 2500,
        leadTimeDays: 21,
        incoterm: "FOB",
        currency: "SAR",
      },
    });
    assert.equal(message.offer?.incoterm, "FOB");
    assert.doesNotThrow(() => messageThreadStatusSchema.parse({ status: "CLOSED" }));
  });

  it("requires escrow condition percentages to total 100", () => {
    const parsed = createEscrowSchema.parse({
      amountCents: 100000,
      currency: "SAR",
      idempotencyKey: "escrow-2026-001",
      conditions: [
        { kind: "SAMPLE_APPROVED", title: "Sample approval", percentage: 40 },
        { kind: "SHIPMENT_DELIVERED", title: "Delivery", percentage: 60 },
      ],
    });
    assert.equal(parsed.conditions.length, 2);
    assert.throws(() => escrowReleaseSchema.parse({ status: "PARTIAL_RELEASED", idempotencyKey: "x" }));
  });

  it("validates shipment tracking events", () => {
    const shipment = createShipmentSchema.parse({
      carrier: "DHL",
      trackingNumber: "ABC123",
      documentObjectKey: "org/shipment/abc123/bol.pdf",
    });
    assert.equal(shipment.carrier, "DHL");
    assert.doesNotThrow(() => shipmentEventSchema.parse({
      status: "IN_TRANSIT",
      occurredAt: "2026-11-29T00:00:00.000Z",
      idempotencyKey: "event-2026-001",
    }));
  });

  it("validates inspection review transitions", () => {
    assert.doesNotThrow(() => inspectionStatusSchema.parse({ status: "APPROVED" }));
    assert.throws(() => inspectionStatusSchema.parse({ status: "PENDING" }));
  });
});

describe("lifecycle transitions", () => {
  it("moves samples through the negotiated quote-to-approval path", () => {
    assert.doesNotThrow(() => assertTransition(SAMPLE_TRANSITIONS, "REQUESTED", "QUOTED", "sample"));
    assert.doesNotThrow(() => assertTransition(SAMPLE_TRANSITIONS, "QUOTED", "PAID", "sample"));
    assert.doesNotThrow(() => assertTransition(SAMPLE_TRANSITIONS, "PAID", "IN_PRODUCTION", "sample"));
    assert.doesNotThrow(() => assertTransition(SAMPLE_TRANSITIONS, "SHIPPED", "DELIVERED", "sample"));
    assert.throws(() => assertTransition(SAMPLE_TRANSITIONS, "QUOTED", "SHIPPED", "sample"));
  });

  it("enforces production milestone order", () => {
    assert.doesNotThrow(() => assertTransition(MILESTONE_TRANSITIONS, "PENDING", "RAW_MATERIALS_READY", "milestone"));
    assert.doesNotThrow(() => assertTransition(MILESTONE_TRANSITIONS, "RAW_MATERIALS_READY", "IN_PRODUCTION", "milestone"));
    assert.throws(() => assertTransition(MILESTONE_TRANSITIONS, "PENDING", "READY_TO_SHIP", "milestone"));
  });

  it("enforces escrow funding before release", () => {
    assert.doesNotThrow(() => assertTransition(ESCROW_HOLD_TRANSITIONS, "AWAITING_PAYMENT", "FUNDS_HELD_IN_ESCROW", "escrow"));
    assert.throws(() => assertTransition(ESCROW_HOLD_TRANSITIONS, "AWAITING_PAYMENT", "COMPLETED", "escrow"));
    assert.doesNotThrow(() => assertTransition(ESCROW_CONDITION_TRANSITIONS, "PENDING", "MET", "condition"));
    assert.throws(() => assertTransition(ESCROW_CONDITION_TRANSITIONS, "MET", "PENDING", "condition"));
  });

  it("enforces inspection and catalog review gates", () => {
    assert.doesNotThrow(() => assertTransition(INSPECTION_REPORT_TRANSITIONS, "SUBMITTED", "IN_REVIEW", "report"));
    assert.doesNotThrow(() => assertTransition(INSPECTION_REPORT_TRANSITIONS, "IN_REVIEW", "APPROVED", "report"));
    assert.throws(() => assertTransition(INSPECTION_REPORT_TRANSITIONS, "DRAFT", "APPROVED", "report"));
    assert.doesNotThrow(() => assertTransition(PRODUCT_TRANSITIONS, "DRAFT", "ACTIVE", "product"));
  });

  it("enforces messaging and shipping lifecycles", () => {
    assert.doesNotThrow(() => assertTransition(MESSAGE_THREAD_TRANSITIONS, "OPEN", "CLOSED", "thread"));
    assert.throws(() => assertTransition(MESSAGE_THREAD_TRANSITIONS, "CLOSED", "OPEN", "thread"));
    assert.doesNotThrow(() => assertTransition(SHIPMENT_TRANSITIONS, "CREATED", "PICKED_UP", "shipment"));
    assert.doesNotThrow(() => assertTransition(SHIPMENT_TRANSITIONS, "PICKED_UP", "IN_TRANSIT", "shipment"));
    assert.throws(() => assertTransition(SHIPMENT_TRANSITIONS, "CREATED", "DELIVERED", "shipment"));
  });
});

describe("lifecycle permissions", () => {
  it("keeps escrow release and inspection approval away from members", () => {
    assert.equal(hasPermission(context("MEMBER"), "escrow.release"), false);
    assert.equal(hasPermission(context("MEMBER"), "inspection.review"), false);
    assert.equal(hasPermission(context("MEMBER"), "message.send"), true);
  });

  it("grants quality roles inspection and messaging access", () => {
    assert.equal(hasPermission(context("QUALITY"), "inspection.manage"), true);
    assert.equal(hasPermission(context("QUALITY"), "message.send"), true);
    assert.equal(hasPermission(context("QUALITY"), "escrow.release"), false);
  });

  it("grants owners escrow and shipment control", () => {
    assert.equal(hasPermission(context("OWNER"), "escrow.release"), true);
    assert.equal(hasPermission(context("OWNER"), "shipment.manage"), true);
    assert.equal(hasPermission(context("OWNER"), "product.manage"), true);
  });
});

describe("factory and certificate validation", () => {
  it("normalizes factory country codes and rejects invalid input", () => {
    const parsed = factoryQuerySchema.parse({ countryCode: "sa", verifiedOnly: "true" });
    assert.equal(parsed.countryCode, "SA");
    assert.equal(parsed.verifiedOnly, true);
    assert.throws(() => factoryQuerySchema.parse({ countryCode: "SAU" }));
  });

  it("creates factories with required fields and optional capabilities", () => {
    const parsed = createFactorySchema.parse({
      organizationId: "3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
      name: "Riyadh Factory",
      countryCode: "sa",
      slug: "riyadh-factory",
      oemAvailable: true,
      industries: ["home"],
      capabilities: { molding: true },
    });
    assert.equal(parsed.countryCode, "SA");
    assert.equal(parsed.slug, "riyadh-factory");
    assert.throws(() =>
      createFactorySchema.parse({
        organizationId: "3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        name: "Bad Slug",
        countryCode: "SA",
        slug: "Bad Slug",
      }),
    );
  });

  it("updates factories partially and validates documents", () => {
    assert.doesNotThrow(() => updateFactorySchema.parse({ city: "جدة" }));
    const document = createFactoryDocumentSchema.parse({
      kind: "COMMERCIAL_REGISTER",
      title: "Commercial register",
      objectKey: "org/factory/doc.pdf",
      checksum: "abcdef12",
      mimeType: "application/pdf",
      sizeBytes: 2048,
    });
    assert.equal(document.kind, "COMMERCIAL_REGISTER");
    assert.throws(() =>
      createFactoryDocumentSchema.parse({
        kind: "UNKNOWN",
        title: "x",
        objectKey: "org/doc.pdf",
        checksum: "abcdef12",
        mimeType: "application/pdf",
        sizeBytes: 2048,
      }),
    );
  });

  it("restricts verification and certificate decisions to review states", () => {
    assert.doesNotThrow(() => factoryVerificationDecisionSchema.parse({ status: "APPROVED" }));
    assert.throws(() => factoryVerificationDecisionSchema.parse({ status: "SUBMITTED" }));
    assert.doesNotThrow(() => certificateStatusSchema.parse({ status: "VERIFIED" }));
    assert.throws(() => certificateStatusSchema.parse({ status: "APPROVED" }));
  });
});

describe("marketplace, reviews and entrepreneur validation", () => {
  it("validates review targets and rating range", () => {
    const review = createReviewSchema.parse({
      targetType: "FACTORY",
      targetId: "3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
      rating: 5,
      comment: "جودة ممتازة",
    });
    assert.equal(review.rating, 5);
    assert.throws(() =>
      createReviewSchema.parse({
        targetType: "FACTORY",
        targetId: "3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        rating: 6,
      }),
    );
    assert.throws(() =>
      createReviewSchema.parse({
        targetType: "UNKNOWN",
        targetId: "3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        rating: 3,
      }),
    );
  });

  it("validates entrepreneur plans and partial updates", () => {
    const plan = entrepreneurPlanSchema.parse({
      title: "Filing cabinet",
      industryCode: "home",
      targetLaunchDate: "2026-06-01T00:00:00.000Z",
      estimatedBudgetCents: 5000000,
    });
    assert.equal(plan.estimatedBudgetCents, 5000000);
    assert.doesNotThrow(() => updateEntrepreneurPlanSchema.parse({ title: "تحديث" }));
    assert.throws(() => entrepreneurPlanSchema.parse({ title: "x" }));
  });

  it("validates entrepreneur resources and slug format", () => {
    const resource = createEntrepreneurResourceSchema.parse({
      slug: "factory-setup-guide",
      category: "guides",
      titleAr: "خزانة ملفات",
      titleEn: "Factory setup guide",
      summaryAr: "خطوات تأسيس مصنع صغير.",
      summaryEn: "Steps to launch a small factory.",
    });
    assert.equal(resource.slug, "factory-setup-guide");
    assert.throws(() =>
      createEntrepreneurResourceSchema.parse({
        slug: "Bad Slug",
        category: "guides",
        titleAr: "عنوان",
        titleEn: "Title",
        summaryAr: "ملخص",
        summaryEn: "Summary",
      }),
    );
  });

  it("validates market observatory filters and entries", () => {
    const query = marketObservatoryQuerySchema.parse({ industryCode: "home", limit: "10" });
    assert.equal(query.limit, 10);
    const entry = createMarketObservatorySchema.parse({
      industryCode: "home",
      region: "الرياض",
      periodLabel: "2026-Q1",
      avgLeadTimeDays: 21,
      avgMoq: 500,
      priceIndex: 102.4,
      demandChangePct: 3.2,
      summaryAr: "نمو الطلب على الأثاث المنزلي.",
      summaryEn: "Demand growth in home furniture.",
    });
    assert.equal(entry.avgLeadTimeDays, 21);
    assert.throws(() =>
      createMarketObservatorySchema.parse({
        industryCode: "home",
        region: "الرياض",
        periodLabel: "2026-Q1",
        summaryAr: "x",
        summaryEn: "y",
      }),
    );
  });
});

describe("wholesale validation", () => {
  it("validates wholesale account applications", () => {
    const application = wholesaleAccountApplicationSchema.parse({
      organizationId: "11111111-1111-4111-8111-111111111111",
      businessType: "WHOLESALER",
      currency: "SAR",
      requestedCreditLimitCents: 2500000,
    });
    assert.equal(application.businessType, "WHOLESALER");
    assert.throws(() =>
      wholesaleAccountApplicationSchema.parse({
        organizationId: "not-a-uuid",
        businessType: "WHOLESALER",
        currency: "SAR",
      }),
    );
  });

  it("validates wholesale decisions and account filters", () => {
    const decision = wholesaleAccountDecisionSchema.parse({ status: "APPROVED", tier: "GOLD" });
    assert.equal(decision.tier, "GOLD");
    assert.equal(wholesaleAccountQuerySchema.parse({ status: "PENDING" }).status, "PENDING");
    assert.throws(() => wholesaleAccountDecisionSchema.parse({ status: "PENDING" }));
  });

  it("validates wholesale product queries", () => {
    const query = wholesaleProductQuerySchema.parse({ q: "كرسي", minQuantity: "100" });
    assert.equal(query.minQuantity, 100);
  });

  it("validates wholesale price tiers and rejects duplicates", () => {
    const parsed = replaceWholesaleTiersSchema.parse({
      tiers: [
        { minQuantity: 100, maxQuantity: 499, unitPriceCents: 4500, currency: "SAR" },
        { minQuantity: 500, maxQuantity: null, unitPriceCents: 3900, currency: "SAR" },
      ],
    });
    assert.equal(parsed.tiers.length, 2);
    assert.throws(() =>
      replaceWholesaleTiersSchema.parse({
        tiers: [
          { minQuantity: 100, unitPriceCents: 4500, currency: "SAR" },
          { minQuantity: 100, unitPriceCents: 4300, currency: "SAR" },
        ],
      }),
    );
    assert.throws(() =>
      replaceWholesaleTiersSchema.parse({
        tiers: [{ minQuantity: 100, maxQuantity: 50, unitPriceCents: 4500, currency: "SAR" }],
      }),
    );
  });
});
describe("manufacturing and quality inspection validation", () => {
  it("creates manufacturing projects and partial updates", () => {
    const project = createManufacturingProjectSchema.parse({
      buyerOrgId: "11111111-1111-4111-8111-111111111111",
      projectType: "PRIVATE_LABEL",
      title: "خط إنتاج العلامة الخاصة",
      targetQuantity: 5000,
      unit: "قطعة",
      currency: "sar",
      targetBudgetCents: 7500000,
      brandingSpecs: { logo: "safeer-mark.svg", colors: ["#1F5C4A"] },
    });
    assert.equal(project.currency, "SAR");
    assert.equal(project.targetQuantity, 5000);
    assert.doesNotThrow(() => updateManufacturingProjectSchema.parse({ title: "تحديث العنوان" }));
    assert.throws(() => createManufacturingProjectSchema.parse({
      buyerOrgId: "not-a-uuid",
      projectType: "OEM",
      title: "x",
      targetQuantity: 0,
      unit: "",
      currency: "SAR",
    }));
  });

  it("validates manufacturing filters and status transitions", () => {
    const query = manufacturingProjectQuerySchema.parse({ status: "SAMPLING", projectType: "ODM", scope: "buyer" });
    assert.equal(query.status, "SAMPLING");
    assert.equal(manufacturingStatusSchema.parse({ status: "IN_PRODUCTION" }).status, "IN_PRODUCTION");
    assert.throws(() => manufacturingStatusSchema.parse({ status: "UNKNOWN" }));
    assert.doesNotThrow(() =>
      assertTransition(MANUFACTURING_PROJECT_TRANSITIONS, "SCOPING", "SAMPLING", "مشروع"),
    );
    assert.throws(() =>
      assertTransition(MANUFACTURING_PROJECT_TRANSITIONS, "COMPLETED", "DRAFT", "مشروع"),
    );
  });

  it("validates quality inspection requests and decisions", () => {
    const request = createQualityInspectionSchema.parse({
      kind: "PRE_SHIPMENT",
      scheduledAt: "2026-03-10T09:00:00.000Z",
      notes: "فحص قبل الشحن",
    });
    assert.equal(request.kind, "PRE_SHIPMENT");
    const decision = qualityInspectionDecisionSchema.parse({
      status: "PASSED",
      score: 94,
      defectRate: 1.5,
      checklistResults: { packaging: "pass" },
    });
    assert.equal(decision.score, 94);
    assert.equal(qualityInspectionQuerySchema.parse({ mine: "true" }).mine, "true");
    assert.throws(() =>
      assertTransition(QUALITY_INSPECTION_TRANSITIONS, "REQUESTED", "PASSED", "فحص"),
    );
    assert.doesNotThrow(() =>
      assertTransition(QUALITY_INSPECTION_TRANSITIONS, "IN_PROGRESS", "CONDITIONAL_PASS", "فحص"),
    );
  });
});
describe("business orders, payments, finance and loyalty validation", () => {
  it("creates business orders and validates line items", () => {
    const order = createBusinessOrderSchema.parse({
      orderType: "B2B_WHOLESALE",
      sellerOrgId: "11111111-1111-4111-8111-111111111111",
      currency: "sar",
      shippingCents: 2500,
      items: [
        { title: "عبوة زجاجية", quantity: 100, unitPriceCents: 1250 },
        { title: "علبة كرتونية", quantity: 100, unitPriceCents: 350 },
      ],
    });
    assert.equal(order.currency, "SAR");
    assert.equal(order.items.length, 2);
    assert.throws(() => createBusinessOrderSchema.parse({
      orderType: "B2B_WHOLESALE",
      sellerOrgId: "11111111-1111-4111-8111-111111111111",
      currency: "SAR",
      items: [],
    }));
  });

  it("validates order status transitions and payments", () => {
    assert.doesNotThrow(() =>
      assertTransition(BUSINESS_ORDER_TRANSITIONS, "PENDING_PAYMENT", "CONFIRMED", "أمر"),
    );
    assert.throws(() =>
      assertTransition(BUSINESS_ORDER_TRANSITIONS, "COMPLETED", "CONFIRMED", "أمر"),
    );
    const intent = createPaymentIntentSchema.parse({ provider: "DEMO" });
    assert.equal(intent.provider, "DEMO");
    assert.throws(() => createPaymentIntentSchema.parse({ provider: "UNKNOWN" }));
  });

  it("validates logistics and financial service payloads", () => {
    const provider = logisticsProviderSchema.parse({
      name: "نجم الخليج للشحن",
      modes: ["SEA", "AIR"],
      regions: ["SA", "AE"],
      customsClearance: true,
    });
    assert.deepEqual(provider.modes, ["SEA", "AIR"]);
    const service = createFinancialServiceSchema.parse({
      providerName: "بنك التمويل",
      serviceType: "INVOICE_FINANCING",
      titleAr: "تمويل الفواتير",
      titleEn: "Invoice financing",
      descriptionAr: "تمويل فواتير المشتريات التجارية",
      descriptionEn: "Finance your trade invoices",
      currency: "SAR",
      minAmountCents: 100000,
      maxAmountCents: 5000000,
    });
    assert.equal(service.serviceType, "INVOICE_FINANCING");
    const request = financialServiceRequestSchema.parse({
      serviceId: "22222222-2222-4222-8222-222222222222",
      organizationId: "33333333-3333-4333-8333-333333333333",
      requestedAmountCents: 250000,
      purpose: "تمويل دفعة مورد",
    });
    assert.equal(request.requestedAmountCents, 250000);
  });

  it("validates loyalty redemption bounds", () => {
    assert.equal(loyaltyRedeemSchema.parse({ points: 50, reason: "خصم على الطلب" }).points, 50);
    assert.throws(() => loyaltyRedeemSchema.parse({ points: 0, reason: "x" }));
  });

  it("validates admin loyalty earning payloads", () => {
    const accountId = "11111111-1111-4111-8111-111111111111";
    const earned = loyaltyEarnSchema.parse({
      accountId,
      points: 250,
      reason: "اكتمال أمر تصنيع",
      referenceType: "PURCHASE_ORDER",
      idempotencyKey: "order-111-completion",
    });
    assert.equal(earned.points, 250);
    assert.equal(earned.idempotencyKey, "order-111-completion");
    assert.throws(() => loyaltyEarnSchema.parse({ accountId: "not-a-uuid", points: 10, reason: "مكافأة" }));
    assert.throws(() => loyaltyEarnSchema.parse({ accountId, points: 0, reason: "مكافأة" }));
    assert.throws(() => loyaltyEarnSchema.parse({ accountId, points: 10, reason: "x" }));
  });

  it("restricts loyalty point earning to platform admins", () => {
    const admin: AuthAccount = {
      id: "admin-account",
      accountType: "BUYER",
      isPlatformAdmin: true,
      status: "ACTIVE",
      platformRole: null,
      primaryRole: "CUSTOMER",
      registrationKind: null,
      preferredLocale: "ar",
    };
    assert.equal(requirePlatformAdmin({ account: admin }).id, admin.id);
    assert.throws(
      () => requirePlatformAdmin({ account: { ...admin, isPlatformAdmin: false } }),
      (error: unknown) => error instanceof ApiError && error.status === 403,
    );
    assert.throws(
      () => requirePlatformAdmin({}),
      (error: unknown) => error instanceof ApiError && error.status === 401,
    );
  });
});
describe("AI assistant, search and recommendation validation", () => {
  it("validates conversations and messages", () => {
    const conversation = aiConversationSchema.parse({ locale: "ar", title: "بحث عن مصنع" });
    assert.equal(conversation.locale, "ar");
    assert.throws(() => aiMessageSchema.parse({ content: "" }));
    assert.equal(aiMessageSchema.parse({ content: "أبحث عن مصنع تعبئة", locale: "en" }).locale, "en");
  });

  it("validates search and factory recommendation filters", () => {
    const search = aiSearchSchema.parse({ query: "مصنع تعبئة", limit: "5" });
    assert.equal(search.limit, 5);
    assert.throws(() => aiSearchSchema.parse({ query: "أ" }));
    const recommendation = factoryRecommendationQuerySchema.parse({ countryCode: "sa", privateLabel: "true" });
    assert.equal(recommendation.countryCode, "SA");
    assert.equal(recommendation.privateLabel, "true");
  });
});

describe("security: RBAC and IDOR hardening", () => {
  it("denies members administrative permissions", () => {
    const ctx = context("MEMBER");
    assert.equal(hasPermission(ctx, "platform.admin"), false);
    assert.equal(hasPermission(ctx, "rfq.award"), false);
    assert.equal(hasPermission(ctx, "supplier.verification.review"), false);
    assert.equal(hasPermission(ctx, "financialService.review"), false);
    assert.equal(hasPermission(ctx, "membership.manage"), false);
    assert.throws(() => assertPermission(ctx, "platform.admin"));
  });

  it("grants platform admins every catalog permission", () => {
    const ctx = context("MEMBER", true);
    for (const permission of PERMISSION_KEYS) {
      assert.equal(hasPermission(ctx, permission), true);
    }
  });

  it("restricts role-based permission sets", () => {
    const owner = context("OWNER");
    const member = context("MEMBER");
    const quality = context("QUALITY");

    assert.equal(hasPermission(owner, "rfq.create"), true);
    assert.equal(hasPermission(member, "rfq.create"), true);
    assert.equal(hasPermission(quality, "rfq.create"), false);

    assert.equal(hasPermission(owner, "evidence.upload"), true);
    assert.equal(hasPermission(member, "evidence.upload"), true);
    assert.equal(hasPermission(quality, "evidence.upload"), true);

    assert.equal(hasPermission(owner, "milestone.manage"), true);
    assert.equal(hasPermission(member, "milestone.manage"), true);
    assert.equal(hasPermission(quality, "milestone.manage"), true);

    assert.equal(hasPermission(member, "businessOrder.manage"), true);
    assert.equal(hasPermission(quality, "businessOrder.manage"), false);
  });

  it("resolves highest role across memberships (equal rank keeps first)", () => {
    assert.equal(highestRole(["MEMBER", "OWNER", "QUALITY"]), "OWNER");
    assert.equal(highestRole(["MEMBER", "QUALITY"]), "MEMBER");
    assert.equal(highestRole(["MEMBER"]), "MEMBER");
  });

  it("validates account registration schema rejects weak input", () => {
    assert.throws(() => registerSchema.parse({ email: "not-an-email", password: "short" }));
    assert.doesNotThrow(() =>
      registerSchema.parse({
        fullName: "Test User",
        email: "test@example.com",
        password: "StrongPass1!",
        accountType: "BUYER",
        companyName: "Test Co",
      }),
    );
  });
});
