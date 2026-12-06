import "server-only";
import { supabase } from "@/lib/supabase";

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
  const { data, error } = await supabase().from("job_runs").insert({ job }).select("id").single<{ id: string }>();
  if (error) throw error;
  return data.id;
}

/** Records the end of a run with the result of each step (no secrets, no personal data). */
export async function finishJobRun(id: string, status: "SUCCESS" | "FAILED", details: Record<string, unknown>): Promise<void> {
  const { error } = await supabase()
    .from("job_runs")
    .update({ status, details, finished_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/** The latest run of each job, or null for a job that never ran (10: 3.1 #11). */
export async function latestJobRuns(): Promise<Record<JobRun["job"], JobRun | null>> {
  const entries = await Promise.all(
    jobs.map(async (job) => {
      const { data, error } = await supabase()
        .from("job_runs")
        .select("job, started_at, finished_at, status")
        .eq("job", job)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle<JobRunRow>();
      if (error) throw error;
      const run: JobRun | null = data
        ? { job: data.job, startedAt: data.started_at, finishedAt: data.finished_at, status: data.status }
        : null;
      return [job, run] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<JobRun["job"], JobRun | null>;
}
