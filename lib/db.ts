import "server-only";
import { GSheetDB, type Model, type ModelOptions, type Schema } from "@mnugrohoe/gsheet-orm";
import { serverEnv } from "./env";
import { newAppId } from "./id";

// Google Sheets access through gsheet-orm (docs/03-ARCHITECTURE.md section 6).
// Every model uses the Prime defaults: the id lives in `app_id` (UUID v7, Q70),
// hand-typed rows get one when read (id healing), every write sets `updated_at`,
// and only the changed cells are written, so formula columns are never touched.
// Formula and helper columns are declared `computed: true` in each model.

let instance: GSheetDB | undefined;

/** The shared client. Created on first use, so a build without Sheets env still works. */
function db(): GSheetDB {
  if (!instance) {
    const env = serverEnv("sheets");
    instance = new GSheetDB({
      spreadsheetId: env.SHEET_ID,
      credentials: { clientEmail: env.GOOGLE_SERVICE_ACCOUNT_EMAIL, privateKey: env.GOOGLE_PRIVATE_KEY },
    });
  }
  return instance;
}

const modelDefaults: ModelOptions = {
  idColumn: "app_id",
  healIds: true,
  generateId: newAppId,
  // The spreadsheet structure is set up by hand (docs/09-SETUP.md): the app never
  // creates tabs or adds columns, it fails with a SCHEMA error instead.
  source: "table",
  create: false,
  migrate: false,
  // Short read cache (Q P5 c). Writes always read fresh and clear it.
  cache: { ttlMs: 5_000 },
};

/** `updated_at`, set on create and on every update. Added to every model. */
const updatedAt = { type: "date", auto: "update" } as const;

export type PrimeSchema<S extends Schema> = S & { updated_at: typeof updatedAt };

/**
 * Defines a Sheets model with the Prime defaults. Returns a getter so the model is
 * built on first use, not when the module is imported.
 *
 *   export const transactionModel = defineModel("transaction", { ... });
 *   const rows = await transactionModel().findMany();
 */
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
