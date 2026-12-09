import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "./generated/prisma/client";
import { serverEnv } from "./env";
import { isRetryableConnectError } from "./prisma-rows";

// The one database client (owner, 2026-12-08: Prisma ORM, docs/04-DATABASE.md §8). It connects as the
// database owner through Supabase's pooler, so the tables' row security (on, without policies) keeps
// every other role out while the server reads and writes. Rows leave through lib/prisma-rows.ts when the
// code expects the plain shape (days as text, numbers as numbers).

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Connect tries, and the wait before each next one. */
const CONNECT_WAITS_MS = [250, 750];

type ConnectCallback = (error: Error | undefined, client: pg.PoolClient | undefined, done: (release?: unknown) => void) => void;

/**
 * A pool whose connect is tried again when the pooler is busy or a cold start is slow (hotfix
 * 2026-12-09: a failed connect sent saves to the wrong place). Only the connect is retried: no query has
 * run yet, so nothing is written twice. Every query and transaction of Prisma connects through here.
 */
class RetryingPool extends pg.Pool {
  connect(): Promise<pg.PoolClient>;
  connect(callback: ConnectCallback): void;
  connect(callback?: ConnectCallback): Promise<pg.PoolClient> | void {
    const attempt = async (): Promise<pg.PoolClient> => {
      for (let i = 0; ; i++) {
        try {
          return await super.connect();
        } catch (error) {
          const wait = CONNECT_WAITS_MS[i];
          if (wait === undefined || !isRetryableConnectError(error)) throw error;
          await new Promise((resolve) => setTimeout(resolve, wait));
        }
      }
    };
    if (!callback) return attempt();
    attempt().then(
      (client) => callback(undefined, client, (release) => client.release(release as Error | boolean | undefined)),
      (error: Error) => callback(error, undefined, () => undefined),
    );
  }
}

export function prisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const { url } = serverEnv("database");
    // a serverless function holds few connections; the pooler shares them (port 6543 on Vercel).
    // A connect that hangs fails after 10 s and is tried again, instead of holding the save (docs/17-PERFORMANCE.md #3)
    const pool = new RetryingPool({ connectionString: url, max: 3, connectionTimeoutMillis: 10_000 });
    globalForPrisma.prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  }
  return globalForPrisma.prisma;
}
