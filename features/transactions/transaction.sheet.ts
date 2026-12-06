import "server-only";
import { namesById } from "@/lib/db";
import { listAccounts } from "@/features/accounts";
import { listAnalyticsAccounts } from "@/features/analytics-accounts";
import { listCategories } from "@/features/categories";
import type { TransactionWrite } from "./transaction.rules";

// The app works with ids; the sheet stores names that people pick from a dropdown, and the `*_app_id`
// columns are formulas that look the ids up (Q101). This turns a write into the sheet's columns.

export interface TransactionSheetWrite {
  date: Date;
  person: TransactionWrite["person"];
  category: string;
  account: string;
  amount: number;
  description: string | null;
  recurring: string | null;
  debt: string | null;
  analytics_account: string | null;
  group_id: string | null;
}

/** A link to a row that is not there: the write stops rather than lose the link. */
export class MissingLinkError extends Error {
  constructor(table: string, appId: string) {
    super(`No ${table} with app_id ${appId}`);
    this.name = "MissingLinkError";
  }
}

/** The writes with every link id replaced by the name it points to. Reads only the lists it needs. */
export async function toSheetWrites(writes: TransactionWrite[]): Promise<TransactionSheetWrite[]> {
  const need = (key: "recurring_app_id" | "debt_app_id" | "analytics_account_app_id") => writes.some((w) => w[key]);
  const [categories, accounts, analytics, recurring, debts] = await Promise.all([
    listCategories(),
    listAccounts(),
    need("analytics_account_app_id") ? listAnalyticsAccounts() : Promise.resolve([]),
    need("recurring_app_id") ? namesById("recurring") : Promise.resolve(new Map<string, string>()),
    need("debt_app_id") ? namesById("debt") : Promise.resolve(new Map<string, string>()),
  ]);
  const name = (table: string, names: Map<string, string>, appId: string | null) => {
    if (!appId) return null;
    const found = names.get(appId);
    if (!found) throw new MissingLinkError(table, appId);
    return found;
  };
  const categoryNames = new Map(categories.map((c) => [c.appId, c.name]));
  const accountNames = new Map(accounts.map((a) => [a.appId, a.name]));
  const analyticsNames = new Map(analytics.map((a) => [a.appId, a.name]));
  return writes.map((w) => ({
    date: w.date,
    person: w.person,
    category: name("category", categoryNames, w.category_app_id)!,
    account: name("account", accountNames, w.account_app_id)!,
    amount: w.amount,
    description: w.description,
    recurring: name("recurring", recurring, w.recurring_app_id),
    debt: name("debt", debts, w.debt_app_id),
    analytics_account: name("analytics_account", analyticsNames, w.analytics_account_app_id),
    group_id: w.group_id,
  }));
}
