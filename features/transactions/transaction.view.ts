import { parseDay, toIsoDay } from "@/lib/dates";
import { isTransfer, signOf, type Currency, type Person, type TransactionType } from "@/lib/domain";
import type { NumberFormat } from "@/lib/money";
import type { MoneyTone } from "@/components/money";
import type { DayRange } from "@/components/date-range.rules";
import type { Account } from "@/features/accounts/client";
import type { Category, LearnedKeywords } from "@/features/categories/client";
import type { TransactionPage } from "./transaction.queries";
import { transferRoleOf, type Transaction } from "./transaction.rules";
import type { TransactionFilter } from "./transaction.schema";

// What the list and the form need on the client, and the pure helpers that shape it. No server code.

/** Everything the list and form look up by id, loaded once by the screen. */
export interface Lookups {
  categories: Category[];
  accounts: Account[];
  analytics: { appId: string; name: string; active: boolean }[];
  /** Recurring bills and debts an entry may be linked to. */
  bills: { appId: string; name: string; active: boolean }[];
  debts: { appId: string; name: string; active: boolean }[];
  /** Rows per category, for the "often used" chips. */
  useCount: Record<string, number>;
  /** Rows per account, for the account's "often used" chips (owner 2026-12-09). */
  accountUse: Record<string, number>;
  /** Words the entries tie to a category, learned each night: suggestions after the keywords. */
  learned: LearnedKeywords;
  /** IDR per unit, for the transfer's rate hint. */
  rates: Record<string, number>;
  defaultPerson: Person;
  /** Today in the user's time zone, `yyyy-MM-dd`. */
  today: string;
  format: NumberFormat;
  /** Developer debug mode: forms show row ids. */
  debug: boolean;
  /** Intl locale for dates (`en-GB`, `id-ID`). */
  locale: string;
}

/** The list filters as the controls hold them. `period` is the days the person picked, or null for all time. */
/** The picks of one filter chip: rows with any of `ids`, or with none of them when `not`. */
export interface Pick<T extends string = string> {
  not: boolean;
  ids: T[];
}

export interface ListFilter {
  period: DayRange | null;
  /** A fixed date range (`yyyy-MM-dd`, both included), as on the reconcile page; kept when filters clear. */
  from: string | null;
  to: string | null;
  /** The account a page shows (an account, Reconcile); kept when filters clear. */
  accountAppId: string | null;
  /** The filters (components/facet-filter.tsx): some accounts, categories, people; `not` is no longer set. */
  accounts: Pick | null;
  categories: Pick | null;
  persons: Pick<Person> | null;
  text: string;
  minAmount: number | null;
  maxAmount: number | null;
}

/**
 * TanStack Query key of every filtered list. Other reads sit under "transactions" too (Reconcile's sums,
 * the graph and calendar), so a save refreshes them all, but only keys under this one hold list pages.
 */
export const transactionListsKey = ["transactions", "list"] as const;

/** TanStack Query key of one filtered list. Saves invalidate every "transactions" key. */
export const transactionsKey = (filter: ListFilter) => [...transactionListsKey, filter] as const;

/** The paging options, shared by the screen's prefetch and the list. */
export function pageParams() {
  return { initialPageParam: null as string | null, getNextPageParam: (last: TransactionPage) => last.cursor };
}

export function emptyFilter(period: DayRange | null = null): ListFilter {
  return { period, from: null, to: null, accountAppId: null, accounts: null, categories: null, persons: null, text: "", minAmount: null, maxAmount: null };
}

/** The query filter for the server: the picked period, narrowed further by a fixed range. */
export function toQueryFilter(list: ListFilter): TransactionFilter {
  const filter: TransactionFilter = {};
  const periodFrom = list.period ? parseDay(list.period.from) : null;
  const periodTo = list.period ? parseDay(list.period.to) : null;
  if (periodFrom) filter.from = periodFrom;
  if (periodTo) filter.to = periodTo;
  const from = list.from ? parseDay(list.from) : null;
  const to = list.to ? parseDay(list.to) : null;
  if (from && (!filter.from || from > filter.from)) filter.from = from;
  if (to && (!filter.to || to < filter.to)) filter.to = to;
  if (list.accountAppId) filter.accountAppIds = [list.accountAppId];
  else if (list.accounts?.ids.length) filter[list.accounts.not ? "notAccountAppIds" : "accountAppIds"] = list.accounts.ids;
  if (list.categories?.ids.length) filter[list.categories.not ? "notCategoryAppIds" : "categoryAppIds"] = list.categories.ids;
  if (list.persons?.ids.length) filter[list.persons.not ? "notPersons" : "persons"] = list.persons.ids;
  if (list.text.trim()) filter.text = list.text.trim();
  if (list.minAmount !== null) filter.minAmount = list.minAmount;
  if (list.maxAmount !== null) filter.maxAmount = list.maxAmount;
  return filter;
}


/**
 * Date header of the list (DESIGN.md §5): Today, Yesterday, or `Mon 1 Dec` (with the year when not this year).
 * A day after today gets `· Scheduled` when `words.scheduled` is given: it is not in a balance yet (docs/23-REDESIGN.md §2.1).
 */
export function dayLabel(date: Date, today: string, words: { today: string; yesterday: string; scheduled?: string }): string {
  const now = parseDay(today);
  if (now) {
    const days = Math.round((now.getTime() - date.getTime()) / 86_400_000);
    if (days === 0) return words.today;
    if (days === 1) return words.yesterday;
    if (days < 0 && words.scheduled) return `${dayText(date, now)} · ${words.scheduled}`;
  }
  return dayText(date, now);
}

function dayText(date: Date, now: Date | null): string {
  const sameYear = now?.getUTCFullYear() === date.getUTCFullYear();
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  }).format(date);
}

/** Income green, expense rose, transfers muted (DESIGN.md §3 Money). */
export function toneOf(type: TransactionType | undefined): MoneyTone {
  if (!type) return "plain";
  if (isTransfer(type)) return "transfer";
  return signOf(type) > 0 ? "income" : "expense";
}

/** One line of the list: a single entry, a collapsed transfer or split, or one of its legs. */
export interface ListRow {
  id: string;
  kind: "single" | "group" | "leg";
  date: Date;
  /** The entry itself; for a group, its first leg. */
  entry: Transaction;
  legs: Transaction[];
  /** Signed amount and its currency; null for a split over several currencies. */
  amount: { value: number; currency: Currency } | null;
  tone: MoneyTone;
  subRows?: ListRow[];
}

/**
 * Collapses rows that share a `group_id` into one line that expands (docs/02-DESIGN.md §3.6). A
 * group sits where its newest leg is. A transfer shows the amount that left; a split its signed total.
 * A group with a single leg in view (a filter hid the rest) is shown as a plain row.
 */
export function toListRows(
  rows: Transaction[],
  typeOf: (categoryAppId: string) => TransactionType | undefined,
  currencyOf: (accountAppId: string) => Currency | undefined,
): ListRow[] {
  const byGroup = new Map<string, Transaction[]>();
  for (const row of rows) if (row.groupId) byGroup.set(row.groupId, [...(byGroup.get(row.groupId) ?? []), row]);

  const single = (entry: Transaction, kind: ListRow["kind"]): ListRow => {
    const type = typeOf(entry.categoryAppId);
    return {
      id: entry.appId,
      kind,
      date: entry.date,
      entry,
      legs: [entry],
      amount: { value: (type ? signOf(type) : -1) * entry.amount, currency: currencyOf(entry.accountAppId) ?? "IDR" },
      tone: toneOf(type),
    };
  };

  const seen = new Set<string>();
  const list: ListRow[] = [];
  for (const row of rows) {
    const legs = row.groupId ? byGroup.get(row.groupId)! : [row];
    if (legs.length < 2) {
      list.push(single(row, "single"));
      continue;
    }
    if (seen.has(row.groupId!)) continue;
    seen.add(row.groupId!);
    // a transfer: at least one out and one in row, any others its fees (groupShape, owner 2026-12-05)
    const roles = legs.map((leg) => transferRoleOf(typeOf(leg.categoryAppId)));
    const transfer = roles.includes("out") && roles.includes("in") && !roles.includes(null);
    const subRows = legs.map((leg) => single(leg, "leg"));
    let amount: ListRow["amount"];
    if (transfer) {
      // the money that left: the sum of the out rows when they share a currency, else the first one's
      const outs = subRows.filter((leg) => typeOf(leg.entry.categoryAppId) === "TRANSFER_OUT");
      const currencies = new Set(outs.map((leg) => leg.amount!.currency));
      amount =
        currencies.size === 1
          ? { value: outs.reduce((sum, leg) => sum + leg.amount!.value, 0), currency: outs[0]!.amount!.currency }
          : outs[0]!.amount;
    } else {
      const currencies = new Set(subRows.map((leg) => leg.amount!.currency));
      amount =
        currencies.size === 1
          ? { value: subRows.reduce((sum, leg) => sum + leg.amount!.value, 0), currency: [...currencies][0] }
          : null;
    }
    list.push({
      id: `group:${row.groupId}`,
      kind: "group",
      date: row.date,
      entry: row,
      legs,
      amount,
      tone: transfer ? "transfer" : amount && amount.value > 0 ? "income" : "expense",
      subRows,
    });
  }
  return list;
}

function fitsPick<T extends string>(pick: Pick<T> | null, value: T): boolean {
  if (!pick?.ids.length) return true;
  return pick.ids.includes(value) !== pick.not;
}

/** Whether a plain row belongs in a list with this filter (a text search never takes an unsaved row). */
export function fitsFilter(row: Transaction, filter: ListFilter): boolean {
  const day = toIsoDay(row.date);
  if (filter.period && (day < filter.period.from || day > filter.period.to)) return false;
  if (filter.from && day < filter.from) return false;
  if (filter.to && day > filter.to) return false;
  if (filter.accountAppId && row.accountAppId !== filter.accountAppId) return false;
  if (!filter.accountAppId && !fitsPick(filter.accounts, row.accountAppId)) return false;
  if (!fitsPick(filter.categories, row.categoryAppId)) return false;
  if (!fitsPick(filter.persons, row.person)) return false;
  if (filter.text.trim()) return false;
  if (filter.minAmount !== null && row.amount < filter.minAmount) return false;
  if (filter.maxAmount !== null && row.amount > filter.maxAmount) return false;
  return true;
}

/**
 * The loaded pages with a row saved before the server answers (docs/17-PERFORMANCE.md #2): any row with
 * its id is taken out, and the row goes in at the top of its day when the filter takes it. A row older
 * than every loaded row waits for its page, unless this is the last page. An edited row stays in a
 * searched list: only the server can say whether it still matches, and it is shown while it saves.
 */
export function withDraft(pages: TransactionPage[], draft: Transaction, filter: ListFilter): TransactionPage[] {
  const next = without(pages, draft.appId);
  const here = pages.some((page) => page.rows.some((row) => row.appId === draft.appId));
  return fitsFilter(draft, here ? { ...filter, text: "" } : filter) ? inDateOrder(next, draft) : next;
}

/**
 * The pages as they are now, with one draft taken back after its save failed: the draft goes, and the row
 * it replaced (from the pages before it was shown) comes back. Drafts of other saves still running stay.
 */
export function withoutDraft(pages: TransactionPage[], before: TransactionPage[], appId: string): TransactionPage[] {
  const next = without(pages, appId);
  const original = before.flatMap((page) => page.rows).find((row) => row.appId === appId);
  // the row was in this list before, so it goes back whatever the filter says (a search never takes a draft)
  return original ? inDateOrder(next, original) : next;
}

/**
 * The pages after a draft's save: the row takes the id the server gave it, so it can be opened before
 * the list is read again. A list that already read the saved row drops the draft.
 */
export function withSavedId(pages: TransactionPage[], draftId: string, appId: string): TransactionPage[] {
  if (draftId === appId) return pages;
  if (pages.some((page) => page.rows.some((row) => row.appId === appId))) return without(pages, draftId);
  return pages.map((page) => ({ ...page, rows: page.rows.map((row) => (row.appId === draftId ? { ...row, appId } : row)) }));
}

/** Copies of the pages without the row of this id. */
function without(pages: TransactionPage[], appId: string): TransactionPage[] {
  return pages.map((page) => ({ ...page, rows: page.rows.filter((row) => row.appId !== appId) }));
}

/** Puts the row at the top of its day in pages just copied; older than every loaded row, only on the last page. */
function inDateOrder(next: TransactionPage[], row: Transaction): TransactionPage[] {
  for (const page of next) {
    const at = page.rows.findIndex((r) => r.date.getTime() <= row.date.getTime());
    if (at >= 0) {
      page.rows.splice(at, 0, row);
      return next;
    }
  }
  const last = next.at(-1);
  if (last && last.cursor === null) last.rows.push(row);
  return next;
}

/** The accounts used most often for a new entry: active ones with rows, most rows first (owner 2026-12-09). */
export function mostUsedAccounts<A extends { appId: string; name: string; active: boolean }>(
  accounts: A[],
  useCount: Record<string, number>,
  limit = 3,
): A[] {
  return accounts
    .filter((a) => a.active && (useCount[a.appId] ?? 0) > 0)
    .sort((a, b) => (useCount[b.appId] ?? 0) - (useCount[a.appId] ?? 0) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** The filters a link may carry (`?categories=a,b&from=…&to=…`, from a budget), or null when it has none. */
export function linkedFilter(params: URLSearchParams): Partial<ListFilter> | null {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
  const ids = (params.get("categories") ?? "").split(",").filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const period = day.test(from) && day.test(to) ? { from, to } : null;
  if (!period && ids.length === 0) return null;
  return { period, categories: ids.length ? { not: false, ids } : null };
}

