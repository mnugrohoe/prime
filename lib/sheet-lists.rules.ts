import type { Schema } from "@mnugrohoe/gsheet-orm";

// The copy of the lists into older year spreadsheets (lib/sheet-lists.ts, Q101 follow-up). Pure: the models
// are passed in, so the tests run on memory.

/** The columns the formulas and dropdowns of a year spreadsheet read, per list (lib/sheet-formulas.ts). */
export const listColumns = {
  category: { name: { type: "string" }, type: { type: "string" } },
  account: { name: { type: "string" }, curr: { type: "string" } },
  analytics_account: { name: { type: "string" } },
  recurring: { name: { type: "string" } },
  debt: { name: { type: "string" } },
  exchange_rate: { code: { type: "string" }, rate: { type: "number" } },
} as const satisfies Record<string, Schema>;

export type ListRow = Record<string, unknown> & { id?: unknown };

/** What the copy needs of a model. `write` models may create their Table and columns. */
export interface ListModel {
  findMany(): Promise<ListRow[]>;
  delete(where: Record<string, never>): Promise<number>;
  importMany(rows: ListRow[]): Promise<unknown>;
}
export type ListModelFor = (table: string, schema: Schema, spreadsheetId: string, write: boolean) => ListModel;

export interface ListCopyResult {
  /** The older spreadsheets that get the copies. */
  spreadsheets: string[];
  copied: { spreadsheetId: string; table: string; rows: number }[];
  unchanged: number;
  failed: { spreadsheetId: string; table: string; reason: string }[];
}

const reason = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));

/** Rows as plain values sorted by id, to compare a copy with its source. */
export function fingerprint(rows: ListRow[], keys: string[]): string {
  return JSON.stringify(
    rows
      .filter((row) => row.id)
      .map((row) => [String(row.id), ...keys.map((k) => row[k] ?? null)])
      .sort((a, b) => a[0]!.toString().localeCompare(b[0]!.toString())),
  );
}

/**
 * Copies every list of `main` into each of `spreadsheets`. A copy that already matches is left alone, so a
 * run without changes only reads; one that differs is emptied and filled again with the same ids.
 * One failing list or spreadsheet never stops the others.
 */
export async function copyLists(modelFor: ListModelFor, main: string, spreadsheets: string[]): Promise<ListCopyResult> {
  const result: ListCopyResult = { spreadsheets, copied: [], unchanged: 0, failed: [] };
  for (const [table, schema] of Object.entries(listColumns)) {
    const keys = Object.keys(schema);
    let rows: ListRow[];
    try {
      rows = (await modelFor(table, schema, main, false).findMany()).filter((row) => row.id);
    } catch (error) {
      for (const id of spreadsheets) result.failed.push({ spreadsheetId: id, table, reason: reason(error) });
      continue;
    }
    const source = fingerprint(rows, keys);
    const plain = rows.map((row) => Object.fromEntries([["id", row.id], ...keys.map((k) => [k, row[k] ?? null])]));
    for (const id of spreadsheets) {
      try {
        const copy = modelFor(table, schema, id, true);
        const have = await copy.findMany();
        if (fingerprint(have, keys) === source) {
          result.unchanged++;
          continue;
        }
        // an empty source next to a filled copy is far more likely a wrong main spreadsheet than a
        // household that deleted every category: keep the copy and say so
        if (!plain.length && have.some((row) => row.id)) {
          result.failed.push({ spreadsheetId: id, table, reason: "The list is empty in the main spreadsheet; the copy was kept" });
          continue;
        }
        if (have.length) await copy.delete({});
        if (plain.length) await copy.importMany(plain);
        result.copied.push({ spreadsheetId: id, table, rows: plain.length });
      } catch (error) {
        result.failed.push({ spreadsheetId: id, table, reason: reason(error) });
      }
    }
  }
  return result;
}
