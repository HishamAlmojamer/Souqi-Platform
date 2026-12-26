import type { BusinessRole, MembershipRole } from "@prisma/client";
import type { AccessContext } from "../auth";
import { ApiError } from "../http";
import {
  effectivePermissions as sharedEffectivePermissions,
  hasPermission as sharedHasPermission,
  type PermissionContext as SharedPermissionContext,
} from "../../shared/permissions.js";

export * from "../../shared/permissions.js";

export type PermissionContext = SharedPermissionContext;

export function effectivePermissions(context: PermissionContext): readonly import("../../shared/permissions.js").PermissionKey[] {
  return sharedEffectivePermissions(context);
}

export function hasPermission(context: PermissionContext, permission: import("../../shared/permissions.js").PermissionKey): boolean {
  return sharedHasPermission(context, permission);
}

export function assertPermission(
  context: PermissionContext,
  permission: import("../../shared/permissions.js").PermissionKey,
): void {
  if (!hasPermission(context, permission)) {
    throw new ApiError(403, "لا تملك الصلاحية المطلوبة لهذا الإجراء", "FORBIDDEN");
  }
}

export function isAdminBusinessRole(role: BusinessRole | null | undefined): boolean {
  return role === "SUPER_ADMIN" || role === "ADMINISTRATOR";
}

export const ROLE_SETS = {
  manageOrganization: ["OWNER", "ADMIN"],
  manageMembers: ["OWNER", "ADMIN"],
  manageSupplierProfile: ["OWNER", "ADMIN", "QUALITY"],
  verifySupplier: ["OWNER", "ADMIN"],
  manageSchema: ["OWNER", "ADMIN"],
  createRfq: ["OWNER", "ADMIN", "MEMBER"],
  inviteSupplier: ["OWNER", "ADMIN", "MEMBER"],
  submitQuote: ["OWNER", "ADMIN", "MEMBER"],
  awardQuote: ["OWNER", "ADMIN"],
  manageProduction: ["OWNER", "ADMIN", "MEMBER", "QUALITY"],
  uploadEvidence: ["OWNER", "ADMIN", "MEMBER", "QUALITY"],
  manageProduct: ["OWNER", "ADMIN"],
  manageInspection: ["OWNER", "ADMIN", "QUALITY"],
  useMessaging: ["OWNER", "ADMIN", "MEMBER", "QUALITY"],
  manageEscrow: ["OWNER", "ADMIN"],
  manageShipment: ["OWNER", "ADMIN", "MEMBER", "QUALITY"],
  manageFactory: ["OWNER", "ADMIN", "MEMBER"],
  manageManufacturing: ["OWNER", "ADMIN", "MEMBER", "QUALITY"],
  manageOrder: ["OWNER", "ADMIN", "MEMBER"],
} as const satisfies Record<string, readonly MembershipRole[]>;

export function hasRole(
  context: Pick<AccessContext, "role" | "isPlatformAdmin">,
  roles: readonly MembershipRole[],
): boolean {
  return context.isPlatformAdmin || roles.includes(context.role);
}

export function assertRole(
  context: Pick<AccessContext, "role" | "isPlatformAdmin">,
  roles: readonly MembershipRole[],
): void {
  if (!hasRole(context, roles)) {
    throw new ApiError(403, "دورك لا يسمح بهذا الإجراء", "FORBIDDEN");
  }
}
