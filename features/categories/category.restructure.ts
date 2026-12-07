import { normalizeKeyword } from "./category.rules";
import type { MoveRule } from "./category.plan";

// Pure parts of `pnpm categories:restructure` (docs/19-CATEGORIES.md §6): where a row goes by its
// description. No database calls.

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `word` as a whole word of `text` (both normalised): "tol" in "bayar tol cipali", not in "botol". */
export function hasWord(text: string, word: string): boolean {
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escape(word)}($|[^\\p{L}\\p{N}])`, "u").test(text);
}

/**
 * The category a row of `rule.from` moves to, or null when it stays. The longest keyword found wins;
 * the source's own keywords compete, and a tie stays where it is.
 */
export function destinationOf(description: string, rule: MoveRule, keywordsOf: (name: string) => string[]): string | null {
  const text = normalizeKeyword(description);
  if (text === "") return null;
  let best: { name: string | null; length: number } = { name: null, length: 0 };
  const consider = (name: string | null, length: number) => {
    if (length > best.length) best = { name, length };
  };
  for (const keyword of keywordsOf(rule.from)) if (text.includes(keyword)) consider(null, keyword.length);
  for (const to of rule.to) {
    for (const keyword of keywordsOf(to)) if (text.includes(keyword)) consider(to, keyword.length);
    for (const word of rule.extra?.[to] ?? []) if (hasWord(text, word)) consider(to, word.length);
  }
  return best.name;
}
