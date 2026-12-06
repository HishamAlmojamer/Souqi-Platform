import { config } from "../config";
import { ApiError } from "../http";

export type AiCitation = {
  type: "product" | "factory" | "supplier" | "rfq" | "purchaseOrder";
  id: string;
  title: string;
  href: string;
};

export type AiGenerateInput = {
  systemPrompt: string;
  context: string;
  history: { role: "user" | "model"; content: string }[];
  locale: "ar" | "en";
  citations: AiCitation[];
};

export type AiGenerateResult = {
  content: string;
  provider: string;
  model: string;
  promptTokens: number;
  outputTokens: number;
};

export type AiProvider = {
  name: string;
  model: string;
  configured: boolean;
  generate: (input: AiGenerateInput) => Promise<AiGenerateResult>;
};

function approximateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

const extractiveProvider: AiProvider = {
  name: "platform-fallback",
  model: "context-extractive-v1",
  configured: false,
  async generate(input) {
    const heading = input.locale === "ar"
      ? "إليك ما توفر في بيانات المنصة المصرح بها:"
      : "Here is what is available in the authorized platform data:";
    const sources = input.citations.length
      ? input.citations.map((citation, index) => `${index + 1}. ${citation.title} (${citation.type}) — ${citation.href}`).join("\n")
      : input.locale === "ar"
        ? "لم أجد بيانات مطابقة. جرّب كلمات مختلفة أو أنشئ طلب عرض سعر."
        : "No matching records were found. Try different keywords or create an RFQ.";
    const content = `${heading}\n\n${input.context}\n\n${sources}`;
    return {
      content,
      provider: extractiveProvider.name,
      model: extractiveProvider.model,
      promptTokens: approximateTokens(`${input.systemPrompt}\n${input.context}\n${input.history.map((item) => item.content).join("\n")}`),
      outputTokens: approximateTokens(content),
    };
  },
};

const geminiProvider: AiProvider = {
  name: "gemini",
  model: config.ai.geminiModel,
  configured: Boolean(config.ai.geminiApiKey),
  async generate(input) {
    const apiKey = config.ai.geminiApiKey;
    if (!apiKey) throw new ApiError(503, "خدمة الذكاء الاصطناعي غير مهيأة.", "AI_NOT_CONFIGURED");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.ai.geminiModel)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: input.systemPrompt }] },
            contents: input.history.map((message) => ({
              role: message.role,
              parts: [{ text: message.content }],
            })),
            generationConfig: { temperature: 0.2, maxOutputTokens: 900 },
          }),
          signal: controller.signal,
        },
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new ApiError(502, "تعذر الحصول على رد من خدمة الذكاء الاصطناعي.", "AI_PROVIDER_ERROR", { status: response.status, detail: detail.slice(0, 300) });
      }
      const payload = await response.json() as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      const content = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
      if (!content) throw new ApiError(502, "رد فارغ من خدمة الذكاء الاصطناعي.", "AI_EMPTY_RESPONSE");
      return {
        content,
        provider: geminiProvider.name,
        model: config.ai.geminiModel,
        promptTokens: payload.usageMetadata?.promptTokenCount ?? approximateTokens(input.context),
        outputTokens: payload.usageMetadata?.candidatesTokenCount ?? approximateTokens(content),
      };
    } catch (cause) {
      if (cause instanceof ApiError) throw cause;
      throw new ApiError(502, "تعذر الاتصال بخدمة الذكاء الاصطناعي.", "AI_PROVIDER_UNAVAILABLE");
    } finally {
      clearTimeout(timeout);
    }
  },
};

export function getAiProvider(): AiProvider {
  return config.ai.geminiApiKey ? geminiProvider : extractiveProvider;
}

export function aiProviderStatus(): { provider: string; model: string; configured: boolean } {
  const provider = getAiProvider();
  return { provider: provider.name, model: provider.model, configured: provider.configured };
}
