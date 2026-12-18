import { config } from "../config.js";
import { ApiError } from "../http.js";

/**
 * Single source of truth for external integration readiness.
 *
 * The platform runs with safe, explicitly documented fallbacks when a provider
 * is not configured. This module exposes the current mode so clients and
 * operators can see which flows are live, sandboxed or simulated, and gives
 * future providers a guard to call before attempting a real request.
 */
export type IntegrationName = "payments" | "storage" | "email" | "ai" | "messaging" | "logistics";
export type IntegrationMode = "demo" | "sandbox" | "live" | "internal";

export interface IntegrationDescriptor {
  name: IntegrationName;
  mode: IntegrationMode;
  configured: boolean;
  description: string;
}

export function integrationStatus(): IntegrationDescriptor[] {
  const escrowMode = (process.env.ESCROW_MODE ?? "DEMO").toUpperCase();
  const stripeConfigured = Boolean(config.stripe.secretKey && config.stripe.webhookSecret);
  const storageConfigured = config.storage.mode === "r2";

  return [
    {
      name: "payments",
      mode: stripeConfigured && escrowMode === "STRIPE_SANDBOX" ? "sandbox" : "demo",
      configured: stripeConfigured,
      description: stripeConfigured
        ? "Stripe checkout and webhook verification are available for escrow funding."
        : "Escrow funding is simulated locally; no charge is created.",
    },
    {
      name: "storage",
      mode: storageConfigured ? "live" : "internal",
      configured: storageConfigured,
      description: storageConfigured
        ? "Presigned uploads use Cloudflare R2."
        : "File uploads are disabled; text-only RFQs remain available.",
    },
    {
      name: "email",
      mode: config.email.resendApiKey ? "live" : "demo",
      configured: Boolean(config.email.resendApiKey),
      description: config.email.resendApiKey
        ? "Outbox notifications are delivered through Resend."
        : "Outbox notifications are recorded in-app; email delivery is logged locally.",
    },
    {
      name: "ai",
      mode: config.ai.geminiApiKey ? "live" : "demo",
      configured: Boolean(config.ai.geminiApiKey),
      description: config.ai.geminiApiKey
        ? `Gemini responses use ${config.ai.geminiModel}.`
        : "AI assistant returns a deterministic fallback without calling Gemini.",
    },
    {
      name: "messaging",
      mode: "internal",
      configured: true,
      description: "Authenticated REST messaging with short polling (no WebSocket transport).",
    },
    {
      name: "logistics",
      mode: "internal",
      configured: true,
      description: "Carrier-agnostic shipment events recorded on the platform; no external tracking provider.",
    },
  ];
}

/** Guard for provider-backed code paths. Throws a typed 503 when keys are absent. */
export function assertIntegrationConfigured(name: IntegrationName): void {
  const integration = integrationStatus().find((item) => item.name === name);
  if (!integration || !integration.configured) {
    throw new ApiError(503, `${name} integration is not configured`, "INTEGRATION_NOT_CONFIGURED", { name });
  }
}
