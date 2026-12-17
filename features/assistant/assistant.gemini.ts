import "server-only";
import { httpDetail, type ModelProvider, type ProviderResult } from "./assistant.model";

// Gemini as the first model provider (C2, Q125): one plain HTTPS call to the Generative Language API with the key
// in a header, structured JSON output, and a timeout. No SDK. The key is a server env var (GEMINI_API_KEY); the model
// is the member's choice in the chat (a selector like Claude's, filled from the API's own list, so a new model
// appears without a code change). GEMINI_MODEL only sets the model used when none is chosen. The member's default is
// "off" (dictionary only); ASSISTANT_MODEL=off is a kill switch for everyone. What is sent: the message,
// the member's previous line (Q129) and the names of the household's accounts and categories; never a balance,
// older history, name or email.

export const DEFAULT_GEMINI_MODEL = "gemini-flash-lite-latest";
// short: a member waiting on a reply should not wait longer than this for a guess the dictionary could not make
const TIMEOUT_MS = 5_000;
const API = "https://generativelanguage.googleapis.com/v1beta";

/** A model id the API could have: letters, digits, dots and dashes, so no choice can reach another path. */
export const isModelId = (id: string) => /^gemini-[a-z0-9][a-z0-9.-]{0,60}$/.test(id);

// Google's own "-latest" names are always allowed: the picker features them
const FREE_IDS = new Set(["gemini-flash-lite-latest", "gemini-flash-latest"]);

/** Model kinds the picker leaves out: not for reading text. */
const NOT_TEXT = /embedding|tts|image|live|audio|robotics|computer-use|vision|transcribe|nano-banana|omni|customtools/;

/**
 * Whether a picked id is one the picker could offer: a text model by name and, once this server has listed the key's models,
 * one of them (Cloudflare audit F-8f1478dc78). Anything else falls back to the usual model.
 */
export function offeredGeminiModel(id: string): boolean {
  if (!isModelId(id) || NOT_TEXT.test(id)) return false;
  return !listed || listed.options.some((option) => option.id === id) || FREE_IDS.has(id);
}


export const hasModelKey = () => Boolean(process.env.GEMINI_API_KEY) && process.env.ASSISTANT_MODEL !== "off";

/** The provider for the member's choice ("off" or nothing: none), or null without a key or when switched off. */
export function modelProvider(choice?: string | null): ModelProvider | null {
  if (!hasModelKey() || !choice || choice === "off") return null;
  const key = process.env.GEMINI_API_KEY!;
  const usual = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  return geminiProvider(key, choice === usual || offeredGeminiModel(choice) ? choice : usual);
}

export interface ModelOption {
  id: string;
  label: string;
  /** Shown in the picker itself; the rest are behind "Show all models". */
  featured?: boolean;
}

let listed: { at: number; options: ModelOption[] } | null = null;

/** The models the key can use for text, from the API's own list (an hour in memory), newest names first. Empty without a key or when the call fails. */
export async function listGeminiModels(fetcher: typeof fetch = fetch): Promise<ModelOption[]> {
  if (!hasModelKey()) return [];
  if (listed && Date.now() - listed.at < 3_600_000) return listed.options;
  try {
    const response = await fetcher(`${API}/models?pageSize=100`, { headers: { "x-goog-api-key": process.env.GEMINI_API_KEY! }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return [];
    const body = (await response.json()) as { models?: { name?: string; displayName?: string; supportedGenerationMethods?: string[] }[] };
    const options = (body.models ?? [])
      .filter((m) => m.name?.startsWith("models/gemini-") && m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => ({ id: m.name!.slice("models/".length), label: m.displayName || m.name!.slice("models/".length) }))
      .filter((m) => isModelId(m.id) && !NOT_TEXT.test(m.id))
      .sort((x, y) => y.id.localeCompare(x.id));
    listed = { at: Date.now(), options };
    return options;
  } catch {
    return [];
  }
}

export function geminiProvider(key: string, model: string, fetcher: typeof fetch = fetch): ModelProvider {
  return {
    async read({ system, user, schema, timeoutMs }): Promise<ProviderResult> {
      try {
        const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: user }] }],
            generationConfig: { temperature: 0, responseMimeType: "application/json", responseJsonSchema: schema },
          }),
          signal: AbortSignal.timeout(timeoutMs ?? TIMEOUT_MS),
        });
        if (!response.ok) return { ok: false, outcome: "error", model, detail: await httpDetail(response) };
        const body = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };
        const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        if (!text) return { ok: false, outcome: "error", model, detail: "empty answer" };
        return { ok: true, text, model, tokensIn: body.usageMetadata?.promptTokenCount ?? null, tokensOut: body.usageMetadata?.candidatesTokenCount ?? null };
      } catch (error) {
        return { ok: false, outcome: error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError") ? "timeout" : "error", model, detail: error instanceof Error ? error.name : "unknown" };
      }
    },
  };
}
