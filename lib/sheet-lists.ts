import "server-only";
import { currentSheetsClient } from "@/lib/db";
import { newAppId } from "@/lib/id";
import { defaultSpreadsheetId, getSheetsSetting } from "@/lib/sheets-config";
import { copyLists, type ListCopyResult, type ListModel } from "./sheet-lists.rules";

// Q101 follow-up (owner, 2026-12-06: "sync or copy 2026 cat & list ... latter list using last spreadsheet").
// The lists live in the main spreadsheet. An older year spreadsheet (2025) holds only its transactions, so
// its dropdowns and the formulas that look up ids by name (lib/sheet-formulas.ts) need the lists too.
// Each older spreadsheet gets a copy of the columns those read, under the same Table names. The main
// spreadsheet is the source: the copy is replaced whenever it differs, so an edit made there is lost.
// Runs after a list is saved in the app (`listsChanged`), in the midnight job, and in the sheet scripts.

export type { ListCopyResult } from "./sheet-lists.rules";

const options = { idColumn: "app_id", idPosition: "last", source: "table", healIds: false, generateId: newAppId } as const;

/** Copies the lists of the main spreadsheet into every other spreadsheet of Settings → Spreadsheets. */
export async function copyListsToYearFiles(): Promise<ListCopyResult> {
  const setting = await getSheetsSetting();
  const main = defaultSpreadsheetId(setting);
  const spreadsheets = [...new Set(setting.shards.map((s) => s.spreadsheetId))].filter((id) => id && id !== main);
  if (!main || !spreadsheets.length) return { spreadsheets, copied: [], unchanged: 0, failed: [] };
  const client = await currentSheetsClient();
  return copyLists(
    (table, schema, spreadsheetId, write) =>
      client.model(table, schema, { ...options, spreadsheetId, create: write, migrate: write }) as unknown as ListModel,
    main,
    spreadsheets,
  );
}
