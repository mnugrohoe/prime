import "server-only";
import {
  GSheetDB,
  type Model,
  type ModelOptions,
  type PartitionedModelOptions,
  type Schema,
  type ShardedModel,
} from "@mnugrohoe/gsheet-orm";
import { serverEnv } from "./env";
import { nameLinks } from "./sheet-formulas";
import { newAppId } from "./id";
import { defaultSpreadsheetId, getSheetsSetting, SheetsNotConfiguredError } from "./sheets-config";
import type { SheetsSetting } from "./app-settings";
import { dataMaster, queueSheetWrites, SupabaseModel, type ShardedStoreModel, type StoreModel } from "./data-store";
import { dataTable } from "./data-store.rules";
import { supabase } from "./supabase";
import { onSheetsRequest } from "./sheets-usage";

// The models. Supabase first (owner, 2026-12-06): once the first import has run, a model reads and writes
// its `data_<tab>` table (lib/data-store.ts) and the spreadsheets follow (lib/sheet-sync.ts); before
// that, and for the sync itself, it is a gsheet-orm model on the spreadsheet.
// On the spreadsheet only changed cells are written, so formula columns are never overwritten, and
// hand-typed rows get an `app_id` when read (Q70).
// The spreadsheets come from Settings (Supabase `sheets`); the service account from the environment.

let current: { key: string; db: GSheetDB } | undefined;

/** A Sheets client for one sheets setting, sharing the service account. Also used to test access. */
export function sheetsClient(setting: SheetsSetting): GSheetDB {
  const env = serverEnv("sheets");
  return new GSheetDB({
    spreadsheetId: defaultSpreadsheetId(setting),
    shards: setting.shards.length > 0 ? setting.shards : undefined,
    credentials: { clientEmail: env.GOOGLE_SERVICE_ACCOUNT_EMAIL, privateKey: env.GOOGLE_PRIVATE_KEY },
    // a stuck Google request fails the save instead of spinning until the function limit (docs/17-PERFORMANCE.md #3)
    timeoutMs: 25_000,
    // counts the read budget and logs a 429 (lib/sheets-usage.ts, R1.10)
    onRequest: onSheetsRequest,
    // the layout (tabs and Tables) is read before every Table read: reused for 10 s, forgotten after any
    // write of ours. The sync reads every tab one after the other, and spent half its quota on it (R1.10)
    metaTtlMs: 10_000,
  });
}

/** The shared client, rebuilt when the Admin changes the spreadsheets. */
async function db(): Promise<GSheetDB> {
  const setting = await getSheetsSetting();
  if (!setting.spreadsheetId && setting.shards.length === 0) throw new SheetsNotConfiguredError();
  const key = JSON.stringify(setting);
  if (current?.key !== key) current = { key, db: sheetsClient(setting) };
  return current.db;
}

/** The shared client, for jobs that walk every model of the registry (the nightly mirror). */
export function currentSheetsClient(): Promise<GSheetDB> {
  return db();
}

const modelDefaults: ModelOptions = {
  idColumn: "app_id",
  healIds: true,
  generateId: newAppId,
  // Tabs and columns are set up by hand (docs/09-SETUP.md); a mismatch is a SCHEMA error.
  source: "table",
  create: false,
  migrate: false,
  // The columns people read come first; the id goes last (owner, 2026-12-06). `pnpm sheets:setup` arranges them.
  idPosition: "last",
  // Short read cache (Q P5 c). Writes always read fresh and clear it.
  cache: { ttlMs: 5_000 },
};

/**
 * How many rows of a Table hold `value` in `column`, for Tables the app has no model for yet (recurring
 * and budget until R2 and R4 point at categories). Reads only that column; never heals ids or writes.
 * A spreadsheet without the Table counts as none. Not registered: the sheet scripts never see it.
 */
export async function countLinks(table: string, column: string, value: string): Promise<number> {
  if ((await dataMaster()) === "supabase") {
    const { count, error } = await supabase().from(dataTable(table)).select("app_id", { count: "exact", head: true }).eq(column, value);
    if (error) throw new Error(error.message);
    return count ?? 0;
  }
  const client = await db();
  try {
    const model = client.model(table, { [column]: { type: "string" } }, { ...modelDefaults, healIds: false, cache: undefined });
    return await model.count({ [column]: value });
  } catch (error) {
    // the Table is missing (code SCHEMA): nothing links to the value there
    if (isSchemaError(error)) return 0;
    throw error;
  }
}

const isSchemaError = (error: unknown) => (error as { code?: string } | null)?.code === "SCHEMA";

/**
 * After a category, account or other named row is renamed: writes the new name into every column that
 * holds the old one (`nameLinks`), so the id formulas keep finding it. A Table that does not exist is skipped.
 */
export async function renameLinked(table: string, from: string, to: string): Promise<void> {
  if (from === to) return;
  if ((await dataMaster()) === "supabase") return renameInSupabase(table, from, to);
  await renameInSheets(await db(), table, from, to);
}

/**
 * The rename in Supabase: every column that holds the old name gets the new one. Ids do not change, so
 * the rows keep `updated_at`; `sheet_hash` is cleared, so the sync compares them with the spreadsheet by
 * value. The spreadsheets get the same rename in one write per Table (`renameInSheets`, queued).
 */
async function renameInSupabase(table: string, from: string, to: string): Promise<void> {
  const done: { table: string; column: string }[] = [];
  const rewrite = async (link: { table: string; column: string }, a: string, b: string) => {
    const { error } = await supabase().from(dataTable(link.table)).update({ [link.column]: b, sheet_hash: null }).eq(link.column, a);
    if (error) throw new Error(error.message);
  };
  try {
    for (const link of nameLinks[table] ?? []) {
      await rewrite(link, from, to);
      done.push(link);
    }
  } catch (error) {
    for (const link of done.reverse()) await rewrite(link, to, from).catch(() => undefined);
    throw error;
  }
  await queueSheetWrites([{ tab: table, op: "rename", payload: { from, to } }]);
}

/** The rename in the spreadsheets: every column that holds the old name, one read and write per Table. */
export async function renameInSheets(client: GSheetDB, table: string, from: string, to: string): Promise<void> {
  if (from === to) return;
  const options = { ...modelDefaults, healIds: false, cache: undefined };
  const rewrite = async (link: { table: string; column: string }, a: string, b: string) => {
    const column = { [link.column]: { type: "string" } } as const;
    try {
      const model =
        link.table === "transaction"
          ? client.model(link.table, { date: { type: "date" }, ...column }, { ...options, partitionBy: "date" })
          : client.model(link.table, column, options);
      await model.update({ [link.column]: a }, { [link.column]: b });
    } catch (error) {
      if (!isSchemaError(error)) throw error;
    }
  };
  const done: { table: string; column: string }[] = [];
  try {
    for (const link of nameLinks[table] ?? []) {
      await rewrite(link, from, to);
      done.push(link);
    }
  } catch (error) {
    // half a rename leaves rows pointing at a name that is gone: put the finished ones back
    for (const link of done.reverse()) await rewrite(link, to, from).catch(() => undefined);
    throw error;
  }
}

/**
 * Renames a key row and every row that holds its name. When the cascade fails the row gets its old name
 * back, so names and ids keep matching; the error is rethrown for the action's STORAGE result.
 */
export async function renameKeyRow(table: string, from: string, to: string, revert: () => Promise<unknown>): Promise<void> {
  try {
    await renameLinked(table, from, to);
  } catch (error) {
    await revert().catch(() => undefined);
    throw error;
  }
}

/** Names by `app_id` of a Table the app has no model for yet (recurring, debt). Empty when it is missing. */
export async function namesById(table: string): Promise<Map<string, string>> {
  if ((await dataMaster()) === "supabase") {
    const { data, error } = await supabase().from(dataTable(table)).select("app_id, name");
    if (error) throw new Error(error.message);
    return new Map((data as { app_id: string; name: string | null }[]).map((r) => [r.app_id, r.name ?? ""]));
  }
  const client = await db();
  try {
    const model = client.model(table, { name: { type: "string" } }, { ...modelDefaults, healIds: false });
    return new Map((await model.findMany()).map((row) => [row.id, row.name ?? ""]));
  } catch (error) {
    if (isSchemaError(error)) return new Map();
    throw error;
  }
}

/** `updated_at`, set on create and on every update. Added to every model. */
const updatedAt = { type: "date", auto: "update" } as const;

export type PrimeSchema<S extends Schema> = S & { updated_at: typeof updatedAt };

/**
 * Every model the app defines, with what it needs to be rebuilt against any spreadsheet: the sheet
 * scripts (F15, `pnpm sheets:check` and `pnpm sheets:setup`) read it. Filled as model files load.
 */
export interface ModelSpec {
  name: string;
  schema: Schema;
  options: ModelOptions;
  /** The date field a year-split model is routed by. */
  partitionBy?: string;
}
export const modelRegistry: ModelSpec[] = [];

/** One model of the registry on the given client; `write` lets it create Tables and add columns. */
export function buildFromSpec(client: GSheetDB, spec: ModelSpec, write: boolean): Model | ShardedModel {
  const options = { ...modelDefaults, ...spec.options, create: write, migrate: write };
  return spec.partitionBy
    ? client.model(spec.name, spec.schema, { ...options, partitionBy: spec.partitionBy })
    : client.model(spec.name, spec.schema, options);
}

/** Builds a model once per Sheets client, so a changed setting gets fresh models. */
function memo<M>(build: (client: GSheetDB) => M): () => Promise<M> {
  let built: { client: GSheetDB; model: M } | undefined;
  return async () => {
    const client = await db();
    if (built?.client !== client) built = { client, model: build(client) };
    return built.model;
  };
}

/** Returns an async getter: the model is built on first use, not on import. */
export function defineModel<const S extends Schema>(
  name: string,
  schema: S,
  options: ModelOptions = {},
): () => Promise<StoreModel<PrimeSchema<S>>> {
  const full = { ...schema, updated_at: updatedAt } as PrimeSchema<S>;
  modelRegistry.push({ name, schema: full, options });
  const onSheets = memo((client) => client.model(name, full, { ...modelDefaults, ...options }));
  const onSupabase = new SupabaseModel(name, full);
  return async () => ((await dataMaster()) === "supabase" ? onSupabase : onSheets());
}

/**
 * A model split by year over the year spreadsheets in Settings, routed by the date field `partitionBy`.
 * Same methods as `defineModel`, plus `findPage` and `findLatest`.
 */
export function defineShardedModel<const S extends Schema>(
  name: string,
  schema: S,
  partitionBy: keyof S & string,
  options: Omit<PartitionedModelOptions, "partitionBy"> = {},
): () => Promise<ShardedStoreModel<PrimeSchema<S>>> {
  const full = { ...schema, updated_at: updatedAt } as PrimeSchema<S>;
  modelRegistry.push({ name, schema: full, options, partitionBy });
  const onSheets = memo((client) => client.model(name, full, { ...modelDefaults, ...options, partitionBy }));
  const onSupabase = new SupabaseModel(name, full, partitionBy);
  return async () => ((await dataMaster()) === "supabase" ? onSupabase : onSheets());
}
