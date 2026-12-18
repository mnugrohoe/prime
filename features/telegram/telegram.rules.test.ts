import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import { BAD_CODES_ALL_CHATS, BAD_CODES_PER_CHAT, escapeHtml, mayTryLinkCode, monoTable, parseCommand, parseTap, pickData, renderReply, undoData, updateSchema } from "./telegram.rules";

const t = en.chat as never;
const id = "0190a2c4-1111-7222-8333-944455556666";

describe("buttons", () => {
  it("stay inside Telegram's 64 bytes and read back", () => {
    expect(Buffer.byteLength(pickData(id, 7))).toBeLessThanOrEqual(64);
    expect(parseTap(pickData(id, 7))).toEqual({ kind: "pick", messageId: id, index: 7 });
    expect(parseTap(undoData(id))).toEqual({ kind: "undo", messageId: id });
  });
  it("anything else is no tap", () => {
    for (const bad of [undefined, "", "p:x:1", `p:${id}:abc`, `u:${id}:1`, `x:${id}`, `p:${id}:123`]) expect(parseTap(bad)).toBeNull();
  });
});

describe("commands", () => {
  it("/start with a code, /start alone, with the bot's name, /help, /stop", () => {
    expect(parseCommand("/start AB12CD34")).toEqual({ command: "start", arg: "AB12CD34" });
    expect(parseCommand("/start")).toEqual({ command: "start", arg: "" });
    expect(parseCommand("/start@prime_bot XY99")).toEqual({ command: "start", arg: "XY99" });
    expect(parseCommand("/help")).toMatchObject({ command: "help" });
    expect(parseCommand("/stop")).toMatchObject({ command: "stop" });
    expect(parseCommand("kopi 25rb")).toBeNull();
    expect(parseCommand("/delete everything")).toBeNull();
  });
});

describe("updates", () => {
  it("reads a text message and a button tap, ignores the rest", () => {
    expect(updateSchema.safeParse({ update_id: 1, message: { message_id: 2, text: "saldo", chat: { id: 5, type: "private" }, from: { id: 5 } } }).success).toBe(true);
    expect(updateSchema.safeParse({ update_id: 1, callback_query: { id: "a", data: "u:x", from: { id: 5 } } }).success).toBe(true);
    expect(updateSchema.safeParse({ update_id: "1" }).success).toBe(false);
    expect(updateSchema.safeParse({ update_id: 1, edited_message: {} }).success).toBe(true);
  });
});

describe("replies as Telegram text", () => {
  it("escapes what Telegram would read as markup", () => {
    expect(escapeHtml("a<b>&c")).toBe("a&lt;b&gt;&amp;c");
  });
  it("a table is aligned monospaced text, never raw markup from a name", () => {
    expect(monoTable(["Account", "Balance"], [["BCA <x>", "Rp 1"], ["Cash", "Rp 22.000"]])).toBe("<pre>Account    Balance\nBCA &lt;x&gt;       Rp 1\nCash     Rp 22.000</pre>");
  });
  it("a saved entry has an Undo for its own message", () => {
    const r = renderReply({ kind: "saved", appId: "a", amount: 25_000, currency: "IDR", date: "2026-12-15", account: "Cash", category: "Dining", description: "kopi" }, t, "id", id);
    expect(r.html).toContain("Rp");
    expect(r.buttons).toEqual([[{ text: "Undo", data: `u:${id}` }]]);
  });
  it("a question lists its options as buttons by position, with no ids in them", () => {
    const r = renderReply({ kind: "ask", field: "account", draft: { amount: 1, date: "2026-12-15", account: null, category: null, description: "" }, options: [{ appId: "secret-id-1", name: "BCA" }, { appId: "secret-id-2", name: "Cash" }] }, t, "id", id);
    expect(r.buttons.flat().map((b) => b.text)).toEqual(["BCA", "Cash"]);
    expect(JSON.stringify(r.buttons)).not.toContain("secret-id");
    expect(r.html).toBe("Which account?");
  });
  it("a balance answer is a bold title and a table", () => {
    const r = renderReply({ kind: "answer", tool: "get_balances", data: { totalIdr: 100, accounts: [{ name: "BCA", currency: "IDR", balance: 100 }] } }, t, "id", id);
    expect(r.html).toMatch(/^<b>Balances<\/b>/);
    expect(r.html).toContain("<pre>");
  });
  it("shows five rows of a stored answer that kept more, and counts the rest", () => {
    const accounts = Array.from({ length: 8 }, (_, n) => ({ name: `Acc${n}`, currency: "IDR", balance: 100 }));
    const html = renderReply({ kind: "answer", tool: "get_balances", data: { totalIdr: 800, accounts, more: 0 } }, t, "id", id).html;
    expect(html).toContain("Acc4");
    expect(html).not.toContain("Acc5");
    expect(html).toContain("and 3 more");
  });
  it("an unreadable or failed reply says so in plain words", () => {
    expect(renderReply({ kind: "unknown" }, t, "id", id).html).toContain("cannot read");
    expect(renderReply({ kind: "error", code: "x" }, t, "id", id).html).toContain("did not work");
  });
});

describe("mayTryLinkCode", () => {
  it("stops a chat after a few wrong codes, and every chat after many", () => {
    expect(mayTryLinkCode(0, 0)).toBe(true);
    expect(mayTryLinkCode(BAD_CODES_PER_CHAT - 1, 10)).toBe(true);
    expect(mayTryLinkCode(BAD_CODES_PER_CHAT, 10)).toBe(false);
    expect(mayTryLinkCode(0, BAD_CODES_ALL_CHATS)).toBe(false);
  });
});
