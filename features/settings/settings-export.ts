import "server-only";
import { prisma } from "@/lib/prisma";
import { plainRows, selectOf } from "@/lib/prisma-rows";

// Admin download of the non-secret Supabase data (10: 3.1 #12, Q51 d). The free plan has no
// automatic backup, so this file is the backup. Left out on purpose: password hashes, reset tokens,
// push subscription keys and passkeys (secrets), and the data_* tables (the household data, which the
// spreadsheets hold too).

const tables: Record<string, string> = {
  users:
    "id, username, display_name, role, person, email, receive_email, receive_push, instant_push, todo_push, timezone, locale, number_format, locked_at, created_at, last_login_at",
  unlock_requests: "*",
  notification_log: "*",
  job_runs: "*",
  app_settings: "*",
  reminders: "*",
  reminder_reads: "*",
};

export async function exportData(): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = { exportedAt: new Date().toISOString() };
  for (const [table, columns] of Object.entries(tables)) {
    const model = (prisma() as unknown as Record<string, { findMany(args: object): Promise<Record<string, unknown>[]> }>)[table]!;
    out[table] = plainRows(table, await model.findMany({ select: selectOf(columns) }));
  }
  return out;
}

/** The download response: a dated JSON file, never cached. */
export async function exportSettingsData(): Promise<Response> {
  try {
    const data = await exportData();
    const day = new Date().toISOString().slice(0, 10);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="prime-data-${day}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`[settings] export failed: ${error instanceof Error ? error.message : String(error)}`);
    return new Response(null, { status: 500 });
  }
}
