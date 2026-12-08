import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";
import { serverEnv } from "./env";

// The one database client (owner, 2026-12-08: Prisma ORM, docs/04-DATABASE.md §8). It connects as the
// database owner through Supabase's pooler, so the tables' row security (on, without policies) keeps
// every other role out while the server reads and writes. Rows leave through lib/prisma-rows.ts when the
// code expects the plain shape (days as text, numbers as numbers).

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function prisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const { url } = serverEnv("database");
    // a serverless function holds few connections; the pooler shares them (port 6543 on Vercel)
    globalForPrisma.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 3 }) });
  }
  return globalForPrisma.prisma;
}
