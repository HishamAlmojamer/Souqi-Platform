import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACCOUNT_TYPE_PROFILES,
  ACCOUNT_TYPE_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
  PERMISSION_KEYS,
  PERMISSION_META,
  REGISTRATION_ACCOUNT_KIND_ROLES,
  ROLE_PERMISSIONS,
  ROUTE_PERMISSIONS,
  accountProfileFor,
  dashboardCopy,
  effectivePermissions,
  hasPermission,
  permissionGroup,
  permissionLabel,
  roleLabel,
  routeAccess,
  type PermissionKey,
  type RegistrationKind,
} from "../shared/permissions.js";

const KINDS: readonly RegistrationKind[] = [
  "FACTORY",
  "TRADING_COMPANY",
  "SUPPLY_CHAIN",
  "LOGISTICS",
  "CONSULTING_OFFICE",
];

describe("shared permission catalog", () => {
  it("documents every permission key once", () => {
    assert.equal(PERMISSION_CATALOG.length, PERMISSION_KEYS.length);
    assert.equal(new Set(PERMISSION_KEYS).size, PERMISSION_KEYS.length);
    for (const key of PERMISSION_KEYS) {
      const entry = PERMISSION_META[key];
      assert.ok(entry, `missing catalog entry for ${key}`);
      assert.ok(entry.label.length > 0);
      assert.ok(entry.labelEn.length > 0);
      assert.equal(permissionLabel(key, "en"), entry.labelEn);
      assert.ok(permissionGroup(key).length > 0);
    }
  });

  it("keeps every role permission inside the catalog", () => {
    const known = new Set<string>(PERMISSION_KEYS);
    for (const [role, keys] of Object.entries(ROLE_PERMISSIONS)) {
      for (const key of keys) {
        assert.ok(known.has(key), `${role} references unknown permission ${key}`);
      }
      assert.ok(roleLabel(role).length > 0);
    }
    for (const scope of Object.values(ACCOUNT_TYPE_ROLE_PERMISSIONS)) {
      for (const keys of Object.values(scope)) {
        for (const key of keys) {
          assert.ok(known.has(key), `membership matrix references unknown permission ${key}`);
        }
      }
    }
  });

  it("maps all five registration kinds to distinct account profiles", () => {
    const sets = new Set<string>();
    assert.equal(ACCOUNT_TYPE_PROFILES.length, KINDS.length);
    for (const kind of KINDS) {
      const profile = accountProfileFor(kind);
      assert.ok(profile);
      assert.equal(profile.kind, kind);
      assert.equal(profile.accountType, REGISTRATION_ACCOUNT_KIND_ROLES[kind].accountType);
      assert.equal(profile.businessRole, REGISTRATION_ACCOUNT_KIND_ROLES[kind].businessRole);
      const perms = effectivePermissions({ role: "OWNER", registrationKind: kind });
      assert.ok(perms.includes("dashboard.view"));
      assert.ok(perms.includes("message.send"));
      sets.add(perms.join(","));
    }
    assert.equal(sets.size, KINDS.length);
  });
});

describe("account type and membership role distribution", () => {
  const buyerOwner = {
    role: "OWNER" as const,
    organizationType: "BUYER" as const,
  };
  const buyerMember = {
    role: "MEMBER" as const,
    organizationType: "BUYER" as const,
  };
  const supplierMember = {
    role: "MEMBER" as const,
    organizationType: "SUPPLIER" as const,
  };
  const supplierQuality = {
    role: "QUALITY" as const,
    organizationType: "SUPPLIER" as const,
  };

  it("gives buyer organizations sourcing authority without supplier quote creation", () => {
    assert.equal(hasPermission(buyerOwner, "rfq.create"), true);
    assert.equal(hasPermission(buyerOwner, "rfq.award"), true);
    assert.equal(hasPermission(buyerOwner, "escrow.release"), true);
    assert.equal(hasPermission(buyerMember, "rfq.create"), true);
    assert.equal(hasPermission(buyerMember, "rfq.award"), false);
    assert.equal(hasPermission(buyerMember, "escrow.release"), false);
    assert.equal(hasPermission(buyerMember, "quote.create"), false);
  });

  it("gives supplier organizations quote and production authority without buyer RFQ award", () => {
    assert.equal(hasPermission(supplierMember, "quote.create"), true);
    assert.equal(hasPermission(supplierMember, "milestone.manage"), true);
    assert.equal(hasPermission(supplierMember, "product.manage"), true);
    assert.equal(hasPermission(supplierMember, "rfq.create"), false);
    assert.equal(hasPermission(supplierMember, "rfq.award"), false);
    assert.equal(hasPermission(supplierMember, "escrow.release"), false);
    assert.equal(hasPermission(supplierQuality, "qualityInspection.inspect"), true);
    assert.equal(hasPermission(supplierQuality, "certificate.manage"), true);
    assert.equal(hasPermission(supplierQuality, "escrow.release"), false);
  });

  it("narrows owner permissions to the account registration kind", () => {
    const factoryQuality = {
      role: "QUALITY" as const,
      organizationType: "SUPPLIER" as const,
      registrationKind: "FACTORY" as const,
      businessRole: "FACTORY_OWNER" as const,
    };
    assert.equal(hasPermission(factoryQuality, "evidence.upload"), true);
    assert.equal(hasPermission(factoryQuality, "escrow.release"), false);
    assert.equal(hasPermission(factoryQuality, "membership.manage"), false);

    const tradingMember = {
      role: "MEMBER" as const,
      organizationType: "BUYER" as const,
      registrationKind: "TRADING_COMPANY" as const,
      businessRole: "TRADER" as const,
    };
    assert.equal(hasPermission(tradingMember, "rfq.create"), true);
    assert.equal(hasPermission(tradingMember, "rfq.award"), false);
  });

  it("keeps dedicated logistics and consulting roles scoped to their profile", () => {
    const logisticsOwner = {
      role: "OWNER" as const,
      organizationType: "BUYER" as const,
      registrationKind: "LOGISTICS" as const,
      businessRole: "LOGISTICS_PROVIDER" as const,
    };
    assert.equal(hasPermission(logisticsOwner, "logistics.manage"), true);
    assert.equal(hasPermission(logisticsOwner, "shipment.manage"), true);
    assert.equal(hasPermission(logisticsOwner, "rfq.create"), false);

    const consultantOwner = {
      role: "OWNER" as const,
      organizationType: "BUYER" as const,
      registrationKind: "CONSULTING_OFFICE" as const,
      businessRole: "CONSULTING_OFFICE" as const,
    };
    assert.equal(hasPermission(consultantOwner, "observatory.view"), true);
    assert.equal(hasPermission(consultantOwner, "review.create"), true);
    assert.equal(hasPermission(consultantOwner, "rfq.create"), false);
    assert.equal(hasPermission(consultantOwner, "escrow.release"), false);
  });

  it("preserves membership permissions for legacy generic business roles", () => {
    const legacyBuyerOwner = {
      role: "OWNER" as const,
      organizationType: "BUYER" as const,
      businessRole: "CUSTOMER" as const,
    };
    assert.equal(hasPermission(legacyBuyerOwner, "rfq.create"), true);
    assert.equal(hasPermission(legacyBuyerOwner, "membership.manage"), true);
    assert.equal(hasPermission(legacyBuyerOwner, "quote.create"), false);

    const legacySupplierOwner = {
      role: "OWNER" as const,
      organizationType: "SUPPLIER" as const,
      businessRole: "SUPPLIER" as const,
    };
    assert.equal(hasPermission(legacySupplierOwner, "product.manage"), true);
    assert.equal(hasPermission(legacySupplierOwner, "quote.create"), true);
    assert.equal(hasPermission(legacySupplierOwner, "rfq.award"), false);
  });

  it("grants every catalog permission only to platform admins", () => {
    for (const permission of PERMISSION_KEYS) {
      assert.equal(
        hasPermission({ role: "MEMBER", isPlatformAdmin: true }, permission),
        true,
      );
    }
  });
});

describe("route-level access matrix", () => {
  const permissionsFor = (kind: RegistrationKind): readonly PermissionKey[] =>
    effectivePermissions({ role: "OWNER", registrationKind: kind });

  it("protects admin routes from every non-admin account kind", () => {
    for (const kind of KINDS) {
      assert.equal(routeAccess("/admin", permissionsFor(kind), false).status, "denied");
      assert.equal(routeAccess("/admin/analytics", permissionsFor(kind), false).status, "denied");
    }
    assert.equal(routeAccess("/admin", PERMISSION_KEYS, true).status, "allowed");
  });

  it("allows the access center to every signed-in account but exposes it via permissions", () => {
    for (const kind of KINDS) {
      assert.equal(routeAccess("/permissions", permissionsFor(kind), false).status, "allowed");
    }
  });

  it("gates buyer and supplier routes by account kind", () => {
    const factory = permissionsFor("FACTORY");
    const trading = permissionsFor("TRADING_COMPANY");
    const logistics = permissionsFor("LOGISTICS");
    const consulting = permissionsFor("CONSULTING_OFFICE");

    assert.equal(routeAccess("/rfq/new", factory, false).status, "denied");
    assert.equal(routeAccess("/rfq/new", trading, false).status, "allowed");
    assert.equal(routeAccess("/factories/new", factory, false).status, "allowed");
    assert.equal(routeAccess("/factories/new", trading, false).status, "denied");
    assert.equal(routeAccess("/private-label", consulting, false).status, "allowed");
    assert.equal(routeAccess("/rfq/new", logistics, false).status, "denied");
    assert.equal(routeAccess("/business", logistics, false).status, "allowed");
  });

  it("defines every route rule with a non-empty permission requirement", () => {
    for (const rule of ROUTE_PERMISSIONS) {
      assert.ok(rule.any.length > 0, `route ${rule.prefix} has no permission requirement`);
      for (const permission of rule.any) {
        assert.ok(PERMISSION_META[permission], `route ${rule.prefix} requires unknown ${permission}`);
      }
      assert.ok(rule.labelAr.length > 0);
      assert.ok(rule.labelEn.length > 0);
    }
  });
});

describe("role-specific dashboard copy", () => {
  it("provides distinct Arabic and English copy for specialist roles", () => {
    const roles = [
      "PLATFORM_ADMIN", "QUALITY_INSPECTOR", "LOGISTICS_PROVIDER",
      "SUPPLY_CHAIN", "CONSULTING_OFFICE", "FACTORY_OWNER", "TRADER",
    ] as const;
    for (const role of roles) {
      const ar = dashboardCopy(role, "BUYER", "ar");
      const en = dashboardCopy(role, "BUYER", "en");
      assert.ok(ar.title.length > 0);
      assert.ok(en.title.length > 0);
      assert.notEqual(ar.title, en.title);
    }
  });
});
