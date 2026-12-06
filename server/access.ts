import { requireAccount } from "./auth.js";
import { prisma } from "./db.js";
import { ApiError } from "./http.js";

export async function requirePurchaseOrderAccess(
  req: Parameters<typeof requireAccount>[0],
  purchaseOrderId: string,
) {
  const account = requireAccount(req);
  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id: purchaseOrderId },
    select: { id: true, buyerOrgId: true, supplierOrgId: true },
  });
  if (!purchaseOrder) {
    throw new ApiError(404, "أمر الشراء غير موجود", "NOT_FOUND");
  }
  if (account.isPlatformAdmin) {
    return purchaseOrder;
  }

  const memberships = await prisma.membership.findMany({
    where: { accountId: account.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  const organizationIds = memberships.map((membership) => membership.organizationId);
  if (
    !organizationIds.includes(purchaseOrder.buyerOrgId) &&
    !organizationIds.includes(purchaseOrder.supplierOrgId)
  ) {
    throw new ApiError(403, "غير مسموح لك بالوصول إلى أمر الشراء هذا", "FORBIDDEN");
  }
  return purchaseOrder;
}
