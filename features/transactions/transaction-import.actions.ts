"use server";

import { createHash } from "node:crypto";
import { after } from "next/server";
import { readAppSettings, writeAppSettings } from "@/lib/app-settings";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { calendarDate } from "@/lib/dates";
import { newAppId } from "@/lib/id";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { sheetsChanged } from "@/lib/sheets-cache";
import { historyChanged, listAccounts } from "@/features/accounts";
import { requireSession, type CurrentUser } from "@/features/auth";
import { listCategories } from "@/features/categories";
import { findUserSettings } from "@/features/users";
import { pushInstant } from "./instant-push";
import { transactionModel } from "./transaction.model";
import { toSheetWrites } from "./transaction.sheet";
import type { TransactionRead } from "./transaction.rules";
import {
  checkImportRows,
  importRange,
  importWrites,
  IMPORT_MAX_BYTES,
  looksLikeXlsx,
  markDuplicates,
  zipUnpackedSize,
  type ImportRow,
} from "./transaction-import.rules";
import { ImportFileError, readImportFile } from "./transaction-import.xlsx";

// Import from the xlsx template (owner, 2026-12-07). Two steps, the same file both times:
// previewImport checks it and returns every row with its problems and its SHA-256; commitImport takes
// the file again with that hash, refuses it when the bytes differ from what was previewed or when a
// file with that hash was imported before, checks every row again and writes them in one call.
// Any member may import, as any member may add transactions (10: 3.2 #12).

/** An xlsx unpacks to more than its size; past this it is not a template filled by hand. */
const MAX_UNPACKED = 20_000_000;

export type ImportRefusal =
  | "missing"
  | "tooLarge"
  | "notXlsx"
  | "unreadable"
  | "tooMany"
  | "empty"
  | "hash"
  | "imported"
  | "problems"
  | "nothing";

const refuse = (reason: ImportRefusal) => fail("VALIDATION", `Import refused: ${reason}`, { reason });

export interface ImportPreview {
  sha256: string;
  rows: ImportRow[];
  /** When this exact file was imported before. */
  importedAt: string | null;
}

async function readUpload(formData: FormData): Promise<{ bytes: Uint8Array; sha256: string } | ActionResult<never>> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return refuse("missing");
  if (file.size > IMPORT_MAX_BYTES) return refuse("tooLarge");
  if (!/\.xlsx$/i.test(file.name)) return refuse("notXlsx");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLikeXlsx(bytes)) return refuse("notXlsx");
  const unpacked = zipUnpackedSize(bytes);
  if (unpacked === null || unpacked > MAX_UNPACKED) return refuse("unreadable");
  return { bytes, sha256: createHash("sha256").update(bytes).digest("hex") };
}

/** The file's rows, checked against the accounts and categories and the rows already saved. */
async function checkFile(user: CurrentUser, bytes: Uint8Array): Promise<{ rows: ImportRow[] } | ActionResult<never>> {
  let raw;
  try {
    raw = await readImportFile(bytes);
  } catch (error) {
    if (error instanceof ImportFileError) return refuse(error.reason);
    throw error;
  }
  if (raw.length === 0) return refuse("empty");
  const [accounts, categories, settings, messages] = await Promise.all([
    listAccounts(),
    listCategories(),
    findUserSettings(user.id),
    messagesFor(user.locale),
  ]);
  const checked = checkImportRows(raw, {
    accounts,
    categories,
    personLabels: messages.people,
    format: settings?.numberFormat ?? "id",
  });
  const range = importRange(checked);
  let saved: TransactionRead[] = [];
  if (range) {
    const model = await transactionModel();
    const lt = calendarDate(range.to.getUTCFullYear(), range.to.getUTCMonth() + 1, range.to.getUTCDate() + 1);
    saved = (await model.findMany({ where: { date: { gte: range.from, lt } } })) as TransactionRead[];
  }
  const typeOf = new Map(categories.map((c) => [c.appId, c.type]));
  return { rows: markDuplicates(checked, saved, (id) => typeOf.get(id)) };
}

async function importLog() {
  return (await readAppSettings(["transaction_imports"])).transaction_imports;
}

export async function previewImport(formData: FormData): Promise<ActionResult<ImportPreview>> {
  const user = await requireSession();
  const upload = await readUpload(formData);
  if ("ok" in upload) return upload;
  try {
    const checked = await checkFile(user, upload.bytes);
    if ("ok" in checked) return checked;
    const before = (await importLog()).find((entry) => entry.sha256 === upload.sha256);
    return ok({ sha256: upload.sha256, rows: checked.rows, importedAt: before?.at ?? null });
  } catch (error) {
    return storageFailed("transactions.importPreview", error);
  }
}

/** `formData`: `file`, `sha256` (from the preview), `withDuplicates` ("1" to import rows marked as duplicates too). */
export async function commitImport(formData: FormData): Promise<ActionResult<{ appIds: string[]; rows: number }>> {
  const user = await requireSession();
  const upload = await readUpload(formData);
  if ("ok" in upload) return upload;
  if (formData.get("sha256") !== upload.sha256) return refuse("hash");
  try {
    const log = await importLog();
    if (log.some((entry) => entry.sha256 === upload.sha256)) return refuse("imported");
    const checked = await checkFile(user, upload.bytes);
    if ("ok" in checked) return checked;
    if (checked.rows.some((row) => row.problems.length > 0)) return refuse("problems");

    const categories = await listCategories();
    const transferCategory = (name: string, type: string) =>
      categories.find((c) => c.name === name && c.active)?.appId ?? categories.find((c) => c.type === type && c.active)?.appId;
    const out = transferCategory("Transfer Out", "TRANSFER_OUT");
    const into = transferCategory("Transfer In", "TRANSFER_IN");
    if (checked.rows.some((row) => row.kind === "transfer") && (!out || !into)) return refuse("problems");

    const withDuplicates = formData.get("withDuplicates") === "1";
    const writes = importWrites(checked.rows, { out: out ?? "", in: into ?? "" }, newAppId, withDuplicates);
    if (writes.length === 0) return refuse("nothing");
    const rows = checked.rows.filter((row) => !row.duplicate || withDuplicates).length;

    const model = await transactionModel();
    const created = await model.createMany(await toSheetWrites(writes));
    sheetsChanged();
    historyChanged();
    try {
      after(() => pushInstant(user.id));
    } catch {
      // outside a request there is no one to tell
    }
    // the rows are saved; a failed log write only means the same file is not refused next time
    try {
      const entry = { sha256: upload.sha256, at: new Date().toISOString(), by: user.name, rows };
      await writeAppSettings({ transaction_imports: [entry, ...log].slice(0, 200) }, user.id);
    } catch (error) {
      console.error(`[import] log not saved: ${error instanceof Error ? error.message : String(error)}`);
    }
    return ok({ appIds: created.map((row) => row.id), rows });
  } catch (error) {
    return storageFailed("transactions.importCommit", error);
  }
}
