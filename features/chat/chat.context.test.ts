import { describe, expect, it } from "vitest";
import { openQuestion } from "./chat.context";
import type { ChatMessage } from "./chat.store";

const at = "2026-12-16T10:00:00.000Z";
const now = Date.parse(at) + 60_000;
const bot = (reply: unknown) => ({ id: "x", at, payload: { author: "bot", reply } }) as unknown as ChatMessage;
const ask = (field: string) => bot({ kind: "ask", field, draft: {}, options: [] });
const answer = bot({ kind: "answer", tool: "get_balances", data: {} });

describe("openQuestion", () => {
  it("stays open over another line when it asks for a category or an account", () => {
    expect(openQuestion([ask("category"), answer], now)?.field).toBe("category");
  });
  it("holds a question about an amount only while it is the last reply", () => {
    expect(openQuestion([ask("amount")], now)?.field).toBe("amount");
    expect(openQuestion([ask("amount"), answer], now)).toBeNull();
  });
  it("is closed by a save, a cancel, or time", () => {
    expect(openQuestion([ask("category"), bot({ kind: "saved" })], now)).toBeNull();
    expect(openQuestion([ask("category"), bot({ kind: "error", code: "dropped" })], now)).toBeNull();
    expect(openQuestion([ask("category")], now + 20 * 60_000)).toBeNull();
  });
});
