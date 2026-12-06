import { config } from "../config.js";

export interface EmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailDelivery {
  provider: "resend" | "console";
  id?: string;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function toHtml(text: string): string {
  return `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7">${escapeHtml(text).replaceAll("\n", "<br />")}</div>`;
}

export async function sendEmail(input: EmailInput): Promise<EmailDelivery> {
  const html = input.html ?? toHtml(input.text);
  const apiKey = config.email.resendApiKey;

  if (!apiKey) {
    console.info(`[email:console] to=${input.to} subject=${input.subject}`);
    console.info(`[email:console] ${input.text}`);
    return { provider: "console" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: config.email.from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      html,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend request failed (${response.status}): ${detail.slice(0, 500)}`);
  }

  const body = (await response.json().catch(() => ({}))) as { id?: string };
  return { provider: "resend", id: body.id };
}
