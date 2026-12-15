import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { runLunchJob } from "@/features/jobs";

// Vercel Cron, 05:00 UTC (vercel.json). Same gate as the midnight job: Vercel sends
// `Authorization: Bearer <CRON_SECRET>`; anything else is refused.
export const maxDuration = 300;

function authorized(header: string | null): boolean {
  const expected = Buffer.from(`Bearer ${serverEnv("cron").CRON_SECRET}`);
  const given = Buffer.from(header ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"))) return new Response(null, { status: 401 });
  const result = await runLunchJob(new URL(request.url).origin);
  return Response.json(result, { status: result.status === "SUCCESS" ? 200 : 500 });
}
