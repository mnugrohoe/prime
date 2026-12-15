import "server-only";
import { listAccounts } from "@/features/accounts";
import type { CurrentUser } from "@/features/auth";
import { fullName, isGroup, listCategories, mostUsed, readLearnedKeywords } from "@/features/categories";
import { createTransaction, getLedger } from "@/features/transactions";
import { persons } from "@/lib/domain";
import { todayIn } from "@/lib/dates";
import { TOP } from "./assistant.rules";
import { draftFrom, nextGap, withChoice, type BotReply, type Draft } from "./assistant.draft";
import { routeMessage, type Named, type ReaderContext } from "./assistant.reader";
import { runAssistantTool } from "./assistant.tools";

// One answer to one message (C3, Q113): the same core for the app now and Telegram later. The dictionary
// reads the message first (assistant.reader.ts); no model is asked yet (C2), so a message it cannot place
// gets the plain "unknown" reply. A save follows Q115: clear and complete saves at once with Undo, and
// anything else asks one thing, with options to tap for an account or a category.

const personOf = (user: CurrentUser) => (user.person && persons.includes(user.person) ? user.person : "Bersama");

async function readerContext(user: CurrentUser): Promise<ReaderContext> {
  const [accounts, categories, learned] = await Promise.all([listAccounts(), listCategories(), readLearnedKeywords()]);
  return {
    today: todayIn(user.timezone),
    accounts: accounts.map((a) => ({ appId: a.appId, name: a.name, active: a.active })),
    categories: categories.map((c) => ({
      appId: c.appId,
      name: c.name,
      fullName: fullName(c, categories),
      type: c.type,
      active: c.active,
      keywords: c.keywords,
      group: isGroup(c, categories),
    })),
    learned,
  };
}

export async function replyTo(user: CurrentUser, message: string): Promise<BotReply> {
  const context = await readerContext(user);
  const route = routeMessage(message, context);
  if (!route) return { kind: "unknown" };
  if (route.kind === "tool") {
    const data = await runAssistantTool(route.tool, route.input);
    if (route.tool === "add_todo") {
      return data.status === "saved"
        ? { kind: "todoSaved", appId: String(data.appId), title: String(data.title), assignee: String(data.assignee), dueDate: (data.dueDate as string | null) ?? null }
        : { kind: "error", code: String(data.code ?? data.error ?? "failed") };
    }
    return data.error ? { kind: "error", code: String(data.error) } : { kind: "answer", tool: route.tool, data };
  }
  const draft = draftFrom(route.reading);
  // two accounts or two categories read from the text: they are the options, not the whole list
  const reading = route.reading;
  const hint = {
    account: reading.account.kind === "many" ? reading.account.values : null,
    category: reading.category.kind === "many" ? reading.category.values : null,
  };
  return continueDraft(user, draft, context, hint);
}

/** Saves a complete draft, or asks for the first thing it lacks. */
export async function continueDraft(
  user: CurrentUser,
  draft: Draft,
  context?: ReaderContext,
  hint: { account: Named[] | null; category: Named[] | null } = { account: null, category: null },
): Promise<BotReply> {
  const gap = nextGap(draft);
  if (gap === null) return saveDraft(user, draft);
  if (gap === "account" || gap === "category") {
    return { kind: "ask", field: gap, draft, options: hint[gap] ?? (await fallbackOptions(user, gap, context)) };
  }
  return { kind: "ask", field: gap, draft, options: [] };
}

/** With nothing read for an account or a category: the few the household uses most, never the whole list. */
async function fallbackOptions(user: CurrentUser, field: "account" | "category", context?: ReaderContext): Promise<Named[]> {
  const ctx = context ?? (await readerContext(user));
  if (field === "account") return ctx.accounts.filter((a) => a.active).slice(0, TOP).map((a) => ({ appId: a.appId, name: a.name }));
  const [categories, ledger] = await Promise.all([listCategories(), getLedger()]);
  return mostUsed(categories, ledger.categoryUse, ["EXPENSE", "INCOME"], TOP).map((c) => ({ appId: c.appId, name: fullName(c, categories) }));
}

async function saveDraft(user: CurrentUser, draft: Draft): Promise<BotReply> {
  if (draft.amount === null || draft.date === null || !draft.account || !draft.category) return { kind: "error", code: "incomplete" };
  const result = await createTransaction({
    date: draft.date,
    person: personOf(user),
    categoryAppId: draft.category.appId,
    accountAppId: draft.account.appId,
    amount: draft.amount,
    description: draft.description,
  });
  if (!result.ok) return { kind: "error", code: result.error.code };
  const accounts = await listAccounts();
  return {
    kind: "saved",
    appId: result.data.appIds[0]!,
    amount: draft.amount,
    currency: accounts.find((a) => a.appId === draft.account!.appId)?.currency ?? "IDR",
    date: draft.date,
    account: draft.account.name,
    category: draft.category.name,
    description: draft.description,
  };
}

/** The member tapped an option of an `ask`: fill it in and go on. */
export async function chooseOption(user: CurrentUser, draft: Draft, field: "account" | "category", option: Named): Promise<BotReply> {
  return continueDraft(user, withChoice(draft, field, option));
}


/** For each message: whether the dictionary reads it now (a phrase taught since is no longer a miss). */
export async function canRead(user: CurrentUser, messages: string[]): Promise<boolean[]> {
  const context = await readerContext(user);
  return messages.map((message) => routeMessage(message, context) !== null);
}
