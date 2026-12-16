import "server-only";
import { PRIME_MODEL } from "./assistant.version";
import { DEFAULT_GEMINI_MODEL, hasModelKey, listGeminiModels, modelProvider as geminiChoice, type ModelOption } from "./assistant.gemini";
import { fallbackProvider, fromGatewayChoice, gatewayChoice, gatewayProvider, hasGatewayKey, listGatewayModels } from "./assistant.gateway";
import type { ModelProvider } from "./assistant.model";

// Which model reads what the dictionary cannot: the member's pick in the chat (a Gemini model direct, or any model through the
// Vercel AI Gateway), and what happens when it fails. The picker's ids: a Gemini model is `gemini-…`, a gateway one `gw:provider/model`.

export const anyModelKey = () => hasModelKey() || hasGatewayKey();

/**
 * The picker lists the newest model of each kind the free key can use (featured); every other model is behind "Show all models".
 * Google's own "-latest" names always point at its newest Flash and Flash-Lite, both in the free tier (Pro answers "quota
 * exceeded" on a free key). The gateway's models are paid and need a card on the Vercel account: they are in the full list
 * and stand behind the pick as the automatic fallback.
 */
const FREE_LATEST = /^gemini-(flash|flash-lite)-latest$/;

export async function listModels(): Promise<ModelOption[]> {
  const [gemini, gateway] = await Promise.all([listGeminiModels(), listGatewayModels()]);
  const featured = gemini
    .filter((m) => FREE_LATEST.test(m.id))
    .map((m) => ({ id: m.id, label: m.id.includes("lite") ? "Gemini Flash-Lite" : "Gemini Flash", featured: true }))
    .sort((a, b) => a.label.length - b.label.length);
  const rest = gemini.filter((m) => !FREE_LATEST.test(m.id));
  return [...featured, ...rest, ...gateway.map((m) => ({ id: gatewayChoice(m.id), label: m.label }))];
}

/** Tries the first provider and, when it errors or times out, the second once. Another outcome (a bad answer) is not retried. */
export function withFallback(primary: ModelProvider, secondary: ModelProvider | null): ModelProvider {
  if (!secondary) return primary;
  return {
    async read(request) {
      const first = await primary.read(request);
      if (first.ok || first.outcome === "capped") return first;
      const second = await secondary.read(request);
      // the first failure is kept: without it only the fallback's error would ever be seen
      const failed = `${first.model} ${first.detail ?? first.outcome}`;
      return { ...second, detail: second.ok ? failed : `${failed}; ${second.model} ${second.detail ?? second.outcome}` };
    },
  };
}

/** The provider for the member's choice ("off" or none: no model), with the gateway as the automatic fallback. */
export function modelFor(choice?: string | null): ModelProvider | null {
  if (!choice || process.env.ASSISTANT_MODEL === "off") return null;
  // Prime (and the older "off" pick): what the dictionary cannot read goes to the usual model
  if (choice === PRIME_MODEL || choice === "off") {
    const usual = geminiChoice(process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
    return usual ? withFallback(usual, fallbackProvider()) : fallbackProvider();
  }
  const viaGateway = fromGatewayChoice(choice);
  if (viaGateway) return hasGatewayKey() ? gatewayProvider(viaGateway) : null;
  const direct = geminiChoice(choice);
  // the pick is a Gemini model: the gateway's own model stands behind it
  if (direct) return withFallback(direct, fallbackProvider());
  return null;
}
