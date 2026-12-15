import { describe, expect, it } from "vitest";
import { toMarkdown } from "./chat.export.rules";
import type { ChatMessage } from "./chat.store";

const rows: ChatMessage[] = [
  { id: "1", at: "2026-12-15T08:00:00.000Z", payload: { author: "member", text: "kopi 25rb cash" } },
  { id: "2", at: "2026-12-15T08:00:01.000Z", payload: { author: "bot", reply: { kind: "text", markdown: "Done **ok**" } } },
  { id: "3", at: "2026-12-15T08:00:02.000Z", payload: { author: "bot", reply: { kind: "unknown" } } },
];

describe("chat export", () => {
  it("writes each message with its author and local time", () => {
    const md = toMarkdown(rows, "Asia/Jakarta", "Developer");
    expect(md).toContain("3 messages, exported for Developer.");
    expect(md).toContain("**Developer** · 2026-12-15 15:00");
    expect(md).toContain("kopi 25rb cash");
    expect(md).toContain("Done **ok**");
    expect(md).toContain('"kind": "unknown"');
  });
});
