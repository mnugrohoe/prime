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
const FREE_GEMINI = ["gemini-flash-lite-latest", "gemini-flash-latest"];

export async function listModels(): Promise<ModelOption[]> {
  const [gemini, gateway] = await Promise.all([listGeminiModels(), listGatewayModels()]);
  const featured = gemini
    .filter((m) => FREE_LATEST.test(m.id))
    .map((m) => ({ id: m.id, label: m.id.includes("lite") ? "Gemini Flash-Lite" : "Gemini Flash", featured: true }))
    .sort((a, b) => a.label.length - b.label.length);
  const rest = gemini.filter((m) => !FREE_LATEST.test(m.id));
  return [...featured, ...rest, ...gateway.map((m) => ({ id: gatewayChoice(m.id), label: m.label }))];
}

/** How long a model that just failed is passed over, so the next message does not wait on it again. */
const COOL_MS = 10 * 60_000;
const cooling = new Map<string, number>();
export const resetCooling = () => cooling.clear();

/**
 * Prime's route to a model, like a router: the free ones in order, the paid gateway last. A model that errors
 * or times out (a used-up free quota answers 429) is set aside for a while and the next one is asked.
 */
export function chain(links: { id: string; provider: ModelProvider }[], now: () => number = Date.now): ModelProvider | null {
  if (links.length === 0) return null;
  return {
    async read(request) {
      const failed: string[] = [];
      // with every model set aside, all are tried again: silence is worse than a slow answer
      const open = links.filter((l) => (cooling.get(l.id) ?? 0) <= now());
      let result: Awaited<ReturnType<ModelProvider["read"]>> | null = null;
      for (const link of open.length > 0 ? open : links) {
        result = await link.provider.read(request);
        // a bad answer or a capped member is not retried: only a model that could not be reached
        if (result.ok || (result.outcome !== "error" && result.outcome !== "timeout")) break;
        cooling.set(link.id, now() + COOL_MS);
        failed.push(`${result.model || link.id} ${result.detail ?? result.outcome}`);
      }
      return failed.length > 0 ? { ...result!, detail: failed.join("; ") } : result!;
    },
  };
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
    const free = [process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, ...FREE_GEMINI];
    const links = [...new Set(free)].flatMap((id) => {
      const provider = geminiChoice(id);
      return provider ? [{ id, provider }] : [];
    });
    const paid = fallbackProvider();
    return chain(paid ? [...links, { id: "gateway", provider: paid }] : links);
  }
  const viaGateway = fromGatewayChoice(choice);
  if (viaGateway) return hasGatewayKey() ? gatewayProvider(viaGateway) : null;
  const direct = geminiChoice(choice);
  // the pick is a Gemini model: the gateway's own model stands behind it
  if (direct) return withFallback(direct, fallbackProvider());
  return null;
}
