import { Router } from "express";

import { authenticate, requireAccount, requireOrgAccess } from "../auth.js";
import { writeAudit } from "../domain/events.js";
import { assertPermission, type PermissionKey } from "../domain/permissions.js";
import { asyncRoute } from "../http.js";
import { createUploadUrl, storageMode, type UploadPurpose } from "../services/storage.js";
import { uploadRequestSchema } from "../validation.js";

const PURPOSE_PERMISSIONS: Record<UploadPurpose, PermissionKey> = {
  "rfq-attachments": "rfq.manage",
  evidence: "evidence.upload",
  "product-media": "product.manage",
  "inspection-reports": "inspection.manage",
  "factory-documents": "factory.manage",
};

export const uploadsRouter = Router();

uploadsRouter.get(
  "/uploads/config",
  asyncRoute(async (_req, res) => {
    const mode = storageMode();
    res.json({ mode, configured: mode === "r2" });
  }),
);

uploadsRouter.use(authenticate);

uploadsRouter.post(
  "/uploads/presign",
  asyncRoute(async (req, res) => {
    const input = uploadRequestSchema.parse(req.body);
    const context = await requireOrgAccess(req, input.organizationId);
    assertPermission(context, PURPOSE_PERMISSIONS[input.purpose]);

    const upload = await createUploadUrl(input);
    const account = requireAccount(req);
    await writeAudit({
      actorAccountId: account.id,
      organizationId: input.organizationId,
      action: "UPLOAD_URL_ISSUED",
      resourceType: "Object",
      resourceId: upload.objectKey,
      metadata: {
        purpose: input.purpose,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
      },
    });
    res.status(201).json({ upload, storage: storageMode() });
  }),
);
