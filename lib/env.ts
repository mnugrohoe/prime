import "server-only";
import { z } from "zod";

// Server environment, read and checked per group the first time a group is
// used, so a page that never touches email does not need the Gmail password.
// Names follow docs/09-SETUP.md section 6. Secrets never use NEXT_PUBLIC_.

const groups = {
  auth: z.object({
    AUTH_SECRET: z.string().min(32),
  }),
  // Prisma's runtime connection (lib/prisma.ts): on Vercel DATABASE_URL, the transaction pooler (port 6543);
  // on a computer the migrations' SUPABASE_DB_URL (session pooler) does when DATABASE_URL is not set.
  database: z
    .object({ DATABASE_URL: z.string().min(1).optional(), SUPABASE_DB_URL: z.string().min(1).optional() })
    .refine((env) => env.DATABASE_URL ?? env.SUPABASE_DB_URL, { path: ["DATABASE_URL"] })
    .transform((env) => ({ url: (env.DATABASE_URL ?? env.SUPABASE_DB_URL)! })),
  // The service account only; which spreadsheets to use is an app setting (lib/sheets-config.ts).
  sheets: z.object({
    GOOGLE_SERVICE_ACCOUNT_EMAIL: z.email(),
    // Vercel and .env files often store the key with literal "\n".
    GOOGLE_PRIVATE_KEY: z
      .string()
      .min(1)
      .transform((key) => key.replace(/\\n/g, "\n")),
  }),
  email: z.object({
    GMAIL_APP_PASSWORD: z.string().min(1),
  }),
  push: z.object({
    VAPID_PUBLIC_KEY: z.string().min(1),
    VAPID_PRIVATE_KEY: z.string().min(1),
  }),
  // 32 random bytes, base64 (`openssl rand -base64 32`): seals chat messages before they are stored (docs/09-SETUP.md).
  chat: z.object({
    CHAT_ENCRYPTION_KEY: z
      .string()
      .refine((value) => Buffer.from(value, "base64").length === 32, { message: "32 bytes in base64" }),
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
