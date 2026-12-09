import type { TransactionType } from "@/lib/domain";

// Pure rules of categories. No Sheets calls.

export interface Category {
  appId: string;
  name: string;
  type: TransactionType;
  inReports: boolean;
  inWealth: boolean;
  active: boolean;
  /** The parent category (a group), or null for a top-level one. Two levels only (owner, 2026-12-07). */
  parentAppId: string | null;
  /** What the category is for, shown in Settings and read by the chatbot. */
  remarks: string;
  /** Its icon (category.icons.ts), or null for the default of its name. */
  icon: string | null;
  /** Lowercase words that suggest this category from a description. */
  keywords: string[];
}

/**
 * The categories the app itself relies on (docs/04-DATABASE.md §3). Their name and type are fixed:
 * transfers, the opening balance, reconcile adjustments, loans, office rows and the fuel log find them
 * by name. They can never be deactivated.
 */
export const fixedCategories: Record<string, TransactionType> = {
  "Opening Balance": "INCOME",
  "Opening Balance Out": "EXPENSE",
  "Transfer Out": "TRANSFER_OUT",
  "Transfer In": "TRANSFER_IN",
  "Adjustment In": "INCOME",
  "Adjustment Out": "EXPENSE",
  "Loan Income": "INCOME",
  "Loan Expense": "EXPENSE",
  "Office Income": "OFFICE_INCOME",
  "Office Expense": "OFFICE_EXPENSE",
  // the R3 fuel log writes here (Q55; docs/19-CATEGORIES.md §3)
  Fuel: "EXPENSE",
};

export function isFixed(name: string): boolean {
  return name in fixedCategories;
}

/** The report and wealth flags a new category of this type starts with (Q48, Q59, Q61, Q65). */
export function defaultFlags(type: TransactionType): { inReports: boolean; inWealth: boolean } {
  const office = type === "OFFICE_INCOME" || type === "OFFICE_EXPENSE";
  const transfer = type === "TRANSFER_IN" || type === "TRANSFER_OUT";
  return { inReports: !(office || transfer), inWealth: !office };
}

/** The form's modes and the category types each one offers (docs/02-DESIGN.md §3.7). */
export const entryModes = {
  EXPENSE: ["EXPENSE"],
  INCOME: ["INCOME"],
  TRANSFER: ["TRANSFER_OUT", "TRANSFER_IN"],
  OFFICE: ["OFFICE_EXPENSE", "OFFICE_INCOME"],
} as const satisfies Record<string, readonly TransactionType[]>;

export type EntryMode = keyof typeof entryModes;

export function modeOf(type: TransactionType): EntryMode {
  return (Object.keys(entryModes) as EntryMode[]).find((mode) =>
    (entryModes[mode] as readonly TransactionType[]).includes(type),
  )!;
}

/** Normalised keyword: lowercase, single spaces. */
export function normalizeKeyword(word: string): string {
  return word.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * The category whose keyword appears in the description (10: 3.2 #3). The longest keyword wins, so
 * "indomaret point" beats "indomaret". Only active categories of the given types are considered, and
 * never a group (its children are picked instead).
 */
export function suggestCategory(
  description: string,
  categories: Category[],
  types: readonly TransactionType[],
  learned: LearnedKeywords = {},
): Category | null {
  const text = ` ${normalizeKeyword(description)} `;
  if (text.trim() === "") return null;
  const pickable = (category: Category | undefined): category is Category =>
    !!category && category.active && types.includes(category.type) && !isGroup(category, categories);
  let best: { category: Category; length: number } | null = null;
  for (const category of categories) {
    if (!pickable(category)) continue;
    for (const keyword of category.keywords) {
      if (keyword && text.includes(keyword) && (!best || keyword.length > best.length))
        best = { category, length: keyword.length };
    }
  }
  if (best) return best.category;
  // no keyword of the dictionary: the words the household's own entries tie to a category (learnKeywords)
  const byId = new Map(categories.map((c) => [c.appId, c]));
  let learnedBest: { category: Category; count: number; length: number } | null = null;
  for (const word of wordsOf(description)) {
    const hit = learned[word];
    const category = hit && byId.get(hit.category);
    if (!hit || !pickable(category)) continue;
    if (!learnedBest || hit.count > learnedBest.count || (hit.count === learnedBest.count && word.length > learnedBest.length))
      learnedBest = { category, count: hit.count, length: word.length };
  }
  return learnedBest?.category ?? null;
}

/* ------------------------------ learned keywords (owner 2026-12-09) ------------------------------ */

/** A word the household's entries tie to one category: which, and on how many rows. */
export interface LearnedKeyword {
  category: string;
  count: number;
}

export type LearnedKeywords = Record<string, LearnedKeyword>;

/** Words that say nothing about a category, in Indonesian and English. */
const STOP_WORDS = new Set([
  "dan", "yang", "untuk", "dari", "ini", "itu", "dengan", "atau", "bayar", "beli", "via", "the", "and", "for", "with", "from", "pay",
]);

/** The words of a description worth learning: three letters or more, not only digits, once each. */
export function wordsOf(description: string | null): string[] {
  if (!description) return [];
  const words = normalizeKeyword(description)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !STOP_WORDS.has(w));
  return [...new Set(words)];
}

/** Rows a word needs before it is learned, and the share of them that must be in one category. */
export const LEARN_MIN_ROWS = 3;
export const LEARN_MIN_SHARE = 0.8;
/** The most words kept, those on the most rows first. */
export const LEARN_MAX_WORDS = 3000;

/**
 * The keyword dictionary learned from the entries (the midnight job, owner 2026-12-09): each word of a
 * description that is on at least LEARN_MIN_ROWS rows, with at least LEARN_MIN_SHARE of them in one
 * active category (not a group), suggests that category. Words already in the dictionary are left to
 * it. Worked out again from all rows every night, so a word follows the household's habits.
 */
export function learnKeywords(
  rows: { description: string | null; categoryAppId: string }[],
  categories: Category[],
): LearnedKeywords {
  const usable = new Set(categories.filter((c) => c.active && !isGroup(c, categories)).map((c) => c.appId));
  const manual = new Set(categories.flatMap((c) => c.keywords));
  const counts = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (!usable.has(row.categoryAppId)) continue;
    for (const word of wordsOf(row.description)) {
      if (manual.has(word)) continue;
      const byCategory = counts.get(word) ?? new Map<string, number>();
      byCategory.set(row.categoryAppId, (byCategory.get(row.categoryAppId) ?? 0) + 1);
      counts.set(word, byCategory);
    }
  }
  const found: [string, LearnedKeyword][] = [];
  for (const [word, byCategory] of counts) {
    let total = 0;
    let top: LearnedKeyword | null = null;
    for (const [category, count] of byCategory) {
      total += count;
      if (!top || count > top.count || (count === top.count && category < top.category)) top = { category, count };
    }
    if (top && total >= LEARN_MIN_ROWS && top.count / total >= LEARN_MIN_SHARE) found.push([word, top]);
  }
  found.sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]));
  return Object.fromEntries(found.slice(0, LEARN_MAX_WORDS));
}

/** The categories used most often, from a count per category id (10: 3.2 #3). */
export function mostUsed(
  categories: Category[],
  useCount: Record<string, number>,
  types: readonly TransactionType[],
  limit = 4,
): Category[] {
  return categories
    .filter((c) => c.active && types.includes(c.type) && (useCount[c.appId] ?? 0) > 0 && !isGroup(c, categories))
    .sort((a, b) => (useCount[b.appId] ?? 0) - (useCount[a.appId] ?? 0) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/* ------------------------------ parents (docs/19-CATEGORIES.md §1) ------------------------------ */

/** The categories whose parent is `appId`. */
export function childrenOf(appId: string, categories: Category[]): Category[] {
  return categories.filter((c) => c.parentAppId === appId);
}

/** A group: a category other categories sit under. New entries pick one of its children instead. */
export function isGroup(category: Category, categories: Category[]): boolean {
  return categories.some((c) => c.parentAppId === category.appId);
}

/** Why `parentAppId` cannot be the parent of `category` (null when it can). A new category has no appId yet. */
export function parentProblem(
  category: { appId: string | null; name: string; type: TransactionType },
  parentAppId: string | null,
  categories: Category[],
): "missing" | "self" | "type" | "nested" | "hasChildren" | "fixed" | null {
  if (!parentAppId) return null;
  const parent = categories.find((c) => c.appId === parentAppId);
  if (!parent || !parent.active) return "missing";
  if (parent.appId === category.appId) return "self";
  if (parent.type !== category.type) return "type";
  // two levels: a parent is top level, and a category with children cannot move under another
  if (parent.parentAppId) return "nested";
  if (category.appId && categories.some((c) => c.parentAppId === category.appId)) return "hasChildren";
  // the app writes rows to a fixed category by name, so it never becomes a group
  if (isFixed(parent.name)) return "fixed";
  return null;
}

/** The categories new entries can pick: active, of the given types, and not a group. */
export function pickable(categories: Category[], types: readonly TransactionType[]): Category[] {
  return categories.filter((c) => c.active && types.includes(c.type) && !isGroup(c, categories));
}

/** The ids, each group with its children: filtering by a group finds the rows of everything in it. */
export function withChildren(ids: readonly string[], categories: Category[]): string[] {
  const set = new Set(ids);
  for (const c of categories) if (c.parentAppId && set.has(c.parentAppId)) set.add(c.appId);
  return [...set];
}

/** "Parent › Child" for a child, the name alone otherwise. */
export function fullName(category: Category, categories: Category[]): string {
  const parent = category.parentAppId ? categories.find((c) => c.appId === category.parentAppId) : undefined;
  return parent ? `${parent.name} › ${category.name}` : category.name;
}

/** The order to list categories in: each top-level one, then its children, by name. */
export function treeOrder(categories: Category[]): Category[] {
  const byName = (a: Category, b: Category) => a.name.localeCompare(b.name);
  const ids = new Set(categories.map((c) => c.appId));
  // a child whose parent is not in the list stands on its own
  const top = categories.filter((c) => !c.parentAppId || !ids.has(c.parentAppId)).sort(byName);
  return top.flatMap((c) => [c, ...categories.filter((k) => k.parentAppId === c.appId).sort(byName)]);
}

export interface GroupTotal {
  /** The top-level category: a group, or a category without a parent. */
  appId: string;
  total: number;
  /** The amounts that make up the total, largest first: each child, and the group's own rows (its own appId). */
  parts: { appId: string; amount: number }[];
}

/**
 * Amounts per category rolled up to their top-level category, largest first (reports: a group's
 * spending and its children, owner 2026-12-07). Amounts of an unknown category stand on their own.
 */
export function rollUp(amounts: Map<string, number>, categories: Category[]): GroupTotal[] {
  const byId = new Map(categories.map((c) => [c.appId, c]));
  const groups = new Map<string, GroupTotal>();
  for (const [appId, amount] of amounts) {
    const parentId = byId.get(appId)?.parentAppId;
    const top = parentId && byId.has(parentId) ? parentId : appId;
    const group = groups.get(top) ?? { appId: top, total: 0, parts: [] };
    group.total += amount;
    group.parts.push({ appId, amount });
    groups.set(top, group);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, parts: g.parts.sort((a, b) => b.amount - a.amount || a.appId.localeCompare(b.appId)) }))
    .sort((a, b) => b.total - a.total || a.appId.localeCompare(b.appId));
}
