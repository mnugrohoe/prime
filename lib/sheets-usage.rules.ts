// Pure: whether a Sheets failure was Google's per-minute quota (lib/sheets-usage.ts).

/** Whether an error is Google's quota (HTTP 429) after gsheet-orm's retries ran out. */
export function isSheetsQuota(error: unknown): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 4; e = (e as { cause?: unknown }).cause, depth++) {
    const status = (e as { response?: { status?: unknown }; status?: unknown }).response?.status ?? (e as { status?: unknown }).status;
    if (status === 429) return true;
    if (e instanceof Error && /\(429\)|RESOURCE_EXHAUSTED|quota exceeded/i.test(e.message)) return true;
  }
  return false;
}
