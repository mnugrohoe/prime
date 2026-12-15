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
