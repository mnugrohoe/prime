import "server-only";
import { prisma } from "@/lib/prisma";
import { recordLog } from "@/lib/app-log";
import { modelFor, PRIME_MODEL, type FallbackHooks, type ModelAttempt, type ModelProvider } from "@/features/assistant";
import { PAUSE_AFTER, PAUSE_MS, shouldPause } from "./chat.events.rules";

// The model fallback's side of the chat (C2, Q125): the daily cap, and one `assistant_fallbacks` row per call so
// development can see WHY the dictionary needed a model and teach it that reason. The rows hold no message text
// and no amount, only the reason, what the model filled, ids, the outcome and the cost. A failing write is
// logged and never fails the reply.

const DEFAULT_CAP = 50;
const dailyCap = () => {
  const n = Number(process.env.ASSISTANT_MODEL_DAILY_CAP);
  return Number.isInteger(n) && n >= 0 ? n : DEFAULT_CAP;
};

/** The hooks for one message: the provider (a "capped" stub once the member used today's calls), and where attempts are kept. */
export async function fallbackHooks(userId: string, choice?: string): Promise<{ hooks: FallbackHooks; attempts: ModelAttempt[] }> {
  const attempts: ModelAttempt[] = [];
  // Telegram sends no pick: it gets Prime too
  const provider = modelFor(choice ?? PRIME_MODEL);
  let model: ModelProvider | null = provider;
  if (provider) {
    // a model that keeps failing is left alone for a while: the member gets the dictionary's answer at once
    const recent = await prisma()
      .assistant_fallbacks.findMany({ where: { user_id: userId, created_at: { gte: new Date(Date.now() - PAUSE_MS) } }, orderBy: { created_at: "desc" }, take: PAUSE_AFTER, select: { outcome: true } })
      .catch(() => []);
    if (shouldPause(recent.map((r) => r.outcome))) return { hooks: { model: null, note: (attempt) => attempts.push(attempt) }, attempts };
    const since = new Date(Date.now() - 86_400_000);
    const used = await prisma().assistant_fallbacks.count({ where: { user_id: userId, created_at: { gte: since }, outcome: { not: "capped" } } }).catch(() => 0);
    if (used >= dailyCap()) model = { read: async () => ({ ok: false, outcome: "capped", model: "" }) };
  }
  return { hooks: { model, note: (attempt) => attempts.push(attempt) }, attempts };
}

export async function recordFallbacks(userId: string, messageId: string, botMessageId: string, attempts: ModelAttempt[]): Promise<void> {
  for (const a of attempts) {
    if (a.detail) await recordLog("chat.model", `${a.outcome}: ${a.detail}`, "warn");
    try {
      await prisma().assistant_fallbacks.create({
        data: {
          user_id: userId,
          message_id: messageId,
          bot_message_id: botMessageId,
          reason: a.reason,
          outcome: a.outcome,
          filled: a.result?.filled ?? [],
          gap: a.gap ?? null,
          tools: a.tools ?? [],
          dictionary_tools: a.dictionaryTools ?? [],
          suggested_account_app_id: a.result?.suggestedAccount?.appId ?? null,
          suggested_category_app_id: a.result?.suggestedCategory?.appId ?? null,
          model: a.model,
          latency_ms: a.latencyMs,
          tokens_in: a.tokensIn,
          tokens_out: a.tokensOut,
        },
      });
    } catch (error) {
      await recordLog("chat.fallback", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "warn");
    }
  }
}

/** The member's tap on the options of a model-read question: the guess taken, or another one chosen. */
export async function recordVerdict(userId: string, botMessageId: string, pickedAppId: string): Promise<void> {
  try {
    const row = await prisma().assistant_fallbacks.findFirst({ where: { user_id: userId, bot_message_id: botMessageId, verdict: null } });
    if (!row) return;
    await prisma().assistant_fallbacks.update({ where: { id: row.id }, data: { verdict: row.suggested_category_app_id === pickedAppId ? "accepted" : "chose_other" } });
  } catch (error) {
    await recordLog("chat.fallback", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "warn");
  }
}
