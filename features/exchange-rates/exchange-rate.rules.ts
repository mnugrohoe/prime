// Exchange rate rules (R1.2, docs/13-INTEGRATIONS.md "Exchange rates"). Pure.

/** Frankfurter v2, one pair: `GET /v2/rate/{base}/{quote}` returns `{ date, base, quote, rate }`. */
export const FRANKFURTER = "https://api.frankfurter.dev/v2";

export function rateUrl(code: string, quote = "IDR"): string {
  return `${FRANKFURTER}/rate/${encodeURIComponent(code.toLowerCase())}/${encodeURIComponent(quote.toLowerCase())}`;
}

/** The rate in an answer, or the reason it is unusable. A rate is a finite number above 0 for the asked pair. */
export function parseRate(body: unknown, code: string, quote = "IDR"): { rate: number; date: string } | { error: string } {
  if (!body || typeof body !== "object") return { error: "not JSON" };
  const b = body as Record<string, unknown>;
  if (String(b.base ?? "").toUpperCase() !== code.toUpperCase() || String(b.quote ?? "").toUpperCase() !== quote.toUpperCase())
    return { error: "another pair" };
  const rate = typeof b.rate === "number" ? b.rate : Number.NaN;
  if (!Number.isFinite(rate) || rate <= 0) return { error: "no rate" };
  return { rate, date: typeof b.date === "string" ? b.date : "" };
}
