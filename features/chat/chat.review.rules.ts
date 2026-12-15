// The numbers on the chat review page (C7b, Q123), worked out from event rows. Pure. No text, no amounts.

export interface EventRow {
  kind: string;
  detail: string | null;
  transactionAppId: string | null;
  at: Date;
}

export interface TransactionState {
  appId: string;
  updatedAt: Date | null;
}

export interface Review {
  replies: number;
  unknown: number;
  errors: number;
  asks: number;
  saved: number;
  undone: number;
  corrected: number;
  repeated: number;
  editedLater: number;
  deletedLater: number;
}

/** A save counts as edited later when its row changed after the bot wrote it, and as deleted later when the row is gone, unless the chat itself undid or corrected it. */
export function review(events: EventRow[], current: TransactionState[]): Review {
  const count = (kind: string) => events.filter((e) => e.kind === kind).length;
  const byTransaction = new Map(current.map((t) => [t.appId, t]));
  const handled = (kind: string) => new Set(events.filter((e) => e.kind === kind && e.transactionAppId).map((e) => e.transactionAppId!));
  const undone = handled("undone");
  const corrected = handled("corrected");
  let editedLater = 0;
  let deletedLater = 0;
  for (const event of events) {
    if (event.kind !== "saved" || !event.transactionAppId) continue;
    const id = event.transactionAppId;
    const row = byTransaction.get(id);
    if (!row) {
      if (!undone.has(id)) deletedLater++;
    } else if (!corrected.has(id) && row.updatedAt && row.updatedAt.getTime() - event.at.getTime() > 10_000) editedLater++;
  }
  // a reply is anything the bot answered: the follow-up kinds below are about replies, not replies themselves
  const replies = events.filter((e) => !["undone", "corrected", "repeat"].includes(e.kind)).length;
  return { replies, unknown: count("unknown"), errors: count("error"), asks: count("ask"), saved: count("saved"), undone: count("undone"), corrected: count("corrected"), repeated: count("repeat"), editedLater, deletedLater };
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/** The member's phrases that were answered with "I cannot read that", most frequent first. Built from the opened chat, never stored. */
export function misses(lines: { author: "member" | "bot"; text?: string; unknown?: boolean }[], limit = 20): { phrase: string; count: number }[] {
  const seen = new Map<string, number>();
  lines.forEach((line, i) => {
    const next = lines[i + 1];
    if (line.author !== "member" || !line.text || !next || next.author !== "bot" || !next.unknown) return;
    const phrase = normalize(line.text);
    seen.set(phrase, (seen.get(phrase) ?? 0) + 1);
  });
  return [...seen.entries()].map(([phrase, count]) => ({ phrase, count })).sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase)).slice(0, limit);
}

export interface FallbackRow {
  reason: string;
  outcome: string;
  verdict: string | null;
  tokensIn: number | null;
  tokensOut: number | null;
}

export interface FallbackLine {
  reason: string;
  calls: number;
  /** The model gave a usable reading. */
  read: number;
  /** The member tapped the model's guess / chose another / has not answered. */
  accepted: number;
  other: number;
  waiting: number;
  /** Timeout, error, bad answer, over the cap, or not a transaction. */
  failed: number;
  tokens: number;
}

/**
 * Why the dictionary needed a model, per reason (Q125). A reason with many calls and few accepted guesses is the next
 * thing to teach the dictionary (a pattern or a keyword); the fewer calls, the cheaper the assistant. No text, no amounts.
 */
export function fallbackLines(rows: FallbackRow[]): FallbackLine[] {
  const lines = new Map<string, FallbackLine>();
  for (const row of rows) {
    const line = lines.get(row.reason) ?? { reason: row.reason, calls: 0, read: 0, accepted: 0, other: 0, waiting: 0, failed: 0, tokens: 0 };
    line.calls += 1;
    line.tokens += (row.tokensIn ?? 0) + (row.tokensOut ?? 0);
    if (row.outcome === "valid") {
      line.read += 1;
      if (row.verdict === "accepted") line.accepted += 1;
      else if (row.verdict === "chose_other") line.other += 1;
      else line.waiting += 1;
    } else line.failed += 1;
    lines.set(row.reason, line);
  }
  return [...lines.values()].sort((a, b) => b.calls - a.calls);
}
