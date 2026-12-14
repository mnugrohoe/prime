import "server-only";
import { Prisma } from "./generated/prisma/client";
import { prismaFieldMap } from "./prisma-fields";
import { prisma } from "./prisma";
import { authorStatement, type Author } from "./change-author";

// The few writes Prisma's model methods do not cover, in SQL with bound values: an insert-or-update of
// many rows in one statement (the sheet pull), and the database functions of the migrations.

const identifier = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`database: bad identifier "${name}"`);
  return Prisma.raw(`"${name}"`);
};

/**
 * Inserts the rows, or updates the columns they carry when the `app_id` is there already. The rows are
 * plain (days and times as text). One statement per call, with its author for the change history.
 */
export async function upsertRows(table: string, rows: Record<string, unknown>[], author: Author): Promise<void> {
  if (!rows.length) return;
  if (!(table in prismaFieldMap)) throw new Error(`database: unknown table "${table}"`);
  // every column any row carries; a row without one sets it empty, as supabase-js's upsert did
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const list = Prisma.join(columns.map(identifier));
  const updates = Prisma.join(
    columns.filter((c) => c !== "app_id").map((c) => Prisma.sql`${identifier(c)} = excluded.${identifier(c)}`),
  );
  const db = prisma();
  await db.$transaction([
    authorStatement(db, author),
    db.$executeRaw`
      insert into public.${identifier(table)} (${list})
      select ${list} from jsonb_populate_recordset(null::public.${identifier(table)}, ${JSON.stringify(rows)}::jsonb)
      on conflict (app_id) do update set ${updates}`,
  ]);
}
