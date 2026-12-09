import "server-only";
import { prisma } from "./prisma";
import { plainRows } from "./prisma-rows";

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
    await prisma().app_logs.create({ data: { level, context: context.slice(0, 200), message: message.slice(0, 2000) } });
  } catch (error) {
    console.error(`[app-log] ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function latestLogs(limit = 100): Promise<AppLogEntry[]> {
  const data = plainRows<{ id: number; created_at: string; level: AppLogEntry["level"]; context: string; message: string }>(
    "app_logs",
    await prisma().app_logs.findMany({ orderBy: { created_at: "desc" }, take: limit }),
  );
  return data.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    level: row.level,
    context: row.context,
    message: row.message,
  }));
}

/** Errors logged since `since`: a failed save or read, a stuck sync. Home tells Admins about them. */
export async function countErrorsSince(since: Date): Promise<number> {
  return prisma().app_logs.count({ where: { level: "error", created_at: { gte: since } } });
}

export async function clearLogs(): Promise<void> {
  await prisma().app_logs.deleteMany({});
}
