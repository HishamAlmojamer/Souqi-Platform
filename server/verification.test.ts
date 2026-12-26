import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  assertVerificationDocumentKind,
  assertVerificationObjectKey,
  computeVerificationCompleteness,
  getMissingRequirements,
  normalizeVerificationData,
  VERIFICATION_ALL_DOCUMENT_KINDS,
  VERIFICATION_SCHEMAS,
  type VerificationData,
} from "./domain/verification.js";
import { ApiError } from "./http.js";

const COMMON: VerificationData = {
  legalName: "مصنع النور للتصنيع",
  commercialRegistrationNumber: "CR-123456",
  taxNumber: "VA-987654",
  countryCode: "sa",
  city: "الرياض",
  address: "طريق الملك فهد، مبنى 12",
  establishedYear: 2015,
  employeeCount: 120,
  website: "https://example.com",
  contactPersonName: "أحمد محمد",
  contactPersonRole: "المدير التنفيذي",
  contactPhone: "+966500000000",
};

const KIND_SPECIFIC: Record<string, VerificationData> = {
  FACTORY: {
    industrySector: "FOOD",
    mainProducts: "منتجات ألبان ومشروبات",
    industrialLicenseNumber: "IND-100",
    floorAreaSqm: 4500,
    productionLines: 3,
    workerCount: 90,
    annualCapacity: "12000 طن / سنة",
    oemAvailable: true,
    certifications: ["ISO_9001", "HACCP"],
  },
  TRADING_COMPANY: {
    tradingActivities: ["IMPORT", "WHOLESALE"],
    productCategories: "مواد غذائية ومستلزمات تعبئة",
    importExportLicenseNumber: "IE-200",
    annualTradeVolumeUsd: 500000,
    hasOwnWarehouse: true,
  },
  SUPPLY_CHAIN: {
    supplyChainServices: ["SOURCING", "PROCUREMENT"],
    coveredRegions: "الرياض، الشرقية، جدة",
    managedCategories: "المواد الخامة والتغليف",
    warehouseCount: 2,
    storageCapacitySqm: 8000,
  },
  LOGISTICS: {
    transportModes: ["ROAD", "SEA"],
    serviceRegions: "الخليج العربي",
    transportLicenseNumber: "TR-300",
    fleetSize: 45,
    warehouseCount: 3,
    customsClearance: true,
  },
  CONSULTING_OFFICE: {
    consultingSpecialties: ["MANUFACTURING", "QUALITY"],
    industriesServed: "الأغذية والدواء",
    professionalLicenseNumber: "PRO-400",
    seniorConsultantsCount: 6,
    completedProjectsCount: 32,
  },
};

const KIND_DOCUMENTS: Record<string, string[]> = {
  FACTORY: ["COMMERCIAL_REGISTER", "TAX_CERTIFICATE", "INDUSTRIAL_LICENSE"],
  TRADING_COMPANY: ["COMMERCIAL_REGISTER", "TAX_CERTIFICATE", "IMPORT_EXPORT_LICENSE"],
  SUPPLY_CHAIN: ["COMMERCIAL_REGISTER", "TAX_CERTIFICATE"],
  LOGISTICS: ["COMMERCIAL_REGISTER", "TAX_CERTIFICATE", "TRANSPORT_LICENSE"],
  CONSULTING_OFFICE: ["COMMERCIAL_REGISTER", "TAX_CERTIFICATE", "PROFESSIONAL_LICENSE"],
};

describe("account verification domain", () => {
  it("defines distinct required fields and documents for all five account kinds", () => {
    const kinds = Object.keys(VERIFICATION_SCHEMAS);
    assert.equal(kinds.length, 5);
    const signatures = new Set(
      kinds.map((kind) =>
        JSON.stringify({
          fields: VERIFICATION_SCHEMAS[kind as keyof typeof VERIFICATION_SCHEMAS].fields
            .filter((field) => field.required)
            .map((field) => field.key),
          docs: VERIFICATION_SCHEMAS[kind as keyof typeof VERIFICATION_SCHEMAS].documents
            .filter((doc) => doc.required)
            .map((doc) => doc.kind),
        }),
      ),
    );
    assert.equal(signatures.size, 5);
    assert.equal(VERIFICATION_ALL_DOCUMENT_KINDS.length, 13);
  });

  for (const [kind, specific] of Object.entries(KIND_SPECIFIC)) {
    it(`validates and scores ${kind} submission payloads`, () => {
      const schemaKey = kind as keyof typeof VERIFICATION_SCHEMAS;
      const full = { ...COMMON, ...specific, declarationAccepted: true };
      const normalized = normalizeVerificationData(schemaKey, "submit", full);
      assert.equal(normalized.countryCode, "SA");

      const missing = getMissingRequirements(schemaKey, normalized, KIND_DOCUMENTS[kind]);
      assert.deepEqual(missing.fields, []);
      assert.deepEqual(missing.documents, []);
      assert.equal(computeVerificationCompleteness(schemaKey, normalized, KIND_DOCUMENTS[kind]), 100);

      const partial = computeVerificationCompleteness(schemaKey, {}, []);
      assert.ok(partial < 50, `expected low completeness, got ${partial}`);
      assert.throws(
        () => normalizeVerificationData(schemaKey, "submit", {}),
        /Invalid input|Invalid option/,
      );
      assert.doesNotThrow(() => normalizeVerificationData(schemaKey, "draft", { legalName: "ناقص" }));
    });
  }

  it("rejects declaration missing on submit and unknown select options", () => {
    assert.throws(
      () =>
        normalizeVerificationData("FACTORY", "submit", {
          ...COMMON,
          ...KIND_SPECIFIC.FACTORY,
        }),
      /يجب الإقرار/,
    );
    assert.throws(
      () =>
        normalizeVerificationData("FACTORY", "submit", {
          ...COMMON,
          ...KIND_SPECIFIC.FACTORY,
          industrySector: "NOT_REAL_SECTOR",
          declarationAccepted: true,
        }),
    );
  });

  it("blocks document kinds and object keys outside the organization scope", () => {
    assert.doesNotThrow(() => assertVerificationDocumentKind("FACTORY", "INDUSTRIAL_LICENSE"));
    assert.throws(
      () => assertVerificationDocumentKind("FACTORY", "PROFESSIONAL_LICENSE"),
      (error: unknown) => error instanceof ApiError && error.code === "INVALID_VERIFICATION_DOCUMENT_KIND",
    );

    const orgId = "11111111-1111-4111-8111-111111111111";
    assert.doesNotThrow(() =>
      assertVerificationObjectKey(orgId, `${orgId}/account-verification/doc.pdf`),
    );
    assert.throws(
      () => assertVerificationObjectKey(orgId, "other-org/account-verification/doc.pdf"),
      (error: unknown) => error instanceof ApiError && error.code === "INVALID_OBJECT_KEY",
    );
  });
});
