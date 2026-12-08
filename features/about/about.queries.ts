import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseChangelog, type Release } from "./changelog.rules";

// The change log ships with the server bundle through outputFileTracingIncludes in next.config.ts,
// like the plan file of the progress page.
const changelogFile = path.join(process.cwd(), "CHANGELOG.md");

/** The releases, newest first, or null when the file is missing from this deployment. */
export async function loadChangelog(): Promise<Release[] | null> {
  try {
    return parseChangelog(await readFile(changelogFile, "utf8"));
  } catch {
    return null;
  }
}

/** The commit this deployment was built from, short; null outside Vercel. */
export function buildCommit(): string | null {
  return process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null;
}
