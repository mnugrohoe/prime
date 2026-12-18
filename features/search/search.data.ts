import "server-only";
import type { CurrentUser } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { listAssets } from "@/features/assets";
import { listCategories } from "@/features/categories";
import { listTransactions } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { listVendors } from "@/features/vendors";
import { calendarDate, dayText, todayIn } from "@/lib/dates";
import { intlLocales, type Locale } from "@/lib/i18n/config";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { PER_KIND, pickMatches, queryWords, type RecordHit } from "./search.rules";

// The palette's record search on the server (R4.8, Q92). Transactions are searched by their text from the
// start of last year (two year spreadsheets at most, so a search never reads every year); assets by name,
// plate, serial number and place; vendors by name, type and address. Every role may open all three pages.

export async function searchRecords(user: CurrentUser, query: string): Promise<RecordHit[]> {
  const words = queryWords(query);
  if (words.length === 0) return [];
  const today = todayIn(user.timezone);
  const from = calendarDate(today.getUTCFullYear() - 1, 1, 1);
  const locale = intlLocales[user.locale as Locale] ?? intlLocales.en;
  const [page, accounts, categories, assets, vendors, own, messages] = await Promise.all([
    listTransactions({ from, text: query.trim() }, null, PER_KIND),
    listAccounts(),
    listCategories(),
    listAssets(),
    listVendors(),
    findUserSettings(user.id),
    messagesFor(user.locale),
  ]);
  const format = (own?.numberFormat ?? "id") as NumberFormat;
  const account = new Map(accounts.map((a) => [a.appId, a]));
  const category = new Map(categories.map((c) => [c.appId, c.name]));

  const transactions: RecordHit[] = page.rows.map((row) => {
    const currency = account.get(row.accountAppId)?.currency ?? "IDR";
    return {
      kind: "transaction",
      url: `/transactions?open=${row.appId}`,
      label: row.description || category.get(row.categoryAppId) || "",
      detail: `${dayText(row.date, locale)} · ${formatMoney(row.amount, currency, format)}`,
    };
  });
  const assetHits: RecordHit[] = pickMatches(assets, words, (a) => [a.name, a.plateNumber, a.serialNumber, a.location]).map((a) => ({
    kind: "asset",
    url: `/assets/${a.appId}`,
    label: a.name,
    detail: [messages.assets.types[a.type], a.plateNumber].filter(Boolean).join(" · "),
  }));
  const vendorHits: RecordHit[] = pickMatches(vendors, words, (v) => [v.name, v.type, v.address]).map((v) => ({
    kind: "vendor",
    url: "/vendors",
    label: v.name,
    detail: v.type,
  }));
  return [...transactions, ...assetHits, ...vendorHits];
}
