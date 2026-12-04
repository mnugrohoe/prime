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
import { newAppId } from "./id";

// Only changed cells are written, so formula columns (declared `computed: true`) are never
// overwritten; hand-typed rows get an `app_id` when read (Q70).

let instance: GSheetDB | undefined;

/** The shared client. Created on first use, so a build without Sheets env still works. */
function db(): GSheetDB {
  if (!instance) {
    const env = serverEnv("sheets");
    const shards = env.GSHEET_SPREADSHEET_SHARDS;
    instance = new GSheetDB({
      // Models that are not split by year live in SHEET_ID, else in the open-ended (current) shard.
      spreadsheetId:
        env.SHEET_ID ??
        (shards?.find((shard) => shard.years[1] === null) ?? shards?.at(-1))?.spreadsheetId,
      shards,
      credentials: { clientEmail: env.GOOGLE_SERVICE_ACCOUNT_EMAIL, privateKey: env.GOOGLE_PRIVATE_KEY },
    });
  }
  return instance;
}

const modelDefaults: ModelOptions = {
  idColumn: "app_id",
  healIds: true,
  generateId: newAppId,
  // Tabs and columns are set up by hand (docs/09-SETUP.md); a mismatch is a SCHEMA error.
  source: "table",
  create: false,
  migrate: false,
  // Short read cache (Q P5 c). Writes always read fresh and clear it.
  cache: { ttlMs: 5_000 },
};

/** `updated_at`, set on create and on every update. Added to every model. */
const updatedAt = { type: "date", auto: "update" } as const;

export type PrimeSchema<S extends Schema> = S & { updated_at: typeof updatedAt };

/** Returns a getter, so the model (and the Sheets client) is built on first use, not on import. */
export function defineModel<const S extends Schema>(
  name: string,
  schema: S,
  options: ModelOptions = {},
): () => Model<PrimeSchema<S>> {
  let model: Model<PrimeSchema<S>> | undefined;
  return () =>
    (model ??= db().model(name, { ...schema, updated_at: updatedAt } as PrimeSchema<S>, {
      ...modelDefaults,
      ...options,
    }));
}

/**
 * A model split by year over GSHEET_SPREADSHEET_SHARDS, routed by the date field `partitionBy`.
 * Same methods as `defineModel`, plus `findPage` and `findLatest`.
 */
export function defineShardedModel<const S extends Schema>(
  name: string,
  schema: S,
  partitionBy: keyof S & string,
  options: Omit<PartitionedModelOptions, "partitionBy"> = {},
): () => ShardedModel<PrimeSchema<S>> {
  let model: ShardedModel<PrimeSchema<S>> | undefined;
  return () =>
    (model ??= db().model(name, { ...schema, updated_at: updatedAt } as PrimeSchema<S>, {
      ...modelDefaults,
      ...options,
      partitionBy,
    }));
}
