// `pnpm db:check`: reads one count through Prisma, to see the connection works. Writes nothing.
// The connection string holds the database password: never print it.

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client.ts";

const url = process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("Missing DATABASE_URL or SUPABASE_DB_URL in .env.local.");
  process.exit(1);
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 1 }) });
try {
  console.log(`Connected: ${await db.users.count()} users, ${await db.data_transaction.count()} transactions.`);
} catch (error) {
  console.error(`Cannot connect: ${(error as Error).message.split("\n").at(-1)}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
