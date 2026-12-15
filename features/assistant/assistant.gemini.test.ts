import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { geminiProvider, modelProvider } = await import("./assistant.gemini");

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("Gemini provider", () => {
  it("sends the key in a header, asks for JSON, and reads the text and the tokens", async () => {
    const fetcher = vi.fn(async () => reply({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }], usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 3 } }));
    const result = await geminiProvider("KEY", "gemini-x", fetcher as unknown as typeof fetch).read({ system: "s", user: "u", schema: { type: "object" } });
    expect(result).toEqual({ ok: true, text: '{"a":1}', model: "gemini-x", tokensIn: 7, tokensOut: 3 });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/models/gemini-x:generateContent");
    // the key is a header, never in the URL
    expect(url).not.toContain("KEY");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("KEY");
    expect(JSON.parse(init.body as string).generationConfig).toMatchObject({ responseMimeType: "application/json", temperature: 0 });
  });
  it("a refused call, an empty answer and a network failure are errors; an abort is a timeout", async () => {
    const run = (fetcher: unknown) => geminiProvider("K", "m", fetcher as typeof fetch).read({ system: "", user: "", schema: {} });
    expect(await run(async () => reply({}, 429))).toMatchObject({ ok: false, outcome: "error" });
    expect(await run(async () => reply({ candidates: [] }))).toMatchObject({ ok: false, outcome: "error" });
    expect(await run(async () => { throw new TypeError("fetch failed"); })).toMatchObject({ ok: false, outcome: "error" });
    expect(await run(async () => { throw new DOMException("t", "TimeoutError"); })).toMatchObject({ ok: false, outcome: "timeout" });
  });
  it("is off unless switched on and given a key", () => {
    const keep = { ...process.env };
    delete process.env.ASSISTANT_MODEL;
    delete process.env.GEMINI_API_KEY;
    expect(modelProvider()).toBeNull();
    process.env.ASSISTANT_MODEL = "gemini";
    expect(modelProvider()).toBeNull();
    process.env.GEMINI_API_KEY = "k";
    expect(modelProvider()).not.toBeNull();
    process.env = keep;
  });
});
