import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma owns the Supabase schema and its migrations (owner, 2026-12-08; docs/04-DATABASE.md §8).
// The CLI reads SUPABASE_DB_URL (the session pooler, port 5432) from .env.local; it holds the database
// password: never print it. Never run a command here against the production project (docs/06-AGENTS.md).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.SUPABASE_DB_URL ?? "" },
});
