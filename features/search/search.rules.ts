// The palette's record search (R4.8, Q92): what is typed is matched against transactions, assets and
// vendors, word by word, ignoring case and accents, like the page search beside it. Pure, so it is tested.

export type RecordKind = "transaction" | "asset" | "vendor";

export interface RecordHit {
  kind: RecordKind;
  /** The page that opens it (not localized yet). */
  url: string;
  label: string;
  /** A short second line: the date and amount, the asset's type, the vendor's type. */
  detail: string;
}

/** Fewer letters than this search pages only: one letter matches nearly every record. */
export const MIN_QUERY = 2;
/** At most this many hits of each kind. */
export const PER_KIND = 5;

export const foldText = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The typed words, folded; none when it is shorter than MIN_QUERY. */
export function queryWords(query: string): string[] {
  const trimmed = query.trim();
  if (trimmed.length < MIN_QUERY) return [];
  return foldText(trimmed).split(/\s+/).filter(Boolean);
}

/** True when every word is somewhere in the fields. */
export function matchesWords(words: string[], fields: (string | null | undefined)[]): boolean {
  if (words.length === 0) return false;
  const hay = foldText(fields.filter(Boolean).join(" "));
  return words.every((word) => hay.includes(word));
}

/** The first `limit` items that match, those whose first field starts with the first word first, then by name. */
export function pickMatches<T>(items: T[], words: string[], fields: (item: T) => (string | null | undefined)[], limit = PER_KIND): T[] {
  const first = words[0] ?? "";
  return items
    .filter((item) => matchesWords(words, fields(item)))
    .map((item) => ({ item, name: foldText(fields(item)[0] ?? "") }))
    .sort((a, b) => Number(b.name.startsWith(first)) - Number(a.name.startsWith(first)) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ item }) => item);
}

/** The palette's "add" actions: each opens the entry form on its own screen (Q I2, Q92). */
export const addActions = [
  { key: "expense", url: "/transactions?add=EXPENSE" },
  { key: "income", url: "/transactions?add=INCOME" },
  { key: "transfer", url: "/transactions?add=TRANSFER" },
] as const;

export type AddActionKey = (typeof addActions)[number]["key"];
