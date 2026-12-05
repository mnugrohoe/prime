import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parsePlan, type Plan } from "./progress.rules";

// The plan file ships with the server bundle through outputFileTracingIncludes in next.config.ts.
const planFile = path.join(process.cwd(), "docs", "08-IMPLEMENTATION.md");

/** The plan as data, or null when the file is missing from this deployment. */
export async function loadPlan(): Promise<Plan | null> {
  try {
    return parsePlan(await readFile(planFile, "utf8"));
  } catch {
    return null;
  }
}
