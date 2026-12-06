import type { Prisma, PrismaClient } from "@prisma/client";
import { ApiError } from "../http";

type Db = PrismaClient | Prisma.TransactionClient;

type MembershipSnapshot = {
  id: string;
  role: string;
  status: string;
  organizationId: string;
};

type MembershipChange = {
  role?: string;
  status?: string;
  removed?: boolean;
};

export async function assertLastActiveOwner(
  db: Db,
  membership: MembershipSnapshot,
  change: MembershipChange = {},
): Promise<void> {
  const wasActiveOwner = membership.role === "OWNER" && membership.status === "ACTIVE";
  const nextRole = change.role ?? membership.role;
  const nextStatus = change.status ?? membership.status;
  const remainsActiveOwner = !change.removed && nextRole === "OWNER" && nextStatus === "ACTIVE";

  if (!wasActiveOwner || remainsActiveOwner) {
    return;
  }

  const activeOwners = await db.membership.count({
    where: {
      organizationId: membership.organizationId,
      role: "OWNER",
      status: "ACTIVE",
    },
  });

  if (activeOwners <= 1) {
    throw new ApiError(
      409,
      "يجب أن تبقى هناك عضوية مالك نشطة واحدة على الأقل",
      "LAST_OWNER",
    );
  }
}
