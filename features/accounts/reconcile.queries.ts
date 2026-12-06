import "server-only";
import type { Currency } from "@/lib/domain";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { listCategories } from "@/features/categories";
import { allTransactionRows } from "@/features/transactions";
import { rangeSums, type RangeSums } from "./reconcile.rules";

/** One account's sums for a date range (R1.8), cached like the other spreadsheet reads (lib/sheets-cache.ts). */
export async function getRangeSums(accountAppId: string, from: Date, to: Date, currency: Currency): Promise<RangeSums> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("accounts.reconcile", async () => {
    const [rows, categories] = await Promise.all([allTransactionRows(), listCategories()]);
    const types = new Map(categories.map((c) => [c.appId, c.type]));
    return rangeSums(rows, (id) => types.get(id), accountAppId, from, to, currency);
  });
}
