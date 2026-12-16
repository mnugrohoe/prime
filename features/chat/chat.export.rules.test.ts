import { describe, expect, it } from "vitest";
import { exportFileName, exportStep, toMarkdown } from "./chat.export.rules";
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

  it("takes the file name from the answer, or the fallback", () => {
    expect(exportFileName('attachment; filename="prime-chat-2026-12-16.md"', "chat.md")).toBe("prime-chat-2026-12-16.md");
    expect(exportFileName(null, "chat.md")).toBe("chat.md");
    expect(exportFileName("attachment", "chat.md")).toBe("chat.md");
  });

  it("never hands over an empty or failed answer as a file", () => {
    expect(exportStep({ ok: false, size: 0 }, false, false)).toBe("error");
    expect(exportStep({ ok: false, size: 120 }, true, true)).toBe("error");
    expect(exportStep({ ok: true, size: 0 }, false, false)).toBe("error");
  });

  it("shares on a phone that can share files, downloads everywhere else", () => {
    expect(exportStep({ ok: true, size: 300 }, true, true)).toBe("share");
    expect(exportStep({ ok: true, size: 300 }, true, false)).toBe("download");
    expect(exportStep({ ok: true, size: 300 }, false, true)).toBe("download");
  });
});

