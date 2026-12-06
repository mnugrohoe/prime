import "server-only";
import { BASE_CURRENCY } from "@/lib/domain";
import { exchangeRateModel } from "./exchange-rate.model";
import { parseRate, rateUrl } from "./exchange-rate.rules";

// The midnight job's rate step (R1.2, 10: 3.2 #14): every currency in the `exchange_rate` tab except IDR
// gets today's rate from Frankfurter. A currency that fails keeps its old rate and `updated_at`, and the
// failure is reported to the job run (Settings → Developer). No rate history (Q60 a).

export interface RateStepResult {
  updated: { code: string; rate: number; date: string }[];
  failed: { code: string; reason: string }[];
}

async function fetchRate(code: string): Promise<{ rate: number; date: string } | { error: string }> {
  try {
    const response = await fetch(rateUrl(code, BASE_CURRENCY), { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!response.ok) return { error: `HTTP ${response.status}` };
    return parseRate(await response.json(), code, BASE_CURRENCY);
  } catch (error) {
    return { error: error instanceof Error ? error.name : "fetch failed" };
  }
}

export async function refreshRates(): Promise<RateStepResult> {
  const model = await exchangeRateModel();
  // the cell text as typed, so the update finds the row; asked for in capitals
  const cells = new Map<string, string>();
  for (const row of await model.findMany()) {
    const code = row.code.trim().toUpperCase();
    if (code && code !== BASE_CURRENCY && !cells.has(code)) cells.set(code, row.code);
  }
  const codes = [...cells.keys()];
  const result: RateStepResult = { updated: [], failed: [] };
  for (const code of codes) {
    const answer = await fetchRate(code);
    if ("error" in answer) {
      result.failed.push({ code, reason: answer.error });
      continue;
    }
    try {
      await model.update({ code: cells.get(code)! }, { rate: answer.rate });
      result.updated.push({ code, ...answer });
    } catch (error) {
      result.failed.push({ code, reason: error instanceof Error ? `${error.name}: ${error.message}` : "write failed" });
    }
  }
  return result;
}
