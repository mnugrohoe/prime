import "server-only";
import { hasModelKey, listGeminiModels, modelProvider as geminiChoice, type ModelOption } from "./assistant.gemini";
import { fallbackProvider, fromGatewayChoice, gatewayChoice, gatewayProvider, hasGatewayKey, listGatewayModels } from "./assistant.gateway";
import type { ModelProvider } from "./assistant.model";

// Which model reads what the dictionary cannot: the member's pick in the chat (a Gemini model direct, or any model through the
// Vercel AI Gateway), and what happens when it fails. The picker's ids: a Gemini model is `gemini-…`, a gateway one `gw:provider/model`.

export const anyModelKey = () => hasModelKey() || hasGatewayKey();

/** Both lists for the picker: Gemini models straight from Google, then the gateway's. */
export async function listModels(): Promise<ModelOption[]> {
  const [gemini, gateway] = await Promise.all([listGeminiModels(), listGatewayModels()]);
  return [...gemini, ...gateway.map((m) => ({ id: gatewayChoice(m.id), label: `${m.label}` }))];
}

/** Tries the first provider and, when it errors or times out, the second once. Another outcome (a bad answer) is not retried. */
export function withFallback(primary: ModelProvider, secondary: ModelProvider | null): ModelProvider {
  if (!secondary) return primary;
  return {
    async read(request) {
      const first = await primary.read(request);
      if (first.ok || first.outcome === "capped") return first;
      return secondary.read(request);
    },
  };
}

/** The provider for the member's choice ("off" or none: no model), with the gateway as the automatic fallback. */
export function modelFor(choice?: string | null): ModelProvider | null {
  if (!choice || choice === "off" || process.env.ASSISTANT_MODEL === "off") return null;
  const viaGateway = fromGatewayChoice(choice);
  if (viaGateway) return hasGatewayKey() ? gatewayProvider(viaGateway) : null;
  const direct = geminiChoice(choice);
  // the pick is a Gemini model: the gateway's own model stands behind it
  if (direct) return withFallback(direct, fallbackProvider());
  return null;
}
