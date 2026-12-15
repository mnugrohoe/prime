// A small, safe Markdown reader for the bot's replies (a model answers in Markdown: headings, lists, tables,
// code, links). It returns plain data, never HTML, so the screen draws it with React and nothing a model
// writes can run. Raw HTML stays text, and a link is kept only when it is http, https, mailto or a path.

export type Inline =
  | { t: "text"; v: string }
  | { t: "code"; v: string }
  | { t: "strong" | "em" | "del"; c: Inline[] }
  | { t: "link"; href: string; c: Inline[] };

export type Align = "left" | "center" | "right" | null;

export interface Item {
  c: Inline[];
  sub?: Block;
}

export type Block =
  | { t: "p"; c: Inline[] }
  | { t: "h"; level: number; c: Inline[] }
  | { t: "code"; lang: string; v: string }
  | { t: "list"; ordered: boolean; start: number; items: Item[] }
  | { t: "table"; head: Inline[][]; align: Align[]; rows: Inline[][][] }
  | { t: "quote"; c: Block[] }
  | { t: "hr" };

const ESCAPABLE = /[\\`*_{}[\]()#+\-.!~|>]/;
const SAFE_HREF = /^(https?:\/\/|mailto:|\/(?!\/))/i;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ t: "text", v: buf });
    buf = "";
  };
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "\\" && i + 1 < s.length && ESCAPABLE.test(s[i + 1])) {
      buf += s[i + 1];
      i += 2;
      continue;
    }
    if (ch === "`") {
      let n = 1;
      while (s[i + n] === "`") n++;
      const close = s.indexOf("`".repeat(n), i + n);
      if (close > i + n - 1 && close !== -1) {
        flush();
        out.push({ t: "code", v: s.slice(i + n, close).replace(/^ (.+) $/, "$1") });
        i = close + n;
        continue;
      }
    }
    const two = s.slice(i, i + 2);
    if (two === "**" || two === "__" || two === "~~") {
      const close = s.indexOf(two, i + 2);
      if (close > i + 2) {
        flush();
        out.push({ t: two === "~~" ? "del" : "strong", c: parseInline(s.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
    }
    if ((ch === "*" || ch === "_") && s[i + 1] !== ch && s[i + 1] !== undefined && !/\s/.test(s[i + 1])) {
      const intraWord = ch === "_" && /\w/.test(s[i - 1] ?? "");
      let close = s.indexOf(ch, i + 1);
      while (close !== -1 && (s[close + 1] === ch || /\s/.test(s[close - 1]) || (ch === "_" && /\w/.test(s[close + 1] ?? "")))) close = s.indexOf(ch, close + 1 + (s[close + 1] === ch ? 1 : 0));
      if (!intraWord && close > i + 1) {
        flush();
        out.push({ t: "em", c: parseInline(s.slice(i + 1, close)) });
        i = close + 1;
        continue;
      }
    }
    if (ch === "[") {
      const mid = s.indexOf("](", i);
      const end = mid === -1 ? -1 : s.indexOf(")", mid);
      if (mid > i && end > mid && !s.slice(i + 1, mid).includes("[")) {
        flush();
        const href = s.slice(mid + 2, end).trim();
        const c = parseInline(s.slice(i + 1, mid));
        if (SAFE_HREF.test(href)) out.push({ t: "link", href, c });
        else out.push(...c);
        i = end + 1;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

const FENCE = /^\s*(`{3,}|~{3,})\s*([^\s`]*)/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const DELIMITER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

function splitRow(line: string): string[] {
  let row = line.trim();
  if (row.startsWith("|")) row = row.slice(1);
  if (row.endsWith("|") && !row.endsWith("\\|")) row = row.slice(0, -1);
  const cells: string[] = [];
  let cell = "";
  for (let i = 0; i < row.length; i++) {
    if (row[i] === "\\" && row[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (row[i] === "|") {
      cells.push(cell.trim());
      cell = "";
    } else cell += row[i];
  }
  cells.push(cell.trim());
  return cells;
}

const indentOf = (line: string) => line.length - line.trimStart().length;
const isTableStart = (lines: string[], i: number) =>
  lines[i].includes("|") && i + 1 < lines.length && lines[i + 1].includes("-") && DELIMITER.test(lines[i + 1]) && splitRow(lines[i]).length === splitRow(lines[i + 1]).length;
const startsBlock = (lines: string[], i: number) =>
  FENCE.test(lines[i]) || HEADING.test(lines[i]) || RULE.test(lines[i]) || /^\s{0,3}>/.test(lines[i]) || ITEM.test(lines[i]) || isTableStart(lines, i);

export function parseMarkdown(source: string): Block[] {
  return parseBlocks(source.replace(/\r\n?/g, "\n").split("\n"));
}

function parseBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1];
      const body: string[] = [];
      i++;
      // an unclosed fence runs to the end, so a half-written reply still shows as code
      while (i < lines.length && !(lines[i].trim().startsWith(marker) && lines[i].trim().replaceAll(marker[0], "") === "")) body.push(lines[i++]);
      i++;
      blocks.push({ t: "code", lang: fence[2], v: body.join("\n") });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ t: "h", level: heading[1].length, c: parseInline(heading[2]) });
      i++;
      continue;
    }
    if (RULE.test(line)) {
      blocks.push({ t: "hr" });
      i++;
      continue;
    }
    if (isTableStart(lines, i)) {
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]).map((c): Align => {
        const l = c.startsWith(":");
        const r = c.endsWith(":");
        return l && r ? "center" : r ? "right" : l ? "left" : null;
      });
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() !== "" && lines[i].includes("|")) {
        const cells = splitRow(lines[i++]);
        rows.push(head.map((_, n) => parseInline(cells[n] ?? "")));
      }
      blocks.push({ t: "table", head: head.map(parseInline), align, rows });
      continue;
    }
    if (/^\s{0,3}>/.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) inner.push(lines[i++].replace(/^\s{0,3}> ?/, ""));
      blocks.push({ t: "quote", c: parseBlocks(inner) });
      continue;
    }
    if (ITEM.test(line)) {
      const [block, next] = parseList(lines, i);
      blocks.push(block);
      i = next;
      continue;
    }
    const para: string[] = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() !== "" && !startsBlock(lines, i)) para.push(lines[i++].trim());
    blocks.push({ t: "p", c: parseInline(para.join("\n")) });
  }
  return blocks;
}

function parseList(lines: string[], from: number): [Block, number] {
  const first = ITEM.exec(lines[from])!;
  const base = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items: Item[] = [];
  let i = from;
  while (i < lines.length) {
    const m = ITEM.exec(lines[i]);
    if (!m || m[1].length >= base + 2 || m[1].length < base || /\d/.test(m[2]) !== ordered) break;
    const item: Item = { c: [] };
    const text = [m[3]];
    i++;
    const nested: string[] = [];
    while (i < lines.length) {
      const l = lines[i];
      if (l.trim() === "") {
        // a blank line keeps the list going only when an item (or its nested lines) follows
        const next = lines.slice(i + 1).find((x) => x.trim() !== "");
        if (next !== undefined && ITEM.test(next) && indentOf(next) >= base) {
          i++;
          continue;
        }
        break;
      }
      if (indentOf(l) >= base + 2) {
        if (ITEM.test(l)) nested.push(l.slice(Math.min(indentOf(l), base + 2)));
        else if (nested.length) nested[nested.length - 1] += ` ${l.trim()}`;
        else text.push(l.trim());
        i++;
      } else if (!ITEM.test(l) && !startsBlock(lines, i)) {
        text.push(l.trim());
        i++;
      } else break;
    }
    item.c = parseInline(text.join("\n"));
    if (nested.length) item.sub = parseList(nested, 0)[0];
    items.push(item);
  }
  return [{ t: "list", ordered, start: ordered ? Number.parseInt(first[2], 10) : 1, items }, i];
}
