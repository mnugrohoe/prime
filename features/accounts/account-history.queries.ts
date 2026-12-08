import "server-only";
import { prisma } from "@/lib/prisma";
import { plainRows } from "@/lib/prisma-rows";
import { recordLog } from "@/lib/app-log";
import { cacheTag } from "next/cache";
import { sheetsCacheEntry } from "@/lib/sheets-cache";
import { HISTORY_TAG } from "./account-history.job";
import type { WealthDay } from "./account-history.rules";

// Read side of the stored history (migrations 0013, 0014). Cached with the spreadsheet reads and under
// HISTORY_TAG, which a rebuild expires (the nightly job, or the background one after a save); the job
// also expires the spreadsheet tag. Null when Supabase does not answer, so the page still
// shows and the chart says it could not load.

/** Read in pages of 1000 rows, so a long history never comes back in one answer. */
const PAGE = 1000;

async function readPaged<T>(name: string, page: (skip: number, take: number) => Promise<T[]>): Promise<T[] | null> {
  try {
    const all: T[] = [];
    for (let skip = 0; ; skip += PAGE) {
      const data = await page(skip, PAGE);
      all.push(...data);
      if (data.length < PAGE) return all;
    }
  } catch (error) {
    await recordLog(`history.${name}`, error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return null;
  }
}

export async function readWealthDays(): Promise<WealthDay[] | null> {
  "use cache: remote";
  sheetsCacheEntry();
  cacheTag(HISTORY_TAG);
  const rows = await readPaged("wealth", async (skip, take) =>
    plainRows<{ day: string; value_idr: number }>("wealth_day", await prisma().wealth_day.findMany({ orderBy: { day: "asc" }, skip, take })),
  );
  return rows?.map((r) => ({ day: r.day, value_idr: Number(r.value_idr) })) ?? null;
}

export async function readAccountDays(appId: string): Promise<{ day: string; balance: number }[] | null> {
  "use cache: remote";
  sheetsCacheEntry();
  cacheTag(HISTORY_TAG);
  const rows = await readPaged("account", async (skip, take) =>
    plainRows<{ day: string; balance: number }>(
      "account_day",
      await prisma().account_day.findMany({ where: { account_app_id: appId }, select: { day: true, balance: true }, orderBy: { day: "asc" }, skip, take }),
    ),
  );
  return rows?.map((r) => ({ day: r.day, balance: Number(r.balance) })) ?? null;
}
