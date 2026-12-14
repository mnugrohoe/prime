import "server-only";
import { apiKeyId, apiUser } from "./api-context";
import type { Prisma } from "./generated/prisma/client";

// Who a write comes from, for the change history (migration 0005_change_log). It is taken when the write
// is asked for, since a replay from the journal runs later, with no session. The database trigger reads
// it from the settings `authorStatement` sets, which last for that transaction only: the pooler hands the
// connection to someone else afterwards.

export interface Author {
  source: "web" | "api" | "sheet" | "system" | "unknown";
  userId: string | null;
  keyId: string | null;
}

export const sheetAuthor: Author = { source: "sheet", userId: null, keyId: null };

/** The API key's user, else the signed-in user, else "system" (a job or a script). Never throws. */
export async function currentAuthor(): Promise<Author> {
  const keyId = apiKeyId();
  if (keyId) return { source: "api", userId: (apiUser() as { id?: string } | undefined)?.id ?? null, keyId };
  try {
    // loaded here, not at the top: the sheet scripts load this file outside Next.js
    const session = await (await import("./session")).readSessionCookie();
    if (session) return { source: "web", userId: session.userId, keyId: null };
  } catch {
    // no request to read a cookie from
  }
  return { source: "system", userId: null, keyId: null };
}

/** The statement that names the author; run it first in the write's own transaction. */
export function authorStatement(client: Pick<Prisma.TransactionClient, "$executeRaw">, author: Author) {
  return client.$executeRaw`select set_config('prime.source', ${author.source}, true),
    set_config('prime.user', ${author.userId ?? ""}, true), set_config('prime.key', ${author.keyId ?? ""}, true)`;
}
