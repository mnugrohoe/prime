// Applies supabase/migrations/*.sql to the database in SUPABASE_DB_URL, in name order.
// Each file runs in its own transaction and is recorded in public.schema_migrations,
// so running the script again only applies new files.
//
//   pnpm db:migrate          apply new migrations
//   pnpm db:migrate --list   show which migrations are applied
//
// Use the development project only (docs/12-MCP-CONNECTION.md). The connection string
// comes from Supabase: Connect > Session pooler. It holds the database password, so it
// lives only in .env.local and is never printed.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("Missing SUPABASE_DB_URL in .env.local (Supabase: Connect > Session pooler).");
  process.exit(1);
}

const dir = join(import.meta.dirname, "..", "supabase", "migrations");
const files = readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
const sql = postgres(url, { ssl: "require", max: 1, onnotice: () => {} });

async function main() {
  await sql`
    create table if not exists public.schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )`;
  await sql`alter table public.schema_migrations enable row level security`;

  const applied = new Set((await sql<{ name: string }[]>`select name from public.schema_migrations`).map((r) => r.name));

  if (process.argv.includes("--list")) {
    for (const f of files) console.log(`${applied.has(f) ? "applied " : "pending "} ${f}`);
    return;
  }

  const pending = files.filter((f) => !applied.has(f));
  if (!pending.length) {
    console.log("Nothing to apply: the database is up to date.");
    return;
  }
  for (const file of pending) {
    const body = readFileSync(join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into public.schema_migrations (name) values (${file})`;
    });
    console.log(`applied  ${file}`);
  }
}

main()
  .catch((err: unknown) => {
    // the message only: never the connection string
    console.error(`Migration failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
