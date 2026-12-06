import { createHmac, timingSafeEqual } from "node:crypto";

import { config } from "../config.js";
import { ApiError } from "../http.js";

export interface StripeCheckoutSession {
  id: string;
  url: string | null;
}

function stripeSecret(): string {
  if (!config.stripe.secretKey) {
    throw new ApiError(503, "STRIPE_SECRET_KEY is not configured", "STRIPE_NOT_CONFIGURED");
  }
  return config.stripe.secretKey;
}

export async function createCheckoutSession(input: {
  escrowHoldId: string;
  purchaseOrderId: string;
  organizationId: string;
  amountCents: number;
  currency: string;
  successUrl?: string;
  cancelUrl?: string;
}): Promise<StripeCheckoutSession> {
  const secret = stripeSecret();
  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", input.successUrl ?? `${config.appUrl}/orders/${input.purchaseOrderId}/escrow?payment=success`);
  body.set("cancel_url", input.cancelUrl ?? `${config.appUrl}/orders/${input.purchaseOrderId}/escrow?payment=cancel`);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", input.currency.toLowerCase());
  body.set("line_items[0][price_data][unit_amount]", String(input.amountCents));
  body.set("line_items[0][price_data][product_data][name]", `Escrow ${input.purchaseOrderId}`);
  body.set("metadata[escrowHoldId]", input.escrowHoldId);
  body.set("metadata[purchaseOrderId]", input.purchaseOrderId);
  body.set("metadata[organizationId]", input.organizationId);

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const data = (await response.json().catch(() => ({}))) as { id?: string; url?: string; error?: { message?: string } };
  if (!response.ok || !data.id) {
    throw new ApiError(502, data.error?.message ?? "Stripe checkout creation failed", "STRIPE_CHECKOUT_FAILED");
  }
  return { id: data.id, url: data.url ?? null };
}

function safeEqualHex(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyStripeSignature(rawBody: Buffer, signatureHeader: string | undefined): void {
  const secret = config.stripe.webhookSecret;
  if (!secret) {
    throw new ApiError(503, "STRIPE_WEBHOOK_SECRET is not configured", "STRIPE_WEBHOOK_NOT_CONFIGURED");
  }
  if (!signatureHeader) {
    throw new ApiError(400, "Missing Stripe-Signature header", "STRIPE_SIGNATURE_MISSING");
  }
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const [k, ...rest] = part.split("=");
      return [k.trim(), rest.join("=")];
    }),
  );
  const timestamp = parts.t;
  const v1 = parts.v1;
  if (!timestamp || !v1) {
    throw new ApiError(400, "Invalid Stripe-Signature header", "STRIPE_SIGNATURE_INVALID");
  }
  const signed = `${timestamp}.${rawBody.toString("utf8")}`;
  const expected = createHmac("sha256", secret).update(signed).digest("hex");
  const candidates = signatureHeader
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));
  const ok = candidates.some((candidate) => safeEqualHex(expected, candidate));
  if (!ok) {
    throw new ApiError(400, "Stripe signature verification failed", "STRIPE_SIGNATURE_INVALID");
  }
  const ageSeconds = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (Number.isFinite(ageSeconds) && ageSeconds > 300) {
    throw new ApiError(400, "Stripe webhook timestamp too old", "STRIPE_SIGNATURE_INVALID");
  }
}
