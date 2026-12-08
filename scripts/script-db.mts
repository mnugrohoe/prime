// The database client for the node scripts (`pnpm create-admin`, `set-role`, `migrate-legacy`, the e2e
// setup): Prisma on DATABASE_URL, or the migrations' SUPABASE_DB_URL. The connection string holds the
// database password: never print it. Development project only from a computer (docs/06-AGENTS.md).

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client.ts";

export function scriptDb(): PrismaClient {
  const url = process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL;
  if (!url) throw new Error("Missing DATABASE_URL or SUPABASE_DB_URL. Fill .env.local first.");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 1 }) });
}
