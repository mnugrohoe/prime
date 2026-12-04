import "server-only";
import { supabase } from "./supabase";

// The server error log (Supabase `app_logs`, migration 0007), read on Settings → Developer.
// Only a context and the error's name and message: never input values, tokens or personal data.

export interface AppLogEntry {
  id: number;
  createdAt: string;
  level: "error" | "warn" | "info";
  context: string;
  message: string;
}

/** Writes one entry. Never throws: logging must not turn a handled failure into a crash. */
export async function recordLog(context: string, message: string, level: AppLogEntry["level"] = "error"): Promise<void> {
  try {
    const { error } = await supabase()
      .from("app_logs")
      .insert({ level, context: context.slice(0, 200), message: message.slice(0, 2000) });
    if (error) console.error(`[app-log] ${error.message}`);
  } catch (error) {
    console.error(`[app-log] ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function latestLogs(limit = 100): Promise<AppLogEntry[]> {
  const { data, error } = await supabase()
    .from("app_logs")
    .select("id, created_at, level, context, message")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    level: row.level,
    context: row.context,
    message: row.message,
  }));
}

export async function clearLogs(): Promise<void> {
  const { error } = await supabase().from("app_logs").delete().gte("id", 0);
  if (error) throw error;
}
