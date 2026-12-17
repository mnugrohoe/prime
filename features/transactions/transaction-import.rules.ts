import { calendarDate, parseDay, toCalendarDate, toIsoDay } from "@/lib/dates";
import { isTransfer, persons, signOf, type Currency, type Person, type TransactionType } from "@/lib/domain";
import { evaluateAmount, type NumberFormat } from "@/lib/money";
import type { TransactionWrite } from "./transaction.rules";

// Import from the xlsx template (owner, 2026-12-07). Pure: the server reads the file
// (transaction-import.xlsx.ts) and hands the cells here. One row is an expense or income
// (Category filled) or a transfer between two own accounts (To account filled). Names are matched
// without regard to case or spaces at the ends. Nothing is written while any row has a problem.

/** The template's columns, in order (A to G). */
export const importColumns = ["date", "person", "account", "category", "toAccount", "amount", "description"] as const;
export type ImportColumn = (typeof importColumns)[number];

/** At most this many rows in one file. */
export const IMPORT_MAX_ROWS = 500;
/** At most this many bytes in one file; also the server action's body limit (1 MB). */
export const IMPORT_MAX_BYTES = 900_000;
/** The most an uploaded file may unpack to, counted while it unpacks (Cloudflare audit lot C4). */
export const IMPORT_MAX_UNPACKED = 20_000_000;

export type CellValue = string | number | boolean | Date | null;

/** One filled row of the sheet. `line` is its row number in Excel. */
export interface RawImportRow {
  line: number;
  cells: Record<ImportColumn, CellValue>;
}

export type ImportProblem =
  | "date"
  | "person"
  | "account"
  | "category"
  | "both"
  | "neither"
  | "toAccount"
  | "same"
  | "currencies"
  | "amount"
  | "description";

export interface ImportContext {
  accounts: { appId: string; name: string; currency: Currency; active: boolean }[];
  categories: { appId: string; name: string; type: TransactionType; active: boolean; parentAppId?: string | null }[];
  /** Words accepted for each person besides the stored value (the labels in the person's language). */
  personLabels: Record<Person, string>;
  format: NumberFormat;
}

/** A row as checked, for the preview and for the write. */
export interface ImportRow {
  line: number;
  /** `yyyy-MM-dd`, or null when the date could not be read. */
  date: string | null;
  person: Person | null;
  kind: "entry" | "transfer";
  accountAppId: string | null;
  categoryAppId: string | null;
  toAccountAppId: string | null;
  amount: number | null;
  description: string;
  /** The cells as written, for the preview. */
  shown: { account: string; category: string; toAccount: string; amount: string };
  problems: ImportProblem[];
  /** Same date, account, amount and direction as a row already saved. */
  duplicate: boolean;
}

const fold = (text: string) => text.trim().replace(/\s+/g, " ").toLocaleLowerCase();

export function cellText(value: CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return toIsoDay(value);
  return String(value).trim();
}

/** Excel's day 0 is 30 Dec 1899 (its 1900 leap-year bug is already counted in the serial). */
export function excelSerialToDate(serial: number): Date | null {
  if (!Number.isFinite(serial) || serial < 1 || serial > 2958465) return null;
  const date = calendarDate(1899, 12, 30);
  date.setUTCDate(date.getUTCDate() + Math.floor(serial));
  return date;
}

export function readDate(value: CellValue): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : toCalendarDate(value);
  if (typeof value === "number") return excelSerialToDate(value);
  if (typeof value === "string") return parseDay(value);
  return null;
}

/** A positive amount with at most 2 decimals, below a trillion (the form's rule); else null. */
export function readAmount(value: CellValue, format: NumberFormat): number | null {
  let n: number | null = null;
  if (typeof value === "number") n = value;
  else if (typeof value === "string") {
    const text = value.replace(/^\s*(rp|idr|usd|\$)\s*/i, "").trim();
    // only plain numbers: a sum typed as text is not a statement amount
    n = /^[0-9.,\s]+$/.test(text) ? evaluateAmount(text, format) : null;
  }
  if (n === null || !Number.isFinite(n) || n <= 0 || n >= 1_000_000_000_000) return null;
  return Math.round(n * 100) === n * 100 ? n : null;
}

export function readPerson(value: CellValue, labels: Record<Person, string>): Person | null {
  const text = fold(cellText(value));
  if (!text) return null;
  return persons.find((p) => fold(p) === text || fold(labels[p]) === text) ?? null;
}

/**
 * Checks every row. The categories offered are the ones the entry form offers: active, not a transfer and not a
 * group (a group holds its children; audit A1, 2026-12-17). A group's name reads as an unknown category.
 */
export function checkImportRows(raw: RawImportRow[], ctx: ImportContext): ImportRow[] {
  const accounts = new Map(ctx.accounts.filter((a) => a.active).map((a) => [fold(a.name), a]));
  const groups = new Set(ctx.categories.flatMap((c) => (c.parentAppId ? [c.parentAppId] : [])));
  const categories = new Map(
    ctx.categories.filter((c) => c.active && !isTransfer(c.type) && !groups.has(c.appId)).map((c) => [fold(c.name), c]),
  );
  return raw.map(({ line, cells }) => {
    const problems: ImportProblem[] = [];
    const date = readDate(cells.date);
    if (!date) problems.push("date");
    const person = readPerson(cells.person, ctx.personLabels);
    if (!person) problems.push("person");

    const shown = {
      account: cellText(cells.account),
      category: cellText(cells.category),
      toAccount: cellText(cells.toAccount),
      amount: cellText(cells.amount),
    };
    const account = accounts.get(fold(shown.account)) ?? null;
    if (!account) problems.push("account");

    const kind = shown.toAccount ? "transfer" : "entry";
    let category = null;
    let toAccount = null;
    if (shown.toAccount && shown.category) problems.push("both");
    else if (!shown.toAccount && !shown.category) problems.push("neither");
    else if (kind === "entry") {
      category = categories.get(fold(shown.category)) ?? null;
      if (!category) problems.push("category");
    } else {
      toAccount = accounts.get(fold(shown.toAccount)) ?? null;
      if (!toAccount) problems.push("toAccount");
      else if (account && toAccount.appId === account.appId) problems.push("same");
      // one amount in the template: a transfer between two currencies needs both, so it is entered in the form
      else if (account && toAccount.currency !== account.currency) problems.push("currencies");
    }

    const amount = readAmount(cells.amount, ctx.format);
    if (amount === null) problems.push("amount");
    const description = cellText(cells.description);
    if (description.length > 200) problems.push("description");

    return {
      line,
      date: date ? toIsoDay(date) : null,
      person,
      kind,
      accountAppId: account?.appId ?? null,
      categoryAppId: category?.appId ?? null,
      toAccountAppId: toAccount?.appId ?? null,
      amount,
      description,
      shown,
      problems,
      duplicate: false,
    };
  });
}

/** A saved row, as far as the duplicate check needs it. */
export interface SavedRow {
  date: Date;
  account_app_id: string;
  category_app_id: string;
  amount: number;
}

const dupKey = (day: string, accountAppId: string, amount: number, sign: number) =>
  `${day}|${accountAppId}|${Math.round(amount * 100)}|${sign}`;

/**
 * Marks rows that look entered already: a saved row with the same date, account, amount and direction
 * (a transfer by its source). Each saved row matches once, so two equal top-ups on one day in the file
 * against one saved row mark only the second.
 */
export function markDuplicates(
  rows: ImportRow[],
  saved: SavedRow[],
  typeOf: (categoryAppId: string) => TransactionType | undefined,
): ImportRow[] {
  const left = new Map<string, number>();
  for (const row of saved) {
    const type = typeOf(row.category_app_id);
    const key = dupKey(toIsoDay(row.date), row.account_app_id, row.amount, type ? signOf(type) : -1);
    left.set(key, (left.get(key) ?? 0) + 1);
  }
  return rows.map((row) => {
    if (!row.date || !row.accountAppId || row.amount === null) return row;
    const type = row.kind === "transfer" ? "TRANSFER_OUT" : row.categoryAppId ? typeOf(row.categoryAppId) : undefined;
    if (!type) return row;
    const key = dupKey(row.date, row.accountAppId, row.amount, signOf(type));
    const count = left.get(key) ?? 0;
    if (count === 0) return row;
    left.set(key, count - 1);
    return { ...row, duplicate: true };
  });
}

/** The date range the rows cover, for reading the saved rows to compare with. */
export function importRange(rows: ImportRow[]): { from: Date; to: Date } | null {
  const days = rows.flatMap((row) => (row.date ? [row.date] : [])).sort();
  if (days.length === 0) return null;
  return { from: parseDay(days[0]!)!, to: parseDay(days[days.length - 1]!)! };
}

/**
 * The rows to write, for rows without problems: one row per entry, two per transfer (out and in, one
 * group_id). `newId` makes a group_id. Rows marked as duplicates are left out unless `withDuplicates`.
 */
export function importWrites(
  rows: ImportRow[],
  transferCategories: { out: string; in: string },
  newId: () => string,
  withDuplicates: boolean,
): TransactionWrite[] {
  const writes: TransactionWrite[] = [];
  for (const row of rows) {
    if (row.problems.length > 0 || (row.duplicate && !withDuplicates)) continue;
    const base = {
      date: parseDay(row.date!)!,
      person: row.person!,
      amount: row.amount!,
      description: row.description || null,
      recurring_app_id: null,
      debt_app_id: null,
      analytics_account_app_id: null,
    };
    if (row.kind === "entry") {
      writes.push({ ...base, account_app_id: row.accountAppId!, category_app_id: row.categoryAppId!, group_id: null });
      continue;
    }
    const group = newId();
    writes.push(
      { ...base, account_app_id: row.accountAppId!, category_app_id: transferCategories.out, group_id: group },
      { ...base, account_app_id: row.toAccountAppId!, category_app_id: transferCategories.in, group_id: group },
    );
  }
  return writes;
}

/** True when the bytes start like a zip file, which every xlsx is. */
export function looksLikeXlsx(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

/**
 * The total unpacked size the zip's central directory declares, or null when it cannot be read.
 * Checked before unpacking, so a small file that unpacks to gigabytes is refused.
 */
export function zipUnpackedSize(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // the end-of-central-directory record is in the last 64 KB + 22 bytes
  for (let end = bytes.length - 22; end >= Math.max(0, bytes.length - 65_557); end--) {
    if (view.getUint32(end, true) !== 0x06054b50) continue;
    const entries = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    let total = 0;
    for (let i = 0; i < entries; i++) {
      if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) return null;
      const size = view.getUint32(at + 24, true);
      // 0xffffffff: a zip64 entry, never in a file this small
      if (size === 0xffffffff) return null;
      total += size;
      at += 46 + view.getUint16(at + 28, true) + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return total;
  }
  return null;
}
