import { Router } from "express";

import { authenticate } from "../auth.js";
import { asyncRoute } from "../http.js";
import { integrationStatus } from "../services/integrations.js";

export const integrationsRouter = Router();

integrationsRouter.use(authenticate);

integrationsRouter.get(
  "/integrations/status",
  asyncRoute(async (_req, res) => {
    res.json({ integrations: integrationStatus() });
  }),
);
