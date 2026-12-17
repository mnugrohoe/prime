import "server-only";
import { httpDetail, type ModelProvider, type ProviderResult } from "./assistant.model";

// Vercel AI Gateway as a model provider (C2, Q125): one OpenAI-compatible endpoint in front of many providers, one key, one
// bill, with costs and budgets on Vercel's side. Plain HTTPS like the Gemini one, no SDK. The key is a server env var
// (AI_GATEWAY_API_KEY); on Vercel itself the deployment's own token (VERCEL_OIDC_TOKEN) works with no key at all. It is
// the second provider: the member can pick one of its models in the chat, and when the picked Gemini model fails the
// reading is tried once through AI_GATEWAY_MODEL (the automatic fallback).

const API = "https://ai-gateway.vercel.sh/v1";
const TIMEOUT_MS = 5_000;

/** The fallback model when none is named: a small, quick one. */
export const DEFAULT_GATEWAY_MODEL = "google/gemini-3-flash";

const credential = () => process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || "";
export const hasGatewayKey = () => Boolean(credential()) && process.env.ASSISTANT_MODEL !== "off";

/** A gateway model id is `provider/model`, so no choice can reach another path or host. */
export const isGatewayModelId = (id: string) => /^[a-z0-9][a-z0-9-]{0,30}\/[a-z0-9][a-z0-9.:-]{0,60}$/.test(id);

/** The chat's picker writes a gateway model as `gw:provider/model`, to tell it from a Gemini one. */
export const gatewayChoice = (id: string) => `gw:${id}`;
export const fromGatewayChoice = (choice: string): string | null => (choice.startsWith("gw:") && offeredGatewayModel(choice.slice(3)) ? choice.slice(3) : null);

export function gatewayProvider(model: string, fetcher: typeof fetch = fetch): ModelProvider {
  return {
    async read({ system, user, schema, timeoutMs }): Promise<ProviderResult> {
      try {
        const response = await fetcher(`${API}/chat/completions`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${credential()}` },
          body: JSON.stringify({
            model,
            temperature: 0,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            response_format: { type: "json_schema", json_schema: { name: "reading", strict: true, schema } },
          }),
          signal: AbortSignal.timeout(timeoutMs ?? TIMEOUT_MS),
        });
        if (!response.ok) return { ok: false, outcome: "error", model: `gw:${model}`, detail: await httpDetail(response) };
        const body = (await response.json()) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
        const text = body.choices?.[0]?.message?.content ?? "";
        if (!text) return { ok: false, outcome: "error", model: `gw:${model}`, detail: "empty answer" };
        return { ok: true, text, model: `gw:${model}`, tokensIn: body.usage?.prompt_tokens ?? null, tokensOut: body.usage?.completion_tokens ?? null };
      } catch (error) {
        return { ok: false, outcome: error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError") ? "timeout" : "error", model: `gw:${model}`, detail: error instanceof Error ? error.name : "unknown" };
      }
    },
  };
}

export interface GatewayOption {
  id: string;
  label: string;
}

let listed: { at: number; options: GatewayOption[] } | null = null;
// the picker stays short: the families a household chat is likely to want
const FAMILIES = ["google/", "anthropic/", "openai/"];

/**
 * A gateway model the picker offers: a text model of one of those families. The chat accepts only these, so a direct call cannot
 * pick any other model the gateway sells on the household's bill (audit S9, 2026-12-17).
 */
export function offeredGatewayModel(id: string, type?: string): boolean {
  return (
    isGatewayModelId(id) &&
    FAMILIES.some((family) => id.startsWith(family)) &&
    (!type || type === "language") &&
    !/embed|image|video|tts|transcri|audio|speech|realtime|moderation|gemma|batch/.test(id)
  );
}

/** The text models the gateway offers from a few families (an hour in memory); empty without a credential or when the call fails. */
export async function listGatewayModels(fetcher: typeof fetch = fetch): Promise<GatewayOption[]> {
  if (!hasGatewayKey()) return [];
  if (listed && Date.now() - listed.at < 3_600_000) return listed.options;
  try {
    const response = await fetcher(`${API}/models`, { headers: { authorization: `Bearer ${credential()}` }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return [];
    const body = (await response.json()) as { data?: { id?: string; name?: string; type?: string }[] };
    const options = (body.data ?? [])
      .filter((m) => m.id && offeredGatewayModel(m.id, m.type))
      .map((m) => ({ id: m.id!, label: m.name || m.id! }))
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, 40);
    listed = { at: Date.now(), options };
    return options;
  } catch {
    return [];
  }
}

/** The model the automatic fallback uses, or null when there is no credential. */
export function fallbackProvider(): ModelProvider | null {
  if (!hasGatewayKey()) return null;
  const named = process.env.AI_GATEWAY_MODEL;
  return gatewayProvider(named && isGatewayModelId(named) ? named : DEFAULT_GATEWAY_MODEL);
}
