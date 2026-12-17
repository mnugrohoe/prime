import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { checkAiProviders } = await import("./assistant.check");

const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const fake = (async (url: string | URL | Request) =>
  String(url).includes("generativelanguage")
    ? answer(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] })
    : answer(403, { error: { message: "needs a credit card" } })) as typeof fetch;

describe("checkAiProviders", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "g-secret");
    vi.stubEnv("AI_GATEWAY_API_KEY", "v-secret");
    vi.stubEnv("ASSISTANT_MODEL", "");
    vi.stubEnv("GEMINI_MODEL", "");
    vi.stubEnv("AI_GATEWAY_MODEL", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("reports each provider on its own, with the reason and no key value", async () => {
    const [gemini, gateway] = await checkAiProviders(fake);
    expect(gemini).toMatchObject({ provider: "gemini", status: "ok", key: "GEMINI_API_KEY" });
    expect(gateway).toMatchObject({ provider: "gateway", status: "failed", detail: "http 403 needs a credit card" });
    expect(JSON.stringify([gemini, gateway])).not.toContain("secret");
  });

  it("says which is missing a key, and when AI is switched off", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    vi.stubEnv("VERCEL_OIDC_TOKEN", "");
    expect((await checkAiProviders(fake)).map((c) => c.status)).toEqual(["noKey", "noKey"]);
    vi.stubEnv("ASSISTANT_MODEL", "off");
    expect((await checkAiProviders(fake)).map((c) => c.status)).toEqual(["off", "off"]);
  });
});
