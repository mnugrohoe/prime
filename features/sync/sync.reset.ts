import "server-only";
import { dataTable } from "@/lib/data-store.rules";
import { syncSpecs } from "@/lib/sheet-sync";
import { prisma } from "@/lib/prisma";
import "./sync.job"; // registers every model

/**
 * Other spreadsheets were set in Settings while Supabase is the master: every row counts as never copied,
 * so the next sync writes all of it into the new files instead of reading their absence as hand deletes.
 * Queued changes are dropped too: their hints point at the old files, and the rows go out anyway.
 */
export async function forgetSheetCopies(): Promise<void> {
  for (const spec of syncSpecs()) {
    const table = (prisma() as unknown as Record<string, { updateMany(args: object): Promise<unknown> }>)[dataTable(spec.name)]!;
    await table.updateMany({ data: { synced_at: null, sheet_hash: null } });
  }
  await prisma().sync_outbox.deleteMany({});
}
