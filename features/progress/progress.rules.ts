// Reads the plan of record (docs/08-IMPLEMENTATION.md) into data for the progress page.
// Pure: takes the file's text, so the page always shows what the plan says, with nothing kept twice.

export type StepStatus = "done" | "started" | "todo";
export type StepOwner = "owner" | "coding" | "together";

export interface PlanStep {
  id: string;
  status: StepStatus;
  /** Absent where the plan's table has no Who column (the coding assistant's steps). */
  who?: StepOwner;
  what: string;
}

export interface PlanRelease {
  /** "Foundation", "R1: expense logging". */
  name: string;
  /** "about 16 sessions". */
  estimate?: string;
  /** The release's "Done when:" line. */
  doneWhen?: string;
  steps: PlanStep[];
  done: number;
  started: number;
}

export interface Plan {
  /** yyyy-MM-dd from the plan's "Last updated" line. */
  updated?: string;
  next: { owner: string[]; coding: string[] };
  releases: PlanRelease[];
  /** Index of the first release with a step not done: the one being worked on. */
  current: number;
  later: string[];
}

const whoCodes: Record<string, StepOwner> = { O: "owner", C: "coding", "O+C": "together" };

function cells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

function stepOf(row: string[], header: string[]): PlanStep | null {
  const col = (name: string) => header.findIndex((h) => h.toLowerCase() === name);
  const raw = row[col("step")] ?? "";
  const id = raw.replace(/[✅🟡]/gu, "").trim();
  if (!id) return null;
  const status: StepStatus = raw.includes("✅") ? "done" : raw.includes("🟡") ? "started" : "todo";
  const whoCell = col("who") >= 0 ? row[col("who")] : undefined;
  return { id, status, who: whoCell ? whoCodes[whoCell] : undefined, what: row[col("what")] ?? "" };
}

/** Splits the plan into its "## " sections. */
function sections(text: string): { title: string; lines: string[] }[] {
  const out: { title: string; lines: string[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const heading = /^## (.+)$/.exec(line);
    if (heading) out.push({ title: heading[1].trim(), lines: [] });
    else out.at(-1)?.lines.push(line);
  }
  return out;
}

function releaseOf(title: string, lines: string[]): PlanRelease | null {
  const steps: PlanStep[] = [];
  let header: string[] | null = null;
  let doneWhen: string | undefined;
  for (const line of lines) {
    const when = /^Done when:\s*(.+)$/.exec(line.trim());
    if (when) doneWhen = when[1];
    if (!line.trim().startsWith("|")) {
      header = null;
      continue;
    }
    const row = cells(line);
    if (!header) {
      header = row;
      continue;
    }
    // only tables of steps count; other tables in a release section are skipped
    if (!header.some((h) => h.toLowerCase() === "step")) continue;
    if (row.every((c) => /^-+$/.test(c))) continue;
    const step = stepOf(row, header);
    if (step) steps.push(step);
  }
  if (!steps.length) return null;
  const name = title
    .replace(/^\d+\.\s*/, "")
    .replace(/\(([^)]*)\)/, "")
    .replace(/[✅🟡]/gu, "")
    .trim();
  const estimate = /\((about [^)]*)\)/.exec(title)?.[1];
  return {
    name,
    estimate,
    doneWhen,
    steps,
    done: steps.filter((s) => s.status === "done").length,
    started: steps.filter((s) => s.status === "started").length,
  };
}

/** The numbered items under a bold label ("**Owner**") until the next label or section end. */
function listUnder(lines: string[], label: string): string[] {
  const items: string[] = [];
  let inside = false;
  for (const line of lines) {
    const bold = /^\*\*(.+)\*\*\s*$/.exec(line.trim());
    if (bold) {
      inside = bold[1] === label;
      continue;
    }
    if (!inside) continue;
    const item = /^\d+\.\s+(.+)$/.exec(line.trim());
    if (item) items.push(item[1]);
  }
  return items;
}

export function parsePlan(text: string): Plan {
  const updated = /\*\*Last updated:\*\*\s*(\d{4}-\d{2}-\d{2})/.exec(text)?.[1];
  const all = sections(text);
  const nextSection = all.find((s) => /^\d+\.\s*Next up/i.test(s.title));
  const laterSection = all.find((s) => /^\d+\.\s*Later/i.test(s.title));
  const releases = all.flatMap((s) => releaseOf(s.title, s.lines) ?? []);
  const current = releases.findIndex((r) => r.done < r.steps.length);
  return {
    updated,
    next: {
      owner: nextSection ? listUnder(nextSection.lines, "Owner") : [],
      coding: nextSection ? listUnder(nextSection.lines, "Coding") : [],
    },
    releases,
    current: current === -1 ? releases.length - 1 : current,
    later: (laterSection?.lines ?? []).flatMap((l) => /^-\s+(.+)$/.exec(l.trim())?.[1] ?? []),
  };
}

export type InlinePart =
  | { kind: "text"; text: string }
  | { kind: "code"; text: string }
  | { kind: "strong"; text: string }
  | { kind: "struck"; text: string };

/** The plan's inline markdown as plain parts: `code`, **bold**, ~~struck~~; a link keeps only its words. */
export function inlineParts(source: string): InlinePart[] {
  const text = source.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  const parts: InlinePart[] = [];
  const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|~~([^~]+)~~/g;
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > at) parts.push({ kind: "text", text: text.slice(at, match.index) });
    if (match[1] !== undefined) parts.push({ kind: "code", text: match[1] });
    else if (match[2] !== undefined) parts.push({ kind: "strong", text: match[2] });
    else parts.push({ kind: "struck", text: match[3] });
    at = match.index + match[0].length;
  }
  if (at < text.length) parts.push({ kind: "text", text: text.slice(at) });
  return parts;
}
