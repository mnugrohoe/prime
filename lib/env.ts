import "server-only";
import { z } from "zod";

// Server environment, read and checked per group the first time a group is
// used, so a page that never touches email does not need the Gmail password.
// Names follow docs/09-SETUP.md section 6. Secrets never use NEXT_PUBLIC_.

/** One spreadsheet of GSHEET_SPREADSHEET_SHARDS: the whole years it holds, `[2026, null]` = 2026 onwards. */
const sheetShard = z.object({
  spreadsheetId: z.string().min(1),
  years: z.tuple([z.number().int(), z.number().int().nullable()]),
  label: z.string().min(1).optional(),
});

const groups = {
  auth: z.object({
    AUTH_SECRET: z.string().min(32),
  }),
  supabase: z.object({
    SUPABASE_URL: z.url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  }),
  sheets: z.object({
    // One spreadsheet, or several split by year (GSHEET_SPREADSHEET_SHARDS), or both.
    SHEET_ID: z.string().min(1).optional(),
    GSHEET_SPREADSHEET_SHARDS: z
      .string()
      .optional()
      .transform((value, ctx) => {
        if (!value) return undefined;
        try {
          return JSON.parse(value) as unknown;
        } catch {
          ctx.addIssue({ code: "custom", message: "not JSON" });
          return z.NEVER;
        }
      })
      .pipe(z.array(sheetShard).min(1).optional()),
    GOOGLE_SERVICE_ACCOUNT_EMAIL: z.email(),
    // Vercel and .env files often store the key with literal "\n".
    GOOGLE_PRIVATE_KEY: z
      .string()
      .min(1)
      .transform((key) => key.replace(/\\n/g, "\n")),
  }).refine((env) => env.SHEET_ID || env.GSHEET_SPREADSHEET_SHARDS, {
    message: "set SHEET_ID or GSHEET_SPREADSHEET_SHARDS",
    path: ["SHEET_ID or GSHEET_SPREADSHEET_SHARDS"],
  }),
  email: z.object({
    GMAIL_APP_PASSWORD: z.string().min(1),
  }),
  push: z.object({
    VAPID_PUBLIC_KEY: z.string().min(1),
    VAPID_PRIVATE_KEY: z.string().min(1),
  }),
  cron: z.object({
    CRON_SECRET: z.string().min(16),
  }),
};

export type EnvGroup = keyof typeof groups;
export type Env<G extends EnvGroup> = z.infer<(typeof groups)[G]>;

const cache = new Map<EnvGroup, unknown>();

/** Checked values of one group. Throws with the variable names only, never their values. */
export function serverEnv<G extends EnvGroup>(group: G): Env<G> {
  const hit = cache.get(group);
  if (hit) return hit as Env<G>;

  const result = groups[group].safeParse(process.env);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(
      `Missing or invalid environment variables (${group}): ${[...new Set(names)].join(", ")}`,
    );
  }
  cache.set(group, result.data);
  return result.data as Env<G>;
}
