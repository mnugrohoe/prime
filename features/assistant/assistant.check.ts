import "server-only";
import { z } from "zod";
import { DEFAULT_GEMINI_MODEL, geminiProvider } from "./assistant.gemini";
import { DEFAULT_GATEWAY_MODEL, gatewayProvider, isGatewayModelId } from "./assistant.gateway";
import type { ModelProvider } from "./assistant.model";

// Settings → Developer: asks each AI provider one tiny question, so a wrong key, a used-up quota or a missing card shows
// its own reason. It calls the providers directly, never the chat's chain: a failed check must not set a model aside.
// Listing the models would not do: it answers even when writing does not.

const TIMEOUT_MS = 10_000;

export interface AiCheck {
  provider: "gemini" | "gateway";
  status: "ok" | "failed" | "noKey" | "off";
  model: string;
  /** The env var the credential came from, or the one to set. Never its value. */
  key: string;
  ms: number;
  detail: string;
}

function pingSchema(): object {
  const schema = { ...(z.toJSONSchema(z.object({ ok: z.boolean() })) as Record<string, unknown>) };
  delete schema.$schema;
  return schema;
}

async function check(provider: AiCheck["provider"], model: string, key: string, link: ModelProvider | null): Promise<AiCheck> {
  const base = { provider, model, key, ms: 0, detail: "" };
  if (process.env.ASSISTANT_MODEL === "off") return { ...base, status: "off" };
  if (!link) return { ...base, status: "noKey" };
  const started = Date.now();
  const result = await link.read({ system: 'Answer with {"ok": true}.', user: "ping", schema: pingSchema(), timeoutMs: TIMEOUT_MS });
  const ms = Date.now() - started;
  return result.ok ? { ...base, status: "ok", ms } : { ...base, status: "failed", ms, detail: result.detail ?? result.outcome };
}

export async function checkAiProviders(fetcher: typeof fetch = fetch): Promise<AiCheck[]> {
  const geminiKey = process.env.GEMINI_API_KEY;
  const geminiModel = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const gatewayKey = process.env.AI_GATEWAY_API_KEY ? "AI_GATEWAY_API_KEY" : process.env.VERCEL_OIDC_TOKEN ? "VERCEL_OIDC_TOKEN" : null;
  const named = process.env.AI_GATEWAY_MODEL;
  const gatewayModel = named && isGatewayModelId(named) ? named : DEFAULT_GATEWAY_MODEL;
  return Promise.all([
    check("gemini", geminiModel, "GEMINI_API_KEY", geminiKey ? geminiProvider(geminiKey, geminiModel, fetcher) : null),
    check("gateway", gatewayModel, gatewayKey ?? "AI_GATEWAY_API_KEY", gatewayKey ? gatewayProvider(gatewayModel, fetcher) : null),
  ]);
}
