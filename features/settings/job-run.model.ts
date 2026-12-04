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
