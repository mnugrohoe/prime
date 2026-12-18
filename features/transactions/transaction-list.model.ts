import { persons, type Person, type TransactionType } from "@/lib/domain";
import { dayLabel, type ListRow, type Lookups } from "./transaction.view";

// How the transactions list names, sorts and groups its rows (audit A5, 2026-12-17): pure, so it is tested
// (transaction-list.model.test.ts). The hook (use-transaction-list.ts) keeps the React state and the query and
// asks this module for the rest. Before, these rules lived inside the hook and were worked out on every render.

/**
 * What the header rows group by: one field, picked in the Group by toggle (owner 2026-12-08, audit 011: the
 * Odoo-style search went, the headers that fold with their count and total stayed); a grouped field leaves
 * the columns (owner, 2026-12-05). Month and category stay in the type for the rules below.
 */
export type GroupBy = "date" | "month" | "person" | "account" | "category";
export const groupByValues = ["date", "person", "account"] as const;
const MAX_LEVELS = 1;

/** A group header row: its level, its name, and what it holds of the rows loaded. */
export interface GroupHeader {
  /** The keys from the top level down, joined: the id that folds it. */
  path: string;
  level: number;
  label: string;
  count: number;
  /** Income minus expense in IDR; transfers move money between accounts and count nothing. */
  total: number;
  open: boolean;
  /** A second-level header under a folded first level. */
  hidden: boolean;
}

/** The Group by choice kept in the browser; a value from before 2026-12-08 is one field, not a list. */
export function readGroupBy(saved: string | null): GroupBy[] | null {
  if (!saved) return null;
  const isField = (v: unknown): v is GroupBy => typeof v === "string" && (groupByValues as readonly string[]).includes(v);
  if (isField(saved)) return [saved];
  try {
    const parsed: unknown = JSON.parse(saved);
    if (Array.isArray(parsed)) return parsed.filter(isField).slice(0, MAX_LEVELS);
  } catch {
    // ignore a broken value
  }
  return null;
}

/** The words the list's names need. */
export interface ListWords {
  people: Record<Person, string>;
  today: string;
  yesterday: string;
  /** Added after the date of a day after today (docs/23-REDESIGN.md §2.1). */
  scheduled?: string;
  transferOf: string;
  /** "Split ({count})". */
  splitOf: string;
}

/** The list's names and amounts for the lookups and words given. Build it once per change of either. */
export function listModel(lookups: Pick<Lookups, "categories" | "accounts" | "rates" | "today" | "locale">, words: ListWords) {
  const typeById = new Map(lookups.categories.map((c) => [c.appId, c.type]));
  const typeOf = (id: string): TransactionType | undefined => typeById.get(id);
  const categoryById = new Map(lookups.categories.map((c) => [c.appId, c]));
  const accountById = new Map(lookups.accounts.map((a) => [a.appId, a]));
  const monthName = new Intl.DateTimeFormat(lookups.locale, { month: "long", year: "numeric", timeZone: "UTC" });

  /** The account a row is filed under: a transfer goes under the account the money left. */
  function accountOfRow(row: ListRow): string {
    if (row.kind === "group" && row.tone === "transfer") {
      const out = row.legs.find((leg) => typeOf(leg.categoryAppId) === "TRANSFER_OUT") ?? row.legs[0];
      return out.accountAppId;
    }
    return row.entry.accountAppId;
  }

  /** A transfer or split's "category" is its kind; a plain row's is its category. */
  function categoryKeyOf(row: ListRow): string {
    return row.kind === "group" ? `~${row.tone}` : row.entry.categoryAppId;
  }

  /** A row's title: its category, or "Transfer" or "Split (n)" for a group. */
  function titleOf(row: ListRow): string {
    if (row.kind !== "group") return categoryById.get(row.entry.categoryAppId)?.name ?? "?";
    return row.tone === "transfer" ? words.transferOf : words.splitOf.replace("{count}", String(row.legs.length));
  }

  /** A single row's category, for its icon; none for a group. */
  function categoryOf(row: ListRow) {
    return row.kind === "group" ? undefined : categoryById.get(row.entry.categoryAppId);
  }

  /** "From → To" for a transfer, else the account's name. */
  function accountLine(row: ListRow): string {
    if (row.kind === "group" && row.tone === "transfer") {
      // "Mandiri → CIMB, Mandiri CC": every source, then every destination (each account once)
      const names = (type: TransactionType) =>
        [...new Set(row.legs.filter((leg) => typeOf(leg.categoryAppId) === type).map((leg) => leg.accountAppId))]
          .map((id) => accountById.get(id)?.name ?? "?")
          .join(", ");
      return `${names("TRANSFER_OUT")} → ${names("TRANSFER_IN")}`;
    }
    return accountById.get(row.entry.accountAppId)?.name ?? "?";
  }

  /** The line under the title: the description and, unless grouped by account, the account. */
  function secondLineOf(row: ListRow, groupBy: readonly GroupBy[]): string {
    return [row.entry.description, groupBy.includes("account") ? null : accountLine(row)].filter(Boolean).join(" · ");
  }

  function groupKeyOf(field: GroupBy, row: ListRow): string {
    if (field === "person") return row.entry.person;
    if (field === "account") return accountOfRow(row);
    if (field === "category") return categoryKeyOf(row);
    if (field === "month") return row.date.toISOString().slice(0, 7);
    return String(row.date.getTime());
  }

  function groupLabelOf(field: GroupBy, row: ListRow): string {
    if (field === "person") return words.people[row.entry.person];
    if (field === "account") {
      const account = accountById.get(accountOfRow(row));
      return account ? `${account.name} · ${account.currency}` : "?";
    }
    if (field === "category") return titleOf(row);
    if (field === "month") return monthName.format(row.date);
    return dayLabel(row.date, lookups.today, words);
  }

  /** Order of the groups: dates and months newest first, people in their order, names A to Z. */
  function compareBy(field: GroupBy, a: ListRow, b: ListRow): number {
    if (field === "date" || field === "month") return groupKeyOf(field, b).localeCompare(groupKeyOf(field, a), undefined, { numeric: true });
    if (field === "person") return persons.indexOf(a.entry.person) - persons.indexOf(b.entry.person);
    return groupLabelOf(field, a).toLowerCase().localeCompare(groupLabelOf(field, b).toLowerCase());
  }

  /** A row's signed amount in IDR for a group's total; a transfer counts nothing. */
  function idrOf(row: ListRow): number {
    if (!row.amount || row.tone === "transfer") return 0;
    const rate = row.amount.currency === "IDR" ? 1 : (lookups.rates[row.amount.currency] ?? 0);
    return row.amount.value * rate;
  }

  /** The rows in group order; rows stay newest first inside each group (the sort is stable). */
  function sortForGroups(rows: ListRow[], groupBy: readonly GroupBy[]): ListRow[] {
    if (groupBy.length === 0 || (groupBy.length === 1 && groupBy[0] === "date")) return rows;
    return [...rows].sort((a, b) => {
      for (const field of groupBy) {
        const order = compareBy(field, a, b);
        if (order !== 0) return order;
      }
      return 0;
    });
  }

  /**
   * The header rows before each top-level row that starts a group, with each group's count and total, and the
   * rows inside a folded group (kept in the data, left out of the drawn list). `rows` in group order.
   *
   * A day after today starts folded, so the list opens with today near the top and the scheduled days as one
   * header each (redesign stage 4: rows dated 28 to 31 Dec pushed today below the fold). For those days
   * `folded` holds the ones opened: the same toggle opens and folds either kind.
   */
  function groupHeaders(rows: ListRow[], groupBy: readonly GroupBy[], toggled: ReadonlySet<string>) {
    const laterDay = (row: ListRow) => row.date.toISOString().slice(0, 10) > lookups.today;
    const foldedPaths = new Set<string>();
    for (const row of rows)
      groupBy.forEach((field, level) => {
        const path = groupBy.slice(0, level + 1).map((f) => groupKeyOf(f, row)).join("|");
        const later = field === "date" && laterDay(row);
        if (toggled.has(path) !== later) foldedPaths.add(path);
      });
    const folded: ReadonlySet<string> = foldedPaths;
    const headerBefore = new Map<string, GroupHeader[]>();
    const hiddenRows = new Set<string>();
    const stats = new Map<string, { count: number; total: number }>();
    const pathsOf = (row: ListRow) => groupBy.map((_, level) => groupBy.slice(0, level + 1).map((field) => groupKeyOf(field, row)).join("|"));
    for (const row of rows)
      for (const path of pathsOf(row)) {
        const stat = stats.get(path) ?? { count: 0, total: 0 };
        stat.count += 1;
        stat.total += idrOf(row);
        stats.set(path, stat);
      }
    let last: string[] = [];
    for (const row of rows) {
      const paths = pathsOf(row);
      const headers: GroupHeader[] = [];
      paths.forEach((path, level) => {
        if (path === last[level]) return;
        const parentFolded = paths.slice(0, level).some((p) => folded.has(p));
        const stat = stats.get(path)!;
        headers.push({ path, level, label: groupLabelOf(groupBy[level], row), count: stat.count, total: stat.total, open: !folded.has(path), hidden: parentFolded });
      });
      if (headers.length > 0) headerBefore.set(row.id, headers);
      if (paths.some((p) => folded.has(p))) hiddenRows.add(row.id);
      last = paths;
    }
    return { headerBefore, hiddenRows };
  }

  return { typeOf, accountById, accountOfRow, titleOf, categoryOf, accountLine, secondLineOf, sortForGroups, groupHeaders };
}

export type ListModel = ReturnType<typeof listModel>;
