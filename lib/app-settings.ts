import "server-only";
import { z } from "zod";
import { prisma } from "./prisma";
import { dbRow } from "./prisma-rows";

// Admin settings that are not secret, one row per key in Supabase `app_settings` (Q52).
// Each key has a schema here, so a value is checked on the way in and on the way out.
// Secrets (Gmail App Password, service account key, API keys) stay in environment variables.

/** A Google spreadsheet id: the part between /d/ and the next / in its link. */
export const spreadsheetIdSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{20,100}$/);

/** One year spreadsheet: the whole years it holds, `[2026, null]` = 2026 onwards. */
export const sheetShardSchema = z.object({
  spreadsheetId: spreadsheetIdSchema,
  years: z.tuple([z.number().int().min(2000).max(2100), z.number().int().min(2000).max(2100).nullable()]),
  label: z.string().trim().min(1).max(40).optional(),
});

export type SheetShard = z.infer<typeof sheetShardSchema>;

/** Where the data lives: one spreadsheet, year spreadsheets, or both (Q89). */
export const sheetsSettingSchema = z.object({
  spreadsheetId: spreadsheetIdSchema.nullable(),
  shards: z.array(sheetShardSchema).max(30),
});

export type SheetsSetting = z.infer<typeof sheetsSettingSchema>;

const schemas = {
  sheets: sheetsSettingSchema,
  email_enabled: z.boolean(),
  email_sender_address: z.email().nullable(),
  email_sender_name: z.string().trim().min(1).max(60),
  /** Files imported on Transactions (owner, 2026-12-07): the same file is never imported twice. Newest first. */
  transaction_imports: z
    .array(
      z.object({
        sha256: z.string().regex(/^[0-9a-f]{64}$/),
        at: z.iso.datetime(),
        by: z.string(),
        rows: z.number().int().nonnegative(),
      }),
    )
    .max(200)
    .default([]),
  /**
   * Words the entries tie to a category, worked out by the midnight job (owner 2026-12-09,
   * features/categories/category.learn.ts); the entry form suggests from them after the keywords.
   */
  category_learned: z.object({
    at: z.iso.datetime(),
    rows: z.number().int().nonnegative(),
    words: z.record(z.string(), z.object({ category: z.string(), count: z.number().int().positive() })),
  }),
};

export type AppSettingKey = keyof typeof schemas;
export type AppSettingValue<K extends AppSettingKey> = z.infer<(typeof schemas)[K]>;

/** The stored values of the given keys. A missing or malformed value throws, naming the key only. */
export async function readAppSettings<const K extends AppSettingKey>(
  keys: readonly K[],
): Promise<{ [P in K]: AppSettingValue<P> }> {
  const data = await prisma().app_settings.findMany({ where: { key: { in: [...keys] } }, select: { key: true, value: true } });
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const row = data?.find((r) => r.key === key);
    const parsed = schemas[key].safeParse(row?.value);
    if (!parsed.success) throw new Error(`app setting "${key}" is missing or invalid`);
    out[key] = parsed.data;
  }
  return out as { [P in K]: AppSettingValue<P> };
}

/** Saves several keys at once, stamped with the Admin who saved them (null: a job). Values are checked first. */
export async function writeAppSettings(
  values: { [K in AppSettingKey]?: AppSettingValue<K> },
  updatedBy: string | null,
): Promise<void> {
  const now = new Date().toISOString();
  const rows = Object.entries(values).map(([key, value]) => ({
    key,
    value: schemas[key as AppSettingKey].parse(value),
    updated_at: now,
    updated_by: updatedBy,
  }));
  await prisma().$transaction(
    rows.map((row) =>
      prisma().app_settings.upsert({
        where: { key: row.key },
        create: dbRow("app_settings", row) as never,
        update: dbRow("app_settings", row) as never,
      }),
    ),
  );
}
