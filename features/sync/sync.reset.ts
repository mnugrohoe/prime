import "server-only";
import { dataTable } from "@/lib/data-store.rules";
import { syncSpecs } from "@/lib/sheet-sync";
import { supabase } from "@/lib/supabase";
import "./sync.job"; // registers every model

/**
 * Other spreadsheets were set in Settings while Supabase is the master: every row counts as never copied,
 * so the next sync writes all of it into the new files instead of reading their absence as hand deletes.
 * Queued changes are dropped too: their hints point at the old files, and the rows go out anyway.
 */
export async function forgetSheetCopies(): Promise<void> {
  for (const spec of syncSpecs()) {
    const { error } = await supabase().from(dataTable(spec.name)).update({ synced_at: null, sheet_hash: null }).not("app_id", "is", null);
    if (error) throw new Error(error.message);
  }
  const { error } = await supabase().from("sync_outbox").delete().gte("id", 0);
  if (error) throw new Error(error.message);
}
