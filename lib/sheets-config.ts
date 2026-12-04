import "server-only";
import { readAppSettings, type SheetShard, type SheetsSetting } from "./app-settings";

// Which spreadsheets the app uses, set by the Admin in Settings and stored in Supabase (`sheets`).
// Read at most every 30 seconds per server instance; saving in Settings clears the copy at once.

const TTL_MS = 30_000;
let cached: { value: SheetsSetting; at: number } | undefined;

export class SheetsNotConfiguredError extends Error {
  constructor() {
    super("No spreadsheet is set. An Admin sets them in Settings, Spreadsheets.");
    this.name = "SheetsNotConfiguredError";
  }
}

export async function getSheetsSetting(): Promise<SheetsSetting> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;
  const { sheets } = await readAppSettings(["sheets"]);
  cached = { value: sheets, at: Date.now() };
  return sheets;
}

export function clearSheetsSettingCache(): void {
  cached = undefined;
}

/** Spreadsheet id from a pasted link (`.../spreadsheets/d/<id>/edit`) or the id itself. */
export function spreadsheetIdFrom(input: string): string {
  const value = input.trim();
  return value.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/)?.[1] ?? value;
}

/** Spreadsheet for the tabs that are not split by year: the main one, else the open-ended year spreadsheet. */
export function defaultSpreadsheetId(setting: SheetsSetting): string | undefined {
  const { spreadsheetId, shards } = setting;
  return spreadsheetId ?? (shards.find((s) => s.years[1] === null) ?? shards.at(-1))?.spreadsheetId;
}

export type SheetsProblem =
  | { kind: "EMPTY" }
  | { kind: "YEARS_REVERSED"; index: number }
  | { kind: "YEARS_OVERLAP"; index: number; other: number }
  | { kind: "OPEN_NOT_LAST"; index: number }
  | { kind: "DUPLICATE_ID"; index: number; other: number };

/** Problems with a sheets setting, empty when it can be saved. Pure, so it can be shown per row. */
export function sheetsProblems(setting: SheetsSetting): SheetsProblem[] {
  const { spreadsheetId, shards } = setting;
  if (!spreadsheetId && shards.length === 0) return [{ kind: "EMPTY" }];
  const problems: SheetsProblem[] = [];
  const end = (s: SheetShard) => s.years[1] ?? Number.POSITIVE_INFINITY;
  shards.forEach((shard, index) => {
    if (end(shard) < shard.years[0]) problems.push({ kind: "YEARS_REVERSED", index });
    if (shard.years[1] === null && shards.some((s) => s.years[0] > shard.years[0]))
      problems.push({ kind: "OPEN_NOT_LAST", index });
    for (let other = 0; other < index; other++) {
      const o = shards[other];
      if (shard.years[0] <= end(o) && o.years[0] <= end(shard))
        problems.push({ kind: "YEARS_OVERLAP", index, other });
      if (o.spreadsheetId === shard.spreadsheetId) problems.push({ kind: "DUPLICATE_ID", index, other });
    }
  });
  return problems;
}
