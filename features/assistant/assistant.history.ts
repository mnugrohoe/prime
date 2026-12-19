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
