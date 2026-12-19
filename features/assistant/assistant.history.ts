// What the household did the last times it wrote the same thing (owner 2026-12-16): an entry with the same
// words gives its category, and its account goes first among the options. Read from the saved transactions,
// so a model guess that was accepted is remembered without keeping any chat text. Pure.

import { stripTradeWords } from "./assistant.words";

export interface PastRow {
  description: string | null;
  categoryAppId: string;
  accountAppId: string;
  date: Date;
}

export interface Recalled {
  categoryAppId: string | null;
  accountAppId: string | null;
}

/** How many of the latest matching entries are looked at. */
const LATEST = 5;
/**
 * The fewest agreeing entries before the category is taken without asking. Measured 2026-12-19 on the household's own
 * history in time order: one past entry was right 90% of the time on production, two or more 97%.
 */
const MIN_AGREE = 2;

// older entries still say "beli kopi": the words are dropped on both sides before comparing
const key = (text: string | null) =>
  [...new Set(stripTradeWords(text ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !/^\d+$/.test(w)))].sort().join(" ");

/** The category only when at least MIN_AGREE of the latest matches all agree; the account is the one they used most. */
export function recall(description: string, rows: PastRow[]): Recalled {
  const wanted = key(description);
  const found = wanted ? rows.filter((r) => key(r.description) === wanted).sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, LATEST) : [];
  if (found.length === 0) return { categoryAppId: null, accountAppId: null };
  const counts = new Map<string, number>();
  for (const row of found) counts.set(row.accountAppId, (counts.get(row.accountAppId) ?? 0) + 1);
  return {
    categoryAppId: found.length >= MIN_AGREE && found.every((r) => r.categoryAppId === found[0]!.categoryAppId) ? found[0]!.categoryAppId : null,
    accountAppId: [...counts].sort((a, b) => b[1] - a[1])[0]![0],
  };
}

export interface LinkedRow extends PastRow {
  amount: number;
  recurringAppId: string | null;
  debtAppId: string | null;
  analyticsAccountAppId: string | null;
}

export interface PastLinks {
  recurringAppId: string | null;
  debtAppId: string | null;
  analyticsAccountAppId: string | null;
}

/**
 * The bill, debt and label the latest entries with the same words were tied to (owner 2026-12-19: "link should be
 * auto if there is the same key"). Taken only from MIN_AGREE or more entries that all say the same, as for a category. A
 * bill or a debt also has to cost about what they did (between half and twice the middle one): a bill's payment marks its
 * period paid, so a small purchase at the same shop must not become one.
 */
export function recallLinks(description: string, amount: number | null, rows: LinkedRow[]): PastLinks {
  const none: PastLinks = { recurringAppId: null, debtAppId: null, analyticsAccountAppId: null };
  const wanted = key(description);
  const found = wanted ? rows.filter((r) => key(r.description) === wanted).sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, LATEST) : [];
  if (found.length < MIN_AGREE) return none;
  const same = (pick: (r: LinkedRow) => string | null) => (found.every((r) => pick(r) === pick(found[0]!)) ? pick(found[0]!) : null);
  const middle = [...found].map((r) => r.amount).sort((a, b) => a - b)[Math.floor(found.length / 2)]!;
  const near = amount !== null && middle > 0 && amount >= middle / 2 && amount <= middle * 2;
  return {
    recurringAppId: near ? same((r) => r.recurringAppId) : null,
    debtAppId: near ? same((r) => r.debtAppId) : null,
    analyticsAccountAppId: same((r) => r.analyticsAccountAppId),
  };
}
