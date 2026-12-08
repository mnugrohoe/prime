import "server-only";
import { prisma } from "@/lib/prisma";
import { plainRow } from "@/lib/prisma-rows";

// Scheduled job runs (Supabase `job_runs`), written by the midnight and lunch jobs (R2).

export const jobs = ["MIDNIGHT", "LUNCH"] as const;

export interface JobRun {
  job: (typeof jobs)[number];
  startedAt: string;
  finishedAt: string | null;
  status: "RUNNING" | "SUCCESS" | "FAILED";
}

interface JobRunRow {
  job: JobRun["job"];
  started_at: string;
  finished_at: string | null;
  status: JobRun["status"];
}

/** Records the start of a run; returns its id for `finishJobRun`. */
export async function startJobRun(job: JobRun["job"]): Promise<string> {
  return (await prisma().job_runs.create({ data: { job }, select: { id: true } })).id;
}

/** Records the end of a run with the result of each step (no secrets, no personal data). */
export async function finishJobRun(id: string, status: "SUCCESS" | "FAILED", details: Record<string, unknown>): Promise<void> {
  await prisma().job_runs.update({ where: { id }, data: { status, details: details as object, finished_at: new Date() } });
}

/** The latest run of each job, or null for a job that never ran (10: 3.1 #11). */
export async function latestJobRuns(): Promise<Record<JobRun["job"], JobRun | null>> {
  const entries = await Promise.all(
    jobs.map(async (job) => {
      const found = await prisma().job_runs.findFirst({
        where: { job },
        select: { job: true, started_at: true, finished_at: true, status: true },
        orderBy: { started_at: "desc" },
      });
      const data = found ? plainRow<JobRunRow>("job_runs", found) : null;
      const run: JobRun | null = data
        ? { job: data.job, startedAt: data.started_at, finishedAt: data.finished_at, status: data.status }
        : null;
      return [job, run] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<JobRun["job"], JobRun | null>;
}
