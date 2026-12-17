import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { geminiProvider, isModelId, listGeminiModels, modelProvider, offeredGeminiModel } = await import("./assistant.gemini");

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
  it("is off unless a model is picked, a key is set and nothing switched it off", () => {
    const keep = { ...process.env };
    delete process.env.GEMINI_API_KEY;
    delete process.env.ASSISTANT_MODEL;
    expect(modelProvider("gemini-2.5-flash")).toBeNull();
    process.env.GEMINI_API_KEY = "k";
    expect(modelProvider()).toBeNull();
    expect(modelProvider("off")).toBeNull();
    expect(modelProvider("gemini-2.5-flash")).not.toBeNull();
    process.env.ASSISTANT_MODEL = "off";
    expect(modelProvider("gemini-2.5-flash")).toBeNull();
    process.env = keep;
  });
  it("a model id can only be a gemini name, never a path", () => {
    expect(isModelId("gemini-2.5-flash")).toBe(true);
    expect(isModelId("gemini-3-pro-preview")).toBe(true);
    for (const bad of ["../x", "gemini-1/../x", "gpt-4", "gemini-", "gemini-a b", ""]) expect(isModelId(bad)).toBe(false);
  });
  it("lists the text models the key can use, newest names first, without embedding or image models", async () => {
    const keep = { ...process.env };
    process.env.GEMINI_API_KEY = "k";
    delete process.env.ASSISTANT_MODEL;
    const models = [
      { name: "models/gemini-2.5-flash", displayName: "Gemini 2.5 Flash", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemini-3-flash", displayName: "Gemini 3 Flash", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemini-embedding-001", supportedGenerationMethods: ["embedContent"] },
      { name: "models/gemini-2.5-flash-image", supportedGenerationMethods: ["generateContent"] },
      { name: "models/imagen-4", supportedGenerationMethods: ["predict"] },
    ];
    const fetcher = vi.fn(async () => reply({ models }));
    const options = await listGeminiModels(fetcher as unknown as typeof fetch);
    expect(options.map((o) => o.id)).toEqual(["gemini-3-flash", "gemini-2.5-flash"]);
    expect(options[0]!.label).toBe("Gemini 3 Flash");
    // once listed, only a listed model (or a free "-latest" name) can be picked
    expect(offeredGeminiModel("gemini-3-flash")).toBe(true);
    expect(offeredGeminiModel("gemini-flash-latest")).toBe(true);
    expect(offeredGeminiModel("gemini-3-pro-preview")).toBe(false);
    expect(offeredGeminiModel("gemini-2.5-flash-image")).toBe(false);
    process.env = keep;
  });
});
