import { describe, expect, it } from "vitest";
import { readMessage, type ReaderContext } from "./assistant.reader";
import { readWithModel, systemPrompt, toDraft, type ModelProvider } from "./assistant.model";

const context: ReaderContext = {
  today: new Date("2026-12-15T00:00:00Z"),
  accounts: [
    { appId: "a-mcc", name: "Mandiri CC", active: true },
    { appId: "a-bcc", name: "BCA CC", active: true },
    { appId: "a-ci", name: "Cash Istri", active: true },
    { appId: "a-old", name: "Jenius", active: false },
  ],
  categories: [
    { appId: "c-food", name: "Dining", fullName: "Dining", type: "EXPENSE", active: true, keywords: ["kopi"], group: false },
    { appId: "c-fuel", name: "Fuel", fullName: "Fuel", type: "EXPENSE", active: true, keywords: ["bensin"], group: false },
    { appId: "c-grp", name: "Home", fullName: "Home", type: "EXPENSE", active: true, keywords: [], group: true },
  ],
  learned: {},
};

const provider = (text: string, extra: Partial<{ ok: boolean }> = {}): ModelProvider => ({
  read: async () => (extra.ok === false ? { ok: false, outcome: "timeout", model: "m" } : { ok: true, text, model: "m", tokensIn: 10, tokensOut: 5 }),
});
const answer = (over: object) => JSON.stringify({ isTransaction: true, amount: 25_000, date: null, account: null, category: null, description: null, ...over });

describe("the model fallback", () => {
  it("never sees a balance, a history or the member: only the message and the names", () => {
    const prompt = systemPrompt(context);
    expect(prompt).toContain("Mandiri CC");
    expect(prompt).toContain("Dining");
    // inactive accounts and group categories are not offered
    expect(prompt).not.toContain("Jenius");
    expect(prompt).not.toContain("Home");
  });
  it("a valid reading becomes a draft; names are matched by code to the household's own rows", async () => {
    const attempt = await readWithModel(provider(answer({ category: "dining", account: "mandiri cc", description: "ngopi" })), "tadi ngopi dua puluh lima ribu", context, "no_route");
    expect(attempt.outcome).toBe("valid");
    expect(attempt.result?.draft).toMatchObject({ amount: 25_000, category: { appId: "c-food" }, account: { appId: "a-mcc" }, description: "ngopi" });
    expect(attempt.result?.filled).toEqual(["amount", "account", "category"]);
    expect(attempt.tokensIn).toBe(10);
  });
  it("a name the household does not have, or two it fits, is a gap, never a guess", () => {
    const made = toDraft(JSON.parse(answer({ category: "Spaceships", account: "cc" })), context);
    expect(made?.draft.category).toBeNull();
    // "cc" fits two accounts
    expect(made?.draft.account).toBeNull();
    expect(made?.filled).toEqual(["amount"]);
  });
  it("the description comes back properly written: typos fixed, a capital first letter", () => {
    const base = readMessage("kpoi susu 25rb", context);
    const draft = toDraft(JSON.parse(answer({ description: "Kopi susu" })), context, base)!.draft;
    expect(draft.description).toBe("Kopi susu");
    // no wording from the model: what was typed stays
    expect(toDraft(JSON.parse(answer({})), context, base)!.draft.description).toBe(base.description);
    expect(systemPrompt(context)).toMatch(/typos/);
  });
  it("what the dictionary already read is never overridden by the model", () => {
    const base = readMessage("kopi 40rb cash istri", context);
    const draft = toDraft(JSON.parse(answer({ amount: 999, account: "BCA CC", category: "Fuel" })), context, base)!.draft;
    expect(draft).toMatchObject({ amount: 40_000, account: { appId: "a-ci" } });
  });
  it("not a transaction, bad JSON, a wrong shape, a timeout and a throw each end as an outcome", async () => {
    expect((await readWithModel(provider(answer({ isTransaction: false })), "halo", context, "no_route")).outcome).toBe("not_a_transaction");
    expect((await readWithModel(provider("sure! here you go"), "x", context, "no_route")).outcome).toBe("invalid_json");
    expect((await readWithModel(provider(answer({ amount: -5 })), "x", context, "no_route")).outcome).toBe("invalid_json");
    expect((await readWithModel(provider(answer({ date: "tomorrow" })), "x", context, "no_route")).outcome).toBe("invalid_json");
    expect((await readWithModel(provider("", { ok: false }), "x", context, "no_route")).outcome).toBe("timeout");
    const thrower: ModelProvider = { read: async () => { throw new Error("network"); } };
    expect((await readWithModel(thrower, "x", context, "category_none")).outcome).toBe("error");
  });
});
