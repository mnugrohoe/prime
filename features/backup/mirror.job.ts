import "server-only";
import { supabase } from "@/lib/supabase";
import { buildFromSpec, currentSheetsClient, modelRegistry } from "@/lib/db";
import { mirrorTable, toMirrorRow } from "./backup.rules";

// The midnight job's mirror step (R1.2, Q23, Q80): every Table the app has a model for is read fresh
// and copied to its `mirror_<tab>` in Supabase, replaced in one transaction (`mirror_replace`, migration
// 0011). Reading also gives a row typed by hand its `app_id` (healIds), which is the job's id-healing
// step. A Table gets mirrored as soon as its feature defines a model; one failing Table never stops
// the others.
// The registry fills as model files load, so the feature indexes are loaded here first.
import "@/features/accounts";
import "@/features/analytics-accounts";
import "@/features/budgets";
import "@/features/categories";
import "@/features/debts";
import "@/features/exchange-rates";
import "@/features/recurring";
import "@/features/transactions";

export interface MirrorStepResult {
  tabs: { tab: string; rows: number; readMs: number; writeMs: number }[];
  failed: { tab: string; reason: string }[];
}

export async function mirrorTabs(): Promise<MirrorStepResult> {
  const client = await currentSheetsClient();
  const syncedAt = new Date().toISOString();
  const result: MirrorStepResult = { tabs: [], failed: [] };
  // one per Table: a module loaded twice (dev reload) registers its model again
  for (const spec of new Map(modelRegistry.map((s) => [s.name, s])).values()) {
    const started = Date.now();
    try {
      const rows = (await buildFromSpec(client, spec, false).findMany()) as Record<string, unknown>[];
      const read = Date.now();
      const { data, error } = await supabase().rpc("mirror_replace", {
        p_table: mirrorTable(spec.name),
        p_rows: rows.map((row) => toMirrorRow(row, syncedAt)),
      });
      if (error) throw new Error(error.message);
      result.tabs.push({ tab: spec.name, rows: Number(data), readMs: read - started, writeMs: Date.now() - read });
    } catch (error) {
      result.failed.push({ tab: spec.name, reason: error instanceof Error ? `${error.name}: ${error.message}` : String(error) });
    }
  }
  return result;
}
