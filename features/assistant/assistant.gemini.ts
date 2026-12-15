import "server-only";
import type { ModelProvider, ProviderResult } from "./assistant.model";

// Gemini as the first model provider (C2, Q125): one plain HTTPS call to the Generative Language API with the key
// in a header, structured JSON output, and a timeout. No SDK. The key and the model come from server env vars
// only: GEMINI_API_KEY, GEMINI_MODEL (default below) and ASSISTANT_MODEL=gemini to switch the fallback on.
// Off by default, and a missing key behaves as off. What is sent: the member's one message and the names of the
// household's accounts and categories, never a balance, history, name or email.

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const TIMEOUT_MS = 8_000;

/** The provider when the fallback is switched on and has a key, else null (the chat then answers as before). */
export function modelProvider(): ModelProvider | null {
  if (process.env.ASSISTANT_MODEL !== "gemini") return null;
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  return geminiProvider(key, process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
}

export function geminiProvider(key: string, model: string, fetcher: typeof fetch = fetch): ModelProvider {
  return {
    async read({ system, user, schema }): Promise<ProviderResult> {
      try {
        const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: user }] }],
            generationConfig: { temperature: 0, responseMimeType: "application/json", responseJsonSchema: schema },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!response.ok) return { ok: false, outcome: "error", model };
        const body = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };
        const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        if (!text) return { ok: false, outcome: "error", model };
        return { ok: true, text, model, tokensIn: body.usageMetadata?.promptTokenCount ?? null, tokensOut: body.usageMetadata?.candidatesTokenCount ?? null };
      } catch (error) {
        return { ok: false, outcome: error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError") ? "timeout" : "error", model };
      }
    },
  };
}
