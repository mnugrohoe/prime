import { describe, expect, it, vi } from "vitest";
import type { ModelProvider } from "./assistant.model";

vi.mock("server-only", () => ({}));

const { fromGatewayChoice, gatewayChoice, gatewayProvider, isGatewayModelId, listGatewayModels } = await import("./assistant.gateway");
const { chain, modelFor, resetCooling, withFallback } = await import("./assistant.models");

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const env = (values: Record<string, string | undefined>) => {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
};

describe("AI Gateway provider", () => {
  it("posts a json_schema request with the key as a bearer header, and reads the text and tokens", async () => {
    env({ AI_GATEWAY_API_KEY: "KEY", ASSISTANT_MODEL: undefined });
    const fetcher = vi.fn(async () => reply({ choices: [{ message: { content: '{"a":1}' } }], usage: { prompt_tokens: 9, completion_tokens: 2 } }));
    const result = await gatewayProvider("google/gemini-3-flash", fetcher as unknown as typeof fetch).read({ system: "s", user: "u", schema: { type: "object" } });
    expect(result).toEqual({ ok: true, text: '{"a":1}', model: "gw:google/gemini-3-flash", tokensIn: 9, tokensOut: 2 });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer KEY");
    const body = JSON.parse(init.body as string);
    expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
    expect(body.messages.map((m: { role: string }) => m.role)).toEqual(["system", "user"]);
  });
  it("a refused call, an empty answer, a network failure and an abort are outcomes, never throws", async () => {
    env({ AI_GATEWAY_API_KEY: "KEY" });
    const run = (fetcher: unknown) => gatewayProvider("a/b", fetcher as typeof fetch).read({ system: "", user: "", schema: {} });
    expect(await run(async () => reply({}, 402))).toMatchObject({ ok: false, outcome: "error" });
    expect(await run(async () => reply({ choices: [] }))).toMatchObject({ ok: false, outcome: "error" });
    expect(await run(async () => { throw new TypeError("fetch failed"); })).toMatchObject({ ok: false, outcome: "error" });
    expect(await run(async () => { throw new DOMException("t", "TimeoutError"); })).toMatchObject({ ok: false, outcome: "timeout" });
  });
  it("ids are provider/model only, and the picker's gw: prefix round-trips", () => {
    expect(isGatewayModelId("google/gemini-3-flash")).toBe(true);
    expect(isGatewayModelId("anthropic/claude-sonnet-5")).toBe(true);
    for (const bad of ["gemini-3", "a/../b", "https://x/y", "a/b c", "/b", ""]) expect(isGatewayModelId(bad)).toBe(false);
    expect(fromGatewayChoice(gatewayChoice("openai/gpt-5"))).toBe("openai/gpt-5");
    expect(fromGatewayChoice("gemini-2.5-flash")).toBeNull();
    expect(fromGatewayChoice("gw:../x")).toBeNull();
    // only what the picker offers (S9): another family or a non-text model is refused
    expect(fromGatewayChoice("gw:xai/grok-4")).toBeNull();
    expect(fromGatewayChoice("gw:openai/text-embedding-3-large")).toBeNull();
    expect(fromGatewayChoice("gw:anthropic/claude-sonnet-4.5")).toBe("anthropic/claude-sonnet-4.5");
  });
  it("lists language models of a few families, without embeddings or images", async () => {
    env({ AI_GATEWAY_API_KEY: "KEY", ASSISTANT_MODEL: undefined });
    const data = [
      { id: "google/gemini-3-flash", name: "Gemini 3 Flash", type: "language" },
      { id: "google/text-embedding-5", type: "embedding" },
      { id: "openai/gpt-image-2", type: "language" },
      { id: "anthropic/claude-sonnet-5", name: "Claude Sonnet 5", type: "language" },
      { id: "mistral/large", type: "language" },
    ];
    const options = await listGatewayModels((async () => reply({ data })) as unknown as typeof fetch);
    expect(options.map((o) => o.id)).toEqual(["anthropic/claude-sonnet-5", "google/gemini-3-flash"]);
  });
});

describe("which provider answers", () => {
  const ok = { read: vi.fn(async () => ({ ok: true as const, text: "{}", model: "first", tokensIn: null, tokensOut: null })) };
  const bad = (outcome: "error" | "timeout" | "capped") => ({ read: vi.fn(async () => ({ ok: false as const, outcome, model: "first" })) });
  const second = () => ({ read: vi.fn(async () => ({ ok: true as const, text: "{}", model: "second", tokensIn: null, tokensOut: null })) });
  const request = { system: "", user: "", schema: {} };

  it("the second one answers when the first errors or times out, never when it answered or was capped", async () => {
    expect((await withFallback(ok, second()).read(request)).ok && "first").toBe("first");
    const s = second();
    expect(await withFallback(bad("error"), s).read(request)).toMatchObject({ ok: true, model: "second" });
    expect(await withFallback(bad("timeout"), second()).read(request)).toMatchObject({ ok: true, model: "second" });
    const capped = second();
    expect(await withFallback(bad("capped"), capped).read(request)).toMatchObject({ ok: false, outcome: "capped" });
    expect(capped.read).not.toHaveBeenCalled();
  });
  it("Prime uses the usual model; no pick or the kill switch means none; a gateway pick needs a credential", () => {
    env({ GEMINI_API_KEY: "g", AI_GATEWAY_API_KEY: "k", ASSISTANT_MODEL: undefined });
    expect(modelFor("prime")).not.toBeNull();
    expect(modelFor("off")).not.toBeNull();
    expect(modelFor(undefined)).toBeNull();
    expect(modelFor("gw:google/gemini-3-flash")).not.toBeNull();
    expect(modelFor("gemini-3-flash")).not.toBeNull();
    env({ ASSISTANT_MODEL: "off" });
    expect(modelFor("gemini-3-flash")).toBeNull();
    expect(modelFor("prime")).toBeNull();
    env({ ASSISTANT_MODEL: undefined, AI_GATEWAY_API_KEY: undefined, VERCEL_OIDC_TOKEN: undefined });
    expect(modelFor("gw:google/gemini-3-flash")).toBeNull();
  });
});

describe("Prime's chain of models", () => {
  const link = (id: string, ok: boolean) => ({ id, provider: { read: vi.fn(async () => (ok ? { ok: true as const, text: "{}", model: id, tokensIn: null, tokensOut: null } : { ok: false as const, outcome: "error" as const, model: id, detail: "http 429" })) } });
  const request = { system: "", user: "", schema: {} };
  it("moves to the next model and leaves the failed one alone for ten minutes", async () => {
    resetCooling();
    const [first, second] = [link("a", false), link("b", true)];
    let time = 0;
    const prime = chain([first, second], () => time)!;
    expect(await prime.read(request)).toMatchObject({ ok: true, model: "b", detail: "a http 429" });
    await prime.read(request);
    expect(first.provider.read).toHaveBeenCalledTimes(1);
    time = 11 * 60_000;
    await prime.read(request);
    expect(first.provider.read).toHaveBeenCalledTimes(2);
  });
  it("tries them all again when every one is set aside, and is nothing with no model", async () => {
    resetCooling();
    const only = link("a", false);
    const prime = chain([only], () => 0)!;
    await prime.read(request);
    await prime.read(request);
    expect(only.provider.read).toHaveBeenCalledTimes(2);
    expect(chain([])).toBeNull();
  });
});

describe("a failed call says why", () => {
  it("keeps the status and the provider's message, and both failures when the fallback fails too", async () => {
    const refused = async () => new Response(JSON.stringify({ error: { message: "card required" } }), { status: 402 });
    const second = gatewayProvider("google/gemini-3-flash", refused as unknown as typeof fetch);
    const first: ModelProvider = { read: async () => ({ ok: false, outcome: "error", model: "gemini-x", detail: "http 429" }) };
    const result = await withFallback(first, second).read({ system: "", user: "", schema: {} });
    expect(result.detail).toBe("gemini-x http 429; gw:google/gemini-3-flash http 402 card required");
  });
});
