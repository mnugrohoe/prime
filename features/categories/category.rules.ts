import type { TransactionType } from "@/lib/domain";

// Pure rules of categories. No Sheets calls.

export interface Category {
  appId: string;
  name: string;
  type: TransactionType;
  inReports: boolean;
  inWealth: boolean;
  active: boolean;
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
  "Transportation/Travel": "EXPENSE",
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
 * "indomaret point" beats "indomaret". Only active categories of the given types are considered.
 */
export function suggestCategory(
  description: string,
  categories: Category[],
  types: readonly TransactionType[],
): Category | null {
  const text = ` ${normalizeKeyword(description)} `;
  if (text.trim() === "") return null;
  let best: { category: Category; length: number } | null = null;
  for (const category of categories) {
    if (!category.active || !types.includes(category.type)) continue;
    for (const keyword of category.keywords) {
      if (keyword && text.includes(keyword) && (!best || keyword.length > best.length))
        best = { category, length: keyword.length };
    }
  }
  return best?.category ?? null;
}

/** The categories used most often, from a count per category id (10: 3.2 #3). */
export function mostUsed(
  categories: Category[],
  useCount: Record<string, number>,
  types: readonly TransactionType[],
  limit = 4,
): Category[] {
  return categories
    .filter((c) => c.active && types.includes(c.type) && (useCount[c.appId] ?? 0) > 0)
    .sort((a, b) => (useCount[b.appId] ?? 0) - (useCount[a.appId] ?? 0) || a.name.localeCompare(b.name))
    .slice(0, limit);
}
