// Models sometimes send a Markdown table squashed onto one line ("text: | A | B | | --- | --- | | 1 | 2 | more text"). The renderer
// needs one row per line, so this puts the table back together before it is shown or stored. Pure; a table that is already
// laid out, and text with no table, come back unchanged.

const SEPARATOR = /^:?-{3,}:?$/;

/** One line that holds a squashed table, as prose before it, the table's lines and prose after it. */
function unsquash(line: string): string {
  if (!/\|\s*:?-{3,}:?\s*\|/.test(line)) return line;
  // a row boundary in a squashed table is an empty cell ("| |"); the cells left are the table's words
  const cells = line.split("|").map((c) => c.trim()).filter((c) => c !== "");
  const first = cells.findIndex((c) => SEPARATOR.test(c));
  // a line that starts with the separator is the separator row of a table already laid out
  if (first < 1) return line;
  let n = 0;
  while (SEPARATOR.test(cells[first + n] ?? "")) n += 1;
  if (first < n) return line;
  const header = cells.slice(first - n, first);
  const before = cells.slice(0, first - n).join(" | ");
  const rest = cells.slice(first + n);
  const rows: string[][] = [];
  for (let i = 0; i + n <= rest.length; i += n) rows.push(rest.slice(i, i + n));
  const after = rest.slice(rows.length * n).join(" | ");
  const row = (r: string[]) => `| ${r.join(" | ")} |`;
  return [before, [row(header), row(cells.slice(first, first + n)), ...rows.map(row)].join("\n"), after].filter(Boolean).join("\n\n");
}

export function repairMarkdown(source: string): string {
  return source.split("\n").map(unsquash).join("\n");
}
