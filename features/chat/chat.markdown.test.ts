import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown } from "./chat.markdown";

const text = (v: string) => ({ t: "text", v });

describe("parseInline", () => {
  it("reads bold, italic, strike and code", () => {
    expect(parseInline("a **b** *c* ~~d~~ `e`")).toEqual([
      text("a "), { t: "strong", c: [text("b")] }, text(" "), { t: "em", c: [text("c")] }, text(" "), { t: "del", c: [text("d")] }, text(" "), { t: "code", v: "e" },
    ]);
  });
  it("leaves a lone star and a snake_case word alone", () => {
    expect(parseInline("2 * 3 * 4")).toEqual([text("2 * 3 * 4")]);
    expect(parseInline("snake_case_name")).toEqual([text("snake_case_name")]);
  });
  it("keeps only safe links", () => {
    expect(parseInline("[ok](https://a.com)")).toEqual([{ t: "link", href: "https://a.com", c: [text("ok")] }]);
    expect(parseInline("[bad](javascript:alert(1))")).toEqual([text("bad"), text(")")]);
  });
  it("does not read raw HTML as markup", () => {
    expect(parseInline("<img src=x onerror=1>")).toEqual([text("<img src=x onerror=1>")]);
  });
});

describe("parseMarkdown", () => {
  it("reads a table with alignment", () => {
    const [table] = parseMarkdown("| Name | Amount |\n|:--|--:|\n| Cash | 10 |\n| Bank | 20 |");
    expect(table).toMatchObject({ t: "table", align: ["left", "right"] });
    expect(table.t === "table" && table.rows).toHaveLength(2);
  });
  it("reads a fenced code block, even unclosed", () => {
    expect(parseMarkdown("```ts\nconst a = 1;\n```")).toEqual([{ t: "code", lang: "ts", v: "const a = 1;" }]);
    expect(parseMarkdown("```\nopen")).toEqual([{ t: "code", lang: "", v: "open" }]);
  });
  it("reads headings, rules, quotes and lists with a nested level", () => {
    const blocks = parseMarkdown("# T\n\n---\n\n> q\n\n- a\n  - b\n- c\n\n3. x\n4. y");
    expect(blocks.map((b) => b.t)).toEqual(["h", "hr", "quote", "list", "list"]);
    const list = blocks[3];
    expect(list.t === "list" && list.items).toHaveLength(2);
    expect(list.t === "list" && list.items[0].sub?.t).toBe("list");
    expect(blocks[4]).toMatchObject({ ordered: true, start: 3 });
  });
  it("joins a wrapped paragraph and stops it at a new block", () => {
    const blocks = parseMarkdown("one\ntwo\n# H");
    expect(blocks.map((b) => b.t)).toEqual(["p", "h"]);
  });
});
