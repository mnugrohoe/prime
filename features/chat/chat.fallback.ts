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

/**
 * Marks a call that is under way: counted toward the cap until recordFallbacks puts the call's own row in its place. It is the
 * row's `model`, not its reason: the table's check constraint allows only the three real reasons, and a reservation with a
 * fourth was refused, so every call failed closed as "capped" (log "assistant_fallbacks_reason_check", 2026-12-18).
 */
const RESERVED = "reserved";
const notReserved = { OR: [{ model: null }, { model: { not: RESERVED } }] };

/**
 * Takes one of today's model calls for the member, or null at the cap. The count and the new row are one step under a lock,
 * so messages sent at once cannot all pass the cap (Cloudflare audit F-c8b2fc58d0). The row reads as an error until the
 * call's own row replaces it, so a call whose reply never came still counts.
 */
async function reserveCall(userId: string, cap: number): Promise<string | null> {
  return prisma().$transaction(async (tx) => {
    await tx.$queryRaw`select count(*)::int as held from (select pg_advisory_xact_lock(hashtextextended(${`model-cap:${userId}`}, 0))) as l`;
    const used = await tx.assistant_fallbacks.count({ where: { user_id: userId, created_at: { gte: new Date(Date.now() - 86_400_000) }, outcome: { not: "capped" } } });
    if (used >= cap) return null;
    const row = await tx.assistant_fallbacks.create({ data: { user_id: userId, reason: "no_route", outcome: "error", model: RESERVED } });
    return row.id;
  });
}

const capped: ModelProvider = { read: async () => ({ ok: false, outcome: "capped", model: "" }) };

/**
 * The hooks for one message: the provider (a "capped" stub once the member used today's calls), where attempts are kept, and the
 * calls taken from today's cap, for recordFallbacks.
 */
export async function fallbackHooks(userId: string, choice?: string): Promise<{ hooks: FallbackHooks; attempts: ModelAttempt[]; reservations: string[] }> {
  const attempts: ModelAttempt[] = [];
  const reservations: string[] = [];
  // Telegram sends no pick: it gets Prime too
  const provider = modelFor(choice ?? PRIME_MODEL);
  let model: ModelProvider | null = provider;
  if (provider) {
    // a model that keeps failing is left alone for a while: the member gets the dictionary's answer at once
    const recent = await prisma()
      .assistant_fallbacks.findMany({ where: { user_id: userId, ...notReserved, created_at: { gte: new Date(Date.now() - PAUSE_MS) } }, orderBy: { created_at: "desc" }, take: PAUSE_AFTER, select: { outcome: true } })
      .catch(() => []);
    if (shouldPause(recent.map((r) => r.outcome))) return { hooks: { model: null, note: (attempt) => attempts.push(attempt) }, attempts, reservations };
    const cap = dailyCap();
    model = {
      // each call takes its slot first; a count that cannot be read is the cap, never a free call
      read: async (request) => {
        const id = await reserveCall(userId, cap).catch(async (error) => {
          await recordLog("chat.fallback", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "warn");
          return null;
        });
        if (!id) return capped.read(request);
        reservations.push(id);
        return provider.read(request);
      },
    };
  }
  return { hooks: { model, note: (attempt) => attempts.push(attempt) }, attempts, reservations };
}

export async function recordFallbacks(userId: string, messageId: string, botMessageId: string, attempts: ModelAttempt[], reservations: string[] = []): Promise<void> {
  // the calls' own rows take the place of their reservations
  if (reservations.length > 0)
    await prisma()
      .assistant_fallbacks.deleteMany({ where: { id: { in: reservations }, user_id: userId, model: RESERVED } })
      .catch((error) => recordLog("chat.fallback", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "warn"));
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
