import "server-only";
import { cache } from "react";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { importantDateModel } from "./important-date.model";
import type { DateKind, Repeat } from "./important-date.rules";

export interface ImportantDate {
  appId: string;
  title: string;
  kind: DateKind;
  date: Date;
  repeat: Repeat;
  everyYears: number;
  remindSchedule: string;
  userIds: string[];
  notes: string;
  active: boolean;
}

// an arrow: the cached function below is only defined once the module has run
export const listImportantDates = cache(() => readDates());

async function readDates(): Promise<ImportantDate[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("importantDates.list", async () => {
    const rows = await (await importantDateModel()).findMany({ orderBy: { field: "date", dir: "asc" } });
    return rows.map((row) => ({
      appId: row.id,
      title: row.title,
      kind: row.kind,
      date: row.date,
      repeat: row.repeat,
      everyYears: row.repeat_every_years ?? 1,
      remindSchedule: row.remind_schedule ?? "",
      userIds: (row.user_ids ?? "").split(",").map((id) => id.trim()).filter(Boolean),
      notes: row.notes ?? "",
      active: row.active,
    }));
  });
}
