import "server-only";
import { listAccounts } from "@/features/accounts";
import { listAnalyticsAccounts } from "@/features/analytics-accounts";
import type { CurrentUser } from "@/features/auth";
import { fullName, isGroup, listCategories, mostUsed, readLearnedKeywords } from "@/features/categories";
import { debtCategoryName, listDebts } from "@/features/debts";
import { billState, listRecurring } from "@/features/recurring";
import { allTransactionRows, createTransaction, createTransactions, createTransfer, getLedger, tidyDescription } from "@/features/transactions";
import { persons } from "@/lib/domain";
import { todayIn } from "@/lib/dates";
import { KEPT, TOP } from "./assistant.rules";
import { answerAsk, draftFrom, nextGap, shareAnswer, withChoice, type BotReply, type Draft, type Pending } from "./assistant.draft";
import { readChange } from "./assistant.correct";
import { isCancel, isCorrection } from "./assistant.words";
import { recall, recallLinks } from "./assistant.history";
import { classify, train } from "./assistant.classify";
import { splitItems } from "./assistant.items";
import { nameInText, readLabel, readPayment, splitPay, type EntryLinks, type LinkContext } from "./assistant.links";
import { readTransfer } from "./assistant.transfer";
import { answerWithModel } from "./assistant.answer";
import { CONFIDENCE_MIN, confidenceSteps, sumOf, type Step } from "./assistant.confidence";
import { patternPenalty, shapeOf, signature } from "./assistant.shape";
import { readWithModel, type FallbackReason, type ModelAttempt, type ModelProvider } from "./assistant.model";
import { followUp, groupNamed, optionNamed, ownAccount, readMessage, routeAll, unnamedTopic, wantsMore, type Named, type Reading, type ReaderContext } from "./assistant.reader";
import { runAssistantTool, type AssistantToolName } from "./assistant.tools";

// One answer to one message (C3, Q113): the same core for the app now and Telegram later. The dictionary
// reads the message first (assistant.reader.ts); no model is asked yet (C2), so a message it cannot place
// gets the plain "unknown" reply. A save follows Q115: clear and complete saves at once with Undo, and
// anything else asks one thing, with options to tap for an account or a category.

const personOf = (user: CurrentUser) => (user.person && persons.includes(user.person) ? user.person : "Bersama");

export async function readerContext(user: CurrentUser): Promise<ReaderContext> {
  const [accounts, categories, learned] = await Promise.all([listAccounts(), listCategories(), readLearnedKeywords()]);
  return {
    today: todayIn(user.timezone),
    accounts: accounts.map((a) => ({ appId: a.appId, name: a.name, active: a.active, currency: a.currency, remarks: a.remarks })),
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
    person: user.person,
  };
}

/** What an entry can be linked to: the active bills with what they cost now, the open debts and the labels in use. */
export async function linkContext(context: ReaderContext): Promise<LinkContext> {
  const [bills, debts, labels, ledger] = await Promise.all([listRecurring(), listDebts(), listAnalyticsAccounts(), getLedger()]);
  const category = (appId: string) => context.categories.find((c) => c.appId === appId && c.active && !c.group);
  const open = debts.filter((d) => d.active !== false);
  return {
    bills: bills.filter((b) => b.active).map((b) => {
      const paid = (ledger.payments[b.appId] ?? []).map((p) => ({ date: new Date(`${p.day}T00:00:00Z`), amount: p.amount }));
      const state = billState({ type: b.type, interval: b.interval, schedule: b.schedule, startDate: b.startDate, endDate: b.endDate }, paid, context.today);
      const found = category(b.categoryAppId);
      const account = context.accounts.find((a) => a.appId === b.accountAppId && a.active);
      const debt = debts.find((d) => d.appId === b.debtAppId);
      return {
        appId: b.appId,
        name: b.name,
        amount: b.isVariable ? (state.lastPaidAmount ?? b.amount) : b.amount,
        variable: b.isVariable,
        settled: state.overdue.length === 0 && (state.current === null || state.current.status === "PAID" || state.current.status === "SKIPPED"),
        category: found ? { appId: found.appId, name: found.fullName } : null,
        account: account ? { appId: account.appId, name: account.name } : null,
        debt: debt ? { appId: debt.appId, name: debt.name } : null,
      };
    }),
    debts: open.map((d) => {
      const found = context.categories.find((c) => c.name === debtCategoryName(d.type, "repay") && c.active);
      return { appId: d.appId, name: d.name, category: found ? { appId: found.appId, name: found.fullName } : null };
    }),
    labels: labels.filter((l) => l.active).map((l) => ({ appId: l.appId, name: l.name })),
    accountWords: context.accounts.flatMap((a) => a.name.toLowerCase().split(/[^\p{L}\p{N}]+/u)),
  };
}

const linkIds = (links?: EntryLinks) => ({ recurringAppId: links?.bill?.appId ?? null, debtAppId: links?.debt?.appId ?? null, analyticsAccountAppId: links?.label?.appId ?? null });

/** The bill, debt or label the earlier entries with the same words were tied to (assistant.history.ts, recallLinks), by name. */
async function rememberedLinks(draft: Draft, known: LinkContext): Promise<EntryLinks | null> {
  if (!draft.description) return null;
  const rows = await allTransactionRows();
  const past = recallLinks(draft.description, draft.amount, rows.map((r) => ({ description: r.description, categoryAppId: r.category_app_id, accountAppId: r.account_app_id, date: r.date, amount: r.amount, recurringAppId: r.recurring_app_id, debtAppId: r.debt_app_id, analyticsAccountAppId: r.analytics_account_app_id })));
  const bill = known.bills.find((b) => b.appId === past.recurringAppId);
  const debt = known.debts.find((d) => d.appId === past.debtAppId) ?? (bill?.debt ? known.debts.find((d) => d.appId === bill.debt!.appId) : undefined);
  const label = known.labels.find((l) => l.appId === past.analyticsAccountAppId);
  const links: EntryLinks = { ...(bill ? { bill: { appId: bill.appId, name: bill.name } } : {}), ...(debt ? { debt: { appId: debt.appId, name: debt.name } } : {}), ...(label ? { label } : {}) };
  return Object.keys(links).length > 0 ? links : null;
}

/** The past entry with the same words: its category, and its account to offer first. */
async function recalled(description: string, context: ReaderContext, amount: number | null = null): Promise<{ category: Named | null; account: Named | null; guessed: { category: Named; probability: number; others: Named[] } | null }> {
  const rows = await allTransactionRows();
  const found = recall(description, rows.map((r) => ({ description: r.description, categoryAppId: r.category_app_id, accountAppId: r.account_app_id, date: r.date })));
  const category = context.categories.find((c) => c.appId === found.categoryAppId && c.active && !c.group && (c.type === "EXPENSE" || c.type === "INCOME"));
  const account = context.accounts.find((a) => a.appId === found.accountAppId && a.active);
  // no category from the same words: the classifier guesses from the household's whole history (assistant.classify.ts)
  let guessed: { category: Named; probability: number; others: Named[] } | null = null;
  if (!category) {
    const usable = new Map(context.categories.filter((c) => c.active && !c.group && (c.type === "EXPENSE" || c.type === "INCOME")).map((c) => [c.appId, c]));
    const guess = classify(train(rows.filter((r) => usable.has(r.category_app_id)).map((r) => ({ description: r.description, categoryAppId: r.category_app_id, amount: r.amount }))), description, amount);
    const found = guess && usable.get(guess.categoryAppId);
    if (guess && found) guessed = { category: { appId: found.appId, name: found.fullName }, probability: guess.probability, others: guess.others.flatMap((id) => usable.get(id) ?? []).map((c) => ({ appId: c.appId, name: c.fullName })) };
  }
  return { category: category ? { appId: category.appId, name: category.fullName } : null, account: account ? { appId: account.appId, name: account.name } : null, guessed };
}

/** What the chat hands in for the model fallback: the provider (null when it is off) and where each attempt is reported. */
export interface FallbackHooks {
  model: ModelProvider | null;
  note: (attempt: ModelAttempt) => void;
}

/** What the chat keeps about one answer: how sure the dictionary was of the message (assistant.confidence.ts). */
export interface ReplyTrace {
  confidence?: number;
  /** How the score adds up, line by line. */
  steps?: Step[];
  /** How the message was typed, as classes (`CAT AMT ACC`): no word and no figure, so it can be kept and counted. */
  shape?: string;
  /** The read tools that ran for the answer, with what they were asked (never the result). */
  tools?: { tool: string; input?: Record<string, unknown> }[];
}

/**
 * One answer to one message. What the entry belongs to is read first: "pay Parkee" is the bill of that name, at its
 * amount, on its account and category, and "#renovasi" is a label on whatever the rest of the line says.
 */
export async function replyTo(user: CurrentUser, message: string, pending?: Pending, hooks?: FallbackHooks, previous: string[] = [], trace: ReplyTrace = {}, ai = false): Promise<BotReply> {
  const context = await readerContext(user);
  const links = await linkContext(context);
  const marked = readLabel(message, links.labels);
  const text = splitPay(marked?.rest || message, links.bills.map((b) => b.name));
  const written = marked ? null : nameInText(text, links.labels);
  const label = marked ? { label: marked.label } : written ? { label: written } : undefined;
  if (!ai && !isCorrection(text)) {
    const payment = payDraft(text, context, links);
    if (payment) {
      trace.steps = [{ k: "keyword", points: 90, max: 90 }];
      trace.confidence = sumOf(trace.steps);
      return continueDraft(user, { ...payment, links: { ...payment.links, ...label } }, context);
    }
  }
  const reply = await answerTo(user, text, context, pending, hooks, previous, trace, ai, label, links);
  // a question asked on the way to the save keeps the label, whoever read the message
  return label && reply.kind === "ask" ? { ...reply, draft: { ...reply.draft, links: { ...reply.draft.links, ...label } } } : reply;
}

/** The entry that pays a bill or a debt the message names, or null when it pays none. A typed account or day wins over the bill's. */
function payDraft(message: string, context: ReaderContext, links: LinkContext): Draft | null {
  const reading = ownAccount(readMessage(message, context), context.person);
  // two amounts are a list of items, or a question
  if (reading.amount.kind === "many") return null;
  const typed = reading.amount.kind === "one" ? reading.amount.value : null;
  // "bayar netflix 65": a small number is asked about as any other
  if (typed === null && reading.small !== undefined) return null;
  const payment = readPayment(message, typed, links);
  if (!payment) return null;
  const draft = draftFrom(reading);
  if (payment.kind === "debt") {
    const { debt } = payment;
    return { ...draft, category: debt.category, links: { debt: { appId: debt.appId, name: debt.name } } };
  }
  const { bill, sure } = payment;
  return {
    ...draft,
    amount: typed ?? (sure ? bill.amount : null),
    ...(typed === null && !sure ? { offer: bill.amount } : {}),
    category: bill.category,
    account: draft.account ?? bill.account,
    description: bill.name,
    links: { bill: { appId: bill.appId, name: bill.name }, ...(bill.debt ? { debt: bill.debt } : {}) },
  };
}

async function answerTo(user: CurrentUser, message: string, context: ReaderContext, pending: Pending | undefined, hooks: FallbackHooks | undefined, previous: string[], trace: ReplyTrace, ai: boolean, label: EntryLinks | undefined, known: LinkContext): Promise<BotReply> {
  // a model that could not be reached is not asked a second time for the same message: it only makes the member wait
  let unreachable = false;
  const outcomes: string[] = [];
  const watched: FallbackHooks | undefined = hooks && {
    model: hooks.model,
    note: (attempt) => {
      outcomes.push(attempt.outcome);
      unreachable ||= attempt.outcome === "error" || attempt.outcome === "timeout";
      hooks.note(attempt);
    },
  };
  let routes = routeAll(message, context);
  // what the message asks by itself: only that may take it from a waiting question, never a follow-up of an
  // older one ("CIMB" after a balance question, then asked "Which account?", is the account)
  const own = routes[0] ?? null;
  if (routes.length === 0 && previous.length > 0) {
    const again = followUp(message, previous, context);
    if (again) routes = [again];
  }
  const route = routes[0] ?? null;
  const more = route?.kind === "tool" && route.tool !== "add_todo" && (wantsMore(message) || unnamedTopic(message, route));
  // how it was typed: `CAT AMT ACC`, no word and no figure; a mix of kinds takes points off the score
  const shape = shapeOf(message, context);
  trace.shape = signature(shape);
  const penalty = patternPenalty(shape, routes.map((r) => r.kind));
  const scored = (remembered?: { category: boolean; guess?: number }): Step[] => [...confidenceSteps(route, more, remembered), ...(penalty.points ? [{ k: "shape" as const, points: penalty.points, max: 0 }] : [])];
  trace.steps = scored();
  trace.confidence = sumOf(trace.steps);
  // the member asked for the model instead of the dictionary: it answers in its own words, or reads the message as an entry to confirm
  if (ai && !pending && !hooks?.model) return { kind: "error", code: "model_off" };
  if (ai && !pending && hooks?.model) {
    const viaModel = route?.kind === "transaction" ? await modelReply(user, message, context, "partial_route", route.reading, watched, previous) : ((await modelAnswer(message, context, "partial_route", watched, previous)) ?? (await modelReply(user, message, context, "no_route", undefined, watched, previous)));
    if (viaModel) return viaModel;
    // the member asked for the model and got nothing from it: say why, never the dictionary's answer again as if it had been asked
    return { kind: "error", code: outcomes.includes("capped") ? "model_capped" : unreachable ? "model_unreachable" : outcomes.length === 0 ? "model_off" : "model_unread" };
  }
  // the bot is waiting on an answer: a typed one counts as much as a tap
  if (pending && isCorrection(message)) {
    // the entry is not saved yet: a correction changes the draft, and calling it off drops it
    if (isCancel(message)) return { kind: "error", code: "dropped" };
    const change = readChange(message, context);
    if (!change) return { kind: "error", code: "no_change" };
    return continueBatch(user, pending.done ?? [], { ...pending.draft, ...change }, pending.rest ?? [], context);
  }
  if (pending) {
    const answered = answerAsk(pending, readMessage(message, context), own);
    const rest = pending.rest ?? [];
    const kept = { ...(pending.done?.length ? { done: pending.done } : {}), ...(rest.length ? { rest } : {}) };
    // "pengeluaran transportasi" is a question about money, not a request for the list
    const listing = !route || (route.kind === "tool" && route.tool === "recent_transactions");
    if (!answered && pending.field === "category" && listing) {
      // "lihat transportasi ada apa aja": the group's categories are offered, and the question stays open
      const group = groupNamed(message, context);
      if (group) return { kind: "ask", field: "category", draft: pending.draft, options: group.children, ...kept };
      const named = optionNamed(message, context.categories.filter((c) => c.active && !c.group).map((c) => ({ appId: c.appId, name: c.fullName })));
      if (named) return continueBatch(user, pending.done ?? [], withChoice(pending.draft, "category", named), rest, context);
    }
    if (answered?.kind === "fill") return continueBatch(user, pending.done ?? [], answered.draft, shareAnswer(pending.field, answered.draft, rest), context);
    if (answered?.kind === "again") return { kind: "ask", field: answered.field, draft: answered.draft, options: answered.options, ...kept };
  }
  // "kategori transportasi apa aja" with nothing open: the names alone
  const asked = /(?<![\p{L}])(?:kategori|category|categories)(?![\p{L}])/iu.test(message) ? groupNamed(message, context) : null;
  if (asked) return { kind: "text", markdown: `**${asked.name}**\n\n${asked.children.map((c) => `- ${c.name.slice(asked.name.length + 3)}`).join("\n")}` };
  if (route?.kind === "smalltalk") return { kind: "smalltalk", topic: route.topic };
  // money that only moves between own accounts is read before the expense rules
  const transfer = route?.kind === "tool" ? null : readTransfer(message, context);
  if (transfer) return continueDraft(user, transfer.draft, context, { account: transfer.fromOptions, category: null, toAccount: transfer.toOptions });
  // "ga jadi beli kopi" must never come back from the model as a new entry to confirm
  if (!route) return (isCorrection(message) ? null : await modelReply(user, message, context, "no_route", undefined, watched, previous)) ?? (unreachable ? null : await modelAnswer(message, context, "no_route", hooks, previous)) ?? { kind: "unknown" };
  // a keyword matched, but the message asks why or compares: the model answers when there is one
  if (route.kind === "tool" && route.tool !== "add_todo" && (wantsMore(message) || unnamedTopic(message, route))) {
    const written = await modelAnswer(message, context, "partial_route", hooks, previous);
    if (written) return written;
  }
  if (routes.length > 1 && routes.every((r) => r.kind === "tool")) {
    const items: { tool: AssistantToolName; data: Record<string, unknown> }[] = [];
    for (const r of routes) {
      if (r.kind !== "tool") continue;
      const data = await runAssistantTool(r.tool, r.input, KEPT);
      trace.tools = [...(trace.tools ?? []), { tool: r.tool, input: r.input }];
      if (!data.error) items.push({ tool: r.tool, data });
    }
    return items.length > 0 ? { kind: "answers", items } : { kind: "error", code: "failed" };
  }
  if (route.kind === "tool") {
    const data = await runAssistantTool(route.tool, route.input, KEPT);
    trace.tools = [{ tool: route.tool, input: route.input }];
    if (route.tool === "add_todo") {
      return data.status === "saved"
        ? { kind: "todoSaved", appId: String(data.appId), title: String(data.title), assignee: String(data.assignee), dueDate: (data.dueDate as string | null) ?? null }
        : { kind: "error", code: String(data.code ?? data.error ?? "failed") };
    }
    if (!data.error) return { kind: "answer", tool: route.tool, data };
    // what the tool could not find, the model may still understand
    return (await modelAnswer(message, context, "partial_route", hooks, previous)) ?? { kind: "error", code: String(data.error) };
  }
  // two or more items in one message: each is filled in, and one save takes them all
  const items = splitItems(message, context)?.map((item) => (label ? { ...item, links: label } : item));
  if (items) return continueBatch(user, [], items[0]!, items.slice(1), context);
  const draft: Draft = { ...draftFrom(route.reading), ...(label ? { links: label } : {}) };
  const auto = await rememberedLinks(draft, known);
  if (auto) draft.links = { ...auto, ...draft.links };
  const past = route.reading.category.kind === "none" || route.reading.account.kind !== "one" ? await recalled(draft.description, context, draft.amount) : null;
  if (route.reading.category.kind === "none") draft.category = past?.category ?? null;
  const guessed = route.reading.category.kind === "none" && !draft.category ? (past?.guessed ?? null) : null;
  const remembered = { category: route.reading.category.kind === "none" && draft.category !== null, ...(guessed ? { guess: guessed.probability } : {}) };
  trace.steps = scored(remembered);
  trace.confidence = sumOf(trace.steps);
  // an amount with no category the dictionary or the past knows: the model may suggest one, asked first, never saved
  let triedModel = false;
  if (route.reading.category.kind === "none" && !draft.category && !route.reading.guess?.category && !guessed) {
    triedModel = true;
    const reply = await modelReply(user, message, context, "category_none", route.reading, hooks, previous);
    if (reply) return reply;
  }
  // anything else the dictionary is not sure of (under CONFIDENCE_MIN): the model reads it too; the member still decides
  // with no amount the model has nothing to add: it reads only what was typed, so the amount is simply asked
  if (!triedModel && route.reading.amount.kind === "one" && trace.confidence < CONFIDENCE_MIN) {
    const reply = await modelReply(user, message, context, "partial_route", route.reading, hooks, previous);
    if (reply) return reply;
  }
  // two accounts or two categories read from the text: they are the options, not the whole list
  const reading = route.reading;
  const hint = {
    account: reading.account.kind === "many" ? reading.account.values : null,
    category: reading.category.kind === "many" ? reading.category.values : null,
  };
  // a mistyped word's meaning, or the account used last time for the same words, is offered first; still a tap
  for (const field of ["account", "category"] as const) {
    const first = reading.guess?.[field] ?? (field === "account" ? past?.account : guessed?.category);
    if (draft[field] || hint[field] || !first) continue;
    const options = await fallbackOptions(user, field, context);
    // the next best guesses come before what the household merely uses most
    const next = field === "category" && first.appId === guessed?.category.appId ? guessed.others : [];
    hint[field] = [first, ...next, ...options].filter((o, i, all) => all.findIndex((x) => x.appId === o.appId) === i).slice(0, TOP);
  }
  return continueDraft(user, draft, context, hint);
}

/** Not an entry and no route: a model may still answer in its own words, from the read tools alone (assistant.answer.ts). */
async function modelAnswer(message: string, context: ReaderContext, reason: FallbackReason, hooks?: FallbackHooks, previous?: string[]): Promise<BotReply | null> {
  if (!hooks?.model) return null;
  const markdown = await answerWithModel(hooks.model, message, context.today.toISOString().slice(0, 10), reason, hooks.note, previous, context.categories.filter((c) => c.active).map((c) => c.fullName));
  return markdown ? { kind: "text", markdown } : null;
}

/**
 * The model fallback for one message. It reads, and the member decides: the category is asked with the model's guess
 * on top (one tap to accept), so a model-read entry never saves by itself. Null when the model is off,
 * failed or found no transaction, and the caller answers as it would without a model.
 */
async function modelReply(user: CurrentUser, message: string, context: ReaderContext, reason: "no_route" | "category_none" | "partial_route", base: Reading | undefined, hooks?: FallbackHooks, previous?: string[]): Promise<BotReply | null> {
  if (!hooks?.model) return null;
  const attempt = await readWithModel(hooks.model, message, context, reason, base, previous);
  hooks.note(attempt);
  if (!attempt.result) return null;
  const { draft, suggestedCategory } = attempt.result;
  // the category came from the model (the dictionary had none), so it is always asked, guess first; the rest is asked after as usual
  const options = await fallbackOptions(user, "category", context);
  const listed = suggestedCategory ? [suggestedCategory, ...options.filter((o) => o.appId !== suggestedCategory.appId)].slice(0, TOP) : options;
  return { kind: "ask", field: "category", draft: { ...draft, category: null }, options: listed };
}

/** Saves a complete draft, or asks for the first thing it lacks. */
export async function continueDraft(
  user: CurrentUser,
  draft: Draft,
  context?: ReaderContext,
  hint: { account: Named[] | null; category: Named[] | null; toAccount?: Named[] | null } = { account: null, category: null },
): Promise<BotReply> {
  const gap = nextGap(draft);
  if (gap === null) return saveDraft(user, draft);
  if (gap === "account" || gap === "category" || gap === "toAccount") {
    const other = gap === "account" ? draft.transfer?.to : gap === "toAccount" ? draft.account : null;
    const options = hint[gap] ?? (await fallbackOptions(user, gap === "category" ? "category" : "account", context, other?.appId));
    return { kind: "ask", field: gap, draft, options };
  }
  const amounts = gap !== "amount" ? [] : draft.small !== undefined ? [draft.small * 1000, draft.small] : draft.offer !== undefined ? [draft.offer] : [];
  return { kind: "ask", field: gap, draft, options: amounts.map((n) => ({ appId: String(n), name: `Rp ${n.toLocaleString("id-ID")}` })) };
}

/**
 * Fills a message of several items one gap at a time, in order, and saves them all in one write once every item is
 * complete. With one item this is continueDraft. Nothing is saved until the last gap is filled.
 */
export async function continueBatch(user: CurrentUser, done: Draft[], current: Draft, rest: Draft[], context?: ReaderContext): Promise<BotReply> {
  if (done.length === 0 && rest.length === 0) return continueDraft(user, current, context);
  const finished = [...done];
  const queue = [...rest];
  let item = current;
  for (;;) {
    const gap = nextGap(item);
    if (gap === null) {
      finished.push(item);
      if (queue.length === 0) break;
      item = queue.shift()!;
      continue;
    }
    const ask = await continueDraft(user, item, context);
    return ask.kind === "ask" ? { ...ask, done: finished, rest: queue } : ask;
  }
  return saveMany(user, finished);
}

async function saveMany(user: CurrentUser, drafts: Draft[]): Promise<BotReply> {
  const complete = drafts.filter((d) => d.amount !== null && d.date !== null && d.account && d.category);
  if (complete.length !== drafts.length) return { kind: "error", code: "incomplete" };
  const result = await createTransactions(
    complete.map((d) => ({ date: d.date!, person: personOf(user), categoryAppId: d.category!.appId, accountAppId: d.account!.appId, amount: d.amount!, description: d.description, ...linkIds(d.links) })),
  );
  if (!result.ok) return { kind: "error", code: result.error.code };
  const accounts = await listAccounts();
  return {
    kind: "savedMany",
    items: complete.map((d, i) => ({
      appId: result.data.appIds[i]!,
      amount: d.amount!,
      currency: accounts.find((a) => a.appId === d.account!.appId)?.currency ?? "IDR",
      date: d.date!,
      account: d.account!.name,
      category: d.category!.name,
      description: tidyDescription(d.description),
    })),
  };
}

/** With nothing read for an account or a category: the few the household uses most, never the whole list. */
async function fallbackOptions(user: CurrentUser, field: "account" | "category", context?: ReaderContext, except?: string): Promise<Named[]> {
  const ctx = context ?? (await readerContext(user));
  if (field === "account") {
    const { accounts } = await getLedger();
    const used = (appId: string) => accounts[appId]?.rowCount ?? 0;
    return ctx.accounts.filter((a) => a.active && a.appId !== except).sort((a, b) => used(b.appId) - used(a.appId)).slice(0, TOP).map((a) => ({ appId: a.appId, name: a.name }));
  }
  const [categories, ledger] = await Promise.all([listCategories(), getLedger()]);
  return mostUsed(categories, ledger.categoryUse, ["EXPENSE", "INCOME"], TOP).map((c) => ({ appId: c.appId, name: fullName(c, categories) }));
}

/** Both legs of a transfer, in the transfer categories the household uses most. One Undo takes both back. */
async function saveTransfer(user: CurrentUser, draft: Draft): Promise<BotReply> {
  const to = draft.transfer?.to;
  if (draft.amount === null || draft.date === null || !draft.account || !to) return { kind: "error", code: "incomplete" };
  const [accounts, categories, ledger] = await Promise.all([listAccounts(), listCategories(), getLedger()]);
  const source = accounts.find((a) => a.appId === draft.account!.appId);
  const target = accounts.find((a) => a.appId === to.appId);
  // two currencies need both real amounts: that is the form's job
  if (!source || !target || source.currency !== target.currency) return { kind: "error", code: "currencies" };
  const usual = (type: "TRANSFER_OUT" | "TRANSFER_IN") => mostUsed(categories, ledger.categoryUse, [type], 1)[0] ?? categories.find((c) => c.active && c.type === type && !isGroup(c, categories));
  const out = usual("TRANSFER_OUT");
  const into = usual("TRANSFER_IN");
  if (!out || !into) return { kind: "error", code: "no_transfer_category" };
  const result = await createTransfer({
    date: draft.date,
    person: personOf(user),
    outCategoryAppId: out.appId,
    inCategoryAppId: into.appId,
    from: [{ accountAppId: source.appId, amount: draft.amount }],
    to: [{ accountAppId: target.appId, amount: draft.amount }],
    description: draft.description,
  });
  if (!result.ok) return { kind: "error", code: result.error.code };
  const leg = (appId: string, account: string, category: string) => ({ appId, amount: draft.amount!, currency: source.currency, date: draft.date!, account, category, description: tidyDescription(draft.description) });
  return { kind: "savedMany", items: [leg(result.data.appIds[0]!, source.name, fullName(out, categories)), leg(result.data.appIds[1]!, target.name, fullName(into, categories))] };
}

async function saveDraft(user: CurrentUser, draft: Draft): Promise<BotReply> {
  if (draft.transfer) return saveTransfer(user, draft);
  if (draft.amount === null || draft.date === null || !draft.account || !draft.category) return { kind: "error", code: "incomplete" };
  const result = await createTransaction({
    date: draft.date,
    person: personOf(user),
    categoryAppId: draft.category.appId,
    accountAppId: draft.account.appId,
    amount: draft.amount,
    description: draft.description,
    ...linkIds(draft.links),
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
    description: tidyDescription(draft.description),
    ...(draft.links ? { links: draft.links } : {}),
  };
}

/** The member tapped an option of an `ask`: fill it in and go on. */
export async function chooseOption(user: CurrentUser, pending: { draft: Draft; done?: Draft[]; rest?: Draft[] }, field: "account" | "category" | "toAccount" | "amount", option: Named): Promise<BotReply> {
  const draft = withChoice(pending.draft, field, option);
  return continueBatch(user, pending.done ?? [], draft, shareAnswer(field, draft, pending.rest ?? []));
}


/** For each message: whether the dictionary reads it now (a phrase taught since is no longer a miss). */
export async function canRead(user: CurrentUser, messages: string[]): Promise<boolean[]> {
  const context = await readerContext(user);
  const links = await linkContext(context);
  return messages.map((message) => routeAll(message, context).length > 0 || payDraft(splitPay(message, links.bills.map((b) => b.name)), context, links) !== null);
}
