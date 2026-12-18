import "server-only";
import { z } from "zod";
import { requireSession, type CurrentUser } from "@/features/auth";
import { listAccountsWithBalances } from "@/features/accounts";
import { listBudgets } from "@/features/budgets";
import { fullName, listCategories, pickable } from "@/features/categories";
import { billsDue, budgetsFor, spendingThisMonth } from "@/features/dashboard";
import { getRates } from "@/features/exchange-rates";
import { listRecurring } from "@/features/recurring";
import { filterTodos, isOverdue, listTodos, saveTodo, sortTodos } from "@/features/todos";
import { allTransactionRows, createTransaction, getLedger, summarize } from "@/features/transactions";
import { persons } from "@/lib/domain";
import { todayIn, toIsoDay } from "@/lib/dates";
import { isWholeMonth, type Period } from "./assistant.period";
import { balancesSummary, billsSummary, budgetSummary, cashflowSummary, compareSummary, entriesSummary, matchName, passesEntryFilter, spendingSummary, todosSummary, TOP, top, type CategoryMonth } from "./assistant.rules";

// The tools the assistant may call (C1, Q112). Each one runs as the signed-in member through the same
// queries and actions the screens use, and returns a compact summary (Q119), never a raw list. The model
// providers and the save rule come later (C2, C3): a write tool here only resolves names and saves what it
// is told, and says plainly when a name is unknown or fits several rows, so nothing is guessed.

type Reply = Record<string, unknown>;

interface AssistantTool<S extends z.ZodType> {
  name: string;
  description: string;
  /** True when it changes data (C3 decides when a write may go ahead without asking). */
  writes: boolean;
  input: S;
  /** `rows`: how many rows a list keeps (TOP for a model or MCP, KEPT for the in-app chat). */
  run: (user: CurrentUser, input: z.infer<S>, rows: number) => Promise<Reply>;
}

function define<S extends z.ZodType>(tool: AssistantTool<S>): AssistantTool<S> {
  return tool;
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** This month's spending per category in IDR, named, with each category's budget. */
const periodShape = { from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() };

async function monthByCategory(user: CurrentUser, only?: Set<string>, period?: Period): Promise<CategoryMonth[]> {
  const [categories, accounts, ledger, rates, budgets] = await Promise.all([listCategories(), listAccountsWithBalances(), getLedger(), getRates(), listBudgets()]);
  const today = todayIn(user.timezone);
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
  const toIdr = (accountAppId: string, amount: number) => {
    const currency = currencyOf.get(accountAppId) ?? "IDR";
    if (currency === "IDR") return amount;
    const rate = rates[currency];
    return rate === undefined ? null : amount * rate;
  };
  const named = new Map(categories.map((c) => [c.appId, fullName(c, categories)]));
  // a whole month is already summed; days, weeks and years are summed from their rows the same way
  const day = period ? new Date(`${period.from}T00:00:00Z`) : today;
  const month = day.toISOString().slice(0, 7);
  let byCategory = ledger.spending[month] ?? {};
  if (period && !isWholeMonth(period)) {
    const types = new Map(categories.map((c) => [c.appId, c]));
    const rows = (await allTransactionRows()).filter((r) => toIsoDay(r.date) >= period.from && toIsoDay(r.date) <= period.to);
    const summed = summarize(rows, (id) => types.get(id)?.type, (id) => types.get(id)?.inWealth, (id) => types.get(id)?.inReports).spending;
    byCategory = {};
    for (const part of Object.values(summed)) {
      for (const [id, byAccount] of Object.entries(part)) {
        for (const [account, amount] of Object.entries(byAccount)) (byCategory[id] ??= {})[account] = (byCategory[id]?.[account] ?? 0) + amount;
      }
    }
  }
  // one account's spending: the other accounts' amounts are left out, and budgets are not split by account
  if (only) byCategory = Object.fromEntries(Object.entries(byCategory).map(([id, byAccount]) => [id, Object.fromEntries(Object.entries(byAccount).filter(([a]) => only.has(a)))]));
  // budgets are monthly: a part of a month has none
  const limits = only || (period && !isWholeMonth(period)) ? new Map<string, number>() : budgetsFor(budgets, day);
  return spendingThisMonth({ [month]: byCategory }, limits, toIdr, day).map((r) => ({ name: named.get(r.categoryAppId) ?? "?", spent: r.spent, budget: r.budget }));
}

/** The rows of one category, or of a group's children, by the name the question used. */
function ofCategory(rows: CategoryMonth[], category: string): { rows: CategoryMonth[]; name: string } | { error: string; categories?: string[] } {
  const under = rows.filter((r) => r.name === category || r.name.startsWith(`${category} › `));
  if (under.length > 0) return { rows: under, name: category };
  const found = matchName(rows, category);
  if (found.kind === "one") return { rows: [found.item], name: found.item.name };
  return found.kind === "none" ? { error: "no_such_category" } : { error: "several_categories", categories: top(found.items.map((r) => r.name)).rows };
}

export const getBalances = define({
  name: "get_balances",
  description: "Balances of the active accounts and their total in IDR. Give `account` for one account.",
  writes: false,
  input: z.object({ account: z.string().trim().max(80).optional(), accounts: z.array(z.string().trim().max(80)).max(5).optional() }),
  async run(_user, { account, accounts }, limit) {
    const all = await listAccountsWithBalances();
    // several named accounts ("cc" fits two): exactly those, each matched by name like a single one
    if (accounts && accounts.length > 0) {
      const chosen = accounts.map((name) => matchName(all.filter((a) => a.active), name));
      const items = chosen.flatMap((c) => (c.kind === "one" ? [c.item] : []));
      return items.length > 0 ? balancesSummary(items, limit) : { error: "no_such_account", accounts: top(all.filter((a) => a.active).map((a) => a.name)).rows };
    }
    if (!account) return balancesSummary(all, limit);
    const found = matchName(all.filter((a) => a.active), account);
    if (found.kind === "none") return { error: "no_such_account", accounts: top(all.filter((a) => a.active).map((a) => a.name)).rows };
    if (found.kind === "many") return { error: "several_accounts", accounts: top(found.items.map((a) => a.name)).rows };
    return balancesSummary([found.item]);
  },
});

export const getSpending = define({
  name: "get_spending",
  description: "This month's spending in IDR: the total and the largest categories. Give `category` for one category, `accounts` for what was paid from those accounts.",
  writes: false,
  input: z.object({ category: z.string().trim().max(80).optional(), accounts: z.array(z.string().trim().max(80)).max(5).optional(), ...periodShape }),
  async run(user, { category, accounts, from, to }, limit) {
    const period = from && to ? { from, to } : undefined;
    let only: Set<string> | undefined;
    let label: string | undefined;
    if (accounts && accounts.length > 0) {
      const active = (await listAccountsWithBalances()).filter((a) => a.active);
      const chosen = accounts.flatMap((name) => {
        const match = matchName(active, name);
        return match.kind === "one" ? [match.item] : [];
      });
      if (chosen.length === 0) return { error: "no_such_account", accounts: top(active.map((a) => a.name)).rows };
      only = new Set(chosen.map((a) => a.appId));
      label = chosen.map((a) => a.name).join(", ");
    }
    const rows = await monthByCategory(user, only, period);
    const scope = { ...(label ? { account: label } : {}), ...(period ? { period } : {}) };
    // spendingSummary leaves out what was not spent
    if (!category) return { ...spendingSummary(rows, limit), ...scope };
    const chosen = ofCategory(rows, category);
    return "error" in chosen ? chosen : { ...spendingSummary(chosen.rows, limit), ...scope, category: chosen.name };
  },
});

export const recentTransactions = define({
  name: "recent_transactions",
  description: "The latest entries of the last 31 days (or between `from` and `to`), newest first. Give `category` (a group includes its children) or `account` to narrow them, `min_amount` or `max_amount` (in the account's own currency, e.g. every entry over 200000), and `kind` (income or expense). Income entries come marked `income: true`.",
  writes: false,
  input: z.object({
    category: z.string().trim().max(80).optional(),
    account: z.string().trim().max(80).optional(),
    min_amount: z.number().nonnegative().optional(),
    max_amount: z.number().nonnegative().optional(),
    kind: z.enum(["income", "expense"]).optional(),
    ...periodShape,
  }),
  async run(user, { category, account, min_amount: min, max_amount: max, kind, from: start, to: end }, limit) {
    const period = start && end ? { from: start, to: end } : undefined;
    const [rows, categories, accounts] = await Promise.all([allTransactionRows(), listCategories(), listAccountsWithBalances()]);
    const named = categories.map((c) => ({ appId: c.appId, name: fullName(c, categories) }));
    let ids: Set<string> | null = null;
    if (category) {
      const found = matchName(named, category);
      if (found.kind === "none") return { error: "no_such_category" };
      if (found.kind === "many") return { error: "several_categories", categories: top(found.items.map((c) => c.name)).rows };
      ids = new Set([found.item.appId, ...categories.filter((c) => c.parentAppId === found.item.appId).map((c) => c.appId)]);
    }
    let from: string | null = null;
    if (account) {
      const found = matchName(accounts.filter((a) => a.active), account);
      if (found.kind !== "one") return { error: found.kind === "none" ? "no_such_account" : "several_accounts" };
      from = found.item.appId;
    }
    const since = new Date(todayIn(user.timezone).getTime() - 31 * 86_400_000);
    const nameOf = new Map(named.map((c) => [c.appId, c.name]));
    const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
    const incomeIds = new Set(categories.filter((c) => c.type === "INCOME").map((c) => c.appId));
    const summary = entriesSummary(
      rows
        .filter((r) => (period ? toIsoDay(r.date) >= period.from && toIsoDay(r.date) <= period.to : r.date >= since) && (!ids || ids.has(r.category_app_id)) && (!from || r.account_app_id === from))
        .map((r) => ({ date: toIsoDay(r.date), description: r.description ?? "", category: nameOf.get(r.category_app_id) ?? "?", amount: r.amount, currency: currencyOf.get(r.account_app_id) ?? "IDR", ...(incomeIds.has(r.category_app_id) ? { income: true } : {}) }))
        .filter((e) => passesEntryFilter({ amount: e.amount, income: e.income === true }, { min, max, kind })),
      limit,
    );
    return { ...summary, ...(period ? { period } : {}) };
  },
});

const periodOf = z.object({ from: day, to: day });

export const compareSpending = define({
  name: "compare_spending",
  description: "Two periods of spending side by side, in IDR: each total, the change, and the categories that moved most (this month against last month, this year against last year). Give `first` and `second`, each with `from` and `to` (yyyy-MM-dd); `second` is the later one. Give `category` to compare one category or a group.",
  writes: false,
  input: z.object({ first: periodOf, second: periodOf, category: z.string().trim().max(80).optional() }),
  async run(user, { first, second, category }, limit) {
    const [a, b] = await Promise.all([monthByCategory(user, undefined, first), monthByCategory(user, undefined, second)]);
    if (!category) return { first, second, ...compareSummary(a, b, limit) };
    const left = ofCategory(a, category);
    const right = ofCategory(b, category);
    if ("error" in left) return left;
    if ("error" in right) return right;
    return { first, second, category: left.name, ...compareSummary(left.rows, right.rows, limit) };
  },
});

export const getCashflow = define({
  name: "get_cashflow",
  description: "Income against spending month by month in IDR, for the last `months` months (default 6, at most 12, the current month included): what was left each month, the average left, and the months that spent more than came in. Transfers and opening balances are left out.",
  writes: false,
  input: z.object({ months: z.number().int().min(1).max(12).optional() }),
  async run(user, { months = 6 }, limit) {
    const [accounts, ledger, rates] = await Promise.all([listAccountsWithBalances(), getLedger(), getRates()]);
    const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
    const toIdr = (accountAppId: string, amount: number) => {
      const currency = currencyOf.get(accountAppId) ?? "IDR";
      if (currency === "IDR") return amount;
      const rate = rates[currency];
      return rate === undefined ? 0 : amount * rate;
    };
    const today = todayIn(user.timezone);
    const keys = Array.from({ length: months }, (_, i) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (months - 1 - i), 1)).toISOString().slice(0, 7));
    const flow = keys.map((month) => {
      const sums = Object.entries(ledger.months[month] ?? {});
      return { month, incomeIdr: sums.reduce((t, [id, v]) => t + toIdr(id, v.income), 0), spentIdr: sums.reduce((t, [id, v]) => t + toIdr(id, v.expense), 0) };
    });
    return cashflowSummary(flow, Math.max(limit, months));
  },
});

export const getBudgetLeft = define({
  name: "get_budget_left",
  description: "This month's budgets (or a whole month's, with `from` and `to`): what each has left in IDR (below zero is over), most over first, and the sum. Give `category` for one category or a group.",
  writes: false,
  input: z.object({ category: z.string().trim().max(80).optional(), ...periodShape }),
  async run(user, { category, from, to }, limit) {
    const period = from && to && isWholeMonth({ from, to }) ? { from, to } : undefined;
    const rows = await monthByCategory(user, undefined, period);
    const scope = period ? { period } : {};
    if (!category) return { ...budgetSummary(rows, limit), ...scope };
    const chosen = ofCategory(rows, category);
    return "error" in chosen ? chosen : { ...budgetSummary(chosen.rows, limit), ...scope, category: chosen.name };
  },
});

export const getBillsDue = define({
  name: "get_bills_due",
  description: "Recurring bills overdue or due within `days` days (default 7), soonest first.",
  writes: false,
  input: z.object({ days: z.number().int().min(1).max(60).default(7) }),
  async run(user, { days }, limit) {
    const [bills, ledger] = await Promise.all([listRecurring(), getLedger()]);
    return billsSummary(billsDue(bills, ledger.payments, todayIn(user.timezone), days), limit);
  },
});

export const getTodos = define({
  name: "get_todos",
  description: "Open to-dos, the soonest due first. `scope` mine (default) is the member's own and the shared ones; all is everyone's.",
  writes: false,
  input: z.object({ scope: z.enum(["mine", "all"]).default("mine") }),
  async run(user, { scope }, limit) {
    const today = toIsoDay(todayIn(user.timezone));
    const open = sortTodos(filterTodos(filterTodos(await listTodos(), "open", user.person), scope === "mine" ? "mine" : "all", user.person));
    return todosSummary(open.map((t) => ({ title: t.title, assignee: t.assignee, dueDate: t.dueDate, overdue: isOverdue(t, today) })), limit);
  },
});

export const addTransaction = define({
  name: "add_transaction",
  description:
    "Save one transaction as the member. `account` and `category` are names; `amount` is positive, in the account's currency; the category decides income or expense. `date` is yyyy-MM-dd (default today). Says what is unknown or unclear instead of guessing.",
  writes: true,
  input: z.object({
    account: z.string().trim().min(1).max(80),
    category: z.string().trim().min(1).max(80),
    amount: z.number().positive(),
    description: z.string().trim().max(200).default(""),
    date: day.optional(),
  }),
  async run(user, input) {
    const [accounts, categories] = await Promise.all([listAccountsWithBalances(), listCategories()]);
    const account = matchName(accounts.filter((a) => a.active), input.account);
    // plain income and expense only: transfers and office rows are not for a chat to write
    const usable = pickable(categories, ["EXPENSE", "INCOME"]);
    // the member may say "Fuel" for "Transport › Fuel": the full name first, then the plain one
    const category = matchName(usable.map((c) => ({ ...c, name: fullName(c, categories) })), input.category);
    const plain = category.kind === "one" ? category : matchName(usable, input.category);
    if (account.kind !== "one") return { status: "needs_input", field: "account", reason: account.kind, options: top(account.kind === "many" ? account.items.map((a) => a.name) : accounts.filter((a) => a.active).map((a) => a.name)).rows };
    if (plain.kind !== "one") return { status: "needs_input", field: "category", reason: plain.kind, options: top(plain.kind === "many" ? plain.items.map((c) => c.name) : usable.map((c) => c.name)).rows };
    const date = input.date ?? toIsoDay(todayIn(user.timezone));
    const result = await createTransaction({
      date,
      person: user.person && persons.includes(user.person) ? user.person : "Bersama",
      categoryAppId: plain.item.appId,
      accountAppId: account.item.appId,
      amount: input.amount,
      description: input.description,
    });
    if (!result.ok) return { status: "error", code: result.error.code };
    return { status: "saved", appId: result.data.appIds[0], account: account.item.name, category: plain.item.name, amount: input.amount, currency: account.item.currency, date };
  },
});

export const addTodo = define({
  name: "add_todo",
  description: "Add a to-do. `assignee` is Suami, Istri, Bersama or Kids (default: the member's own person, else Bersama). `dueDate` is yyyy-MM-dd.",
  writes: true,
  input: z.object({
    title: z.string().trim().min(1).max(200),
    assignee: z.enum(persons).optional(),
    dueDate: day.optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
  async run(user, input) {
    const assignee = input.assignee ?? (user.person && persons.includes(user.person) ? user.person : "Bersama");
    const result = await saveTodo(null, { title: input.title, notes: input.notes ?? null, assignee, dueDate: input.dueDate ?? null });
    if (!result.ok) return { status: "error", code: result.error.code };
    return { status: "saved", appId: result.data.appId, title: input.title, assignee, dueDate: input.dueDate ?? null };
  },
});

export const assistantTools = [getBalances, getSpending, recentTransactions, compareSpending, getCashflow, getBudgetLeft, getBillsDue, getTodos, addTransaction, addTodo] as const;

export type AssistantToolName = (typeof assistantTools)[number]["name"];

/**
 * Runs a tool by name for the signed-in member. A list keeps `rows` rows (TOP unless the in-app chat asks for KEPT). Bad input or a failed read comes back as `{ error }` for
 * the model to read; it never throws to the chat.
 */
export async function runAssistantTool(name: string, rawInput: unknown, rows = TOP): Promise<Reply> {
  const user = await requireSession();
  const tool = assistantTools.find((t) => t.name === name);
  if (!tool) return { error: "unknown_tool" };
  const parsed = (tool.input as z.ZodType).safeParse(rawInput ?? {});
  if (!parsed.success) return { error: "bad_input", fields: parsed.error.issues.slice(0, TOP).map((i) => i.path.join(".")) };
  try {
    return await (tool.run as (u: CurrentUser, i: unknown, r: number) => Promise<Reply>)(user, parsed.data, rows);
  } catch {
    return { error: "failed" };
  }
}

/**
 * The read tools as a plain list, in the shape every tool door shares: a name, a description and a JSON Schema for
 * the input. A model's function calling and an MCP server's `tools/list` are both thin layers over this list and over
 * `runAssistantTool`, so a new door adds no tool logic. Write tools are left out on purpose: a door that can write
 * goes through the draft and save rule (assistant.draft.ts), never straight to `addTransaction`.
 */
export function toolCatalog(): { name: string; description: string; inputSchema: object }[] {
  return assistantTools
    .filter((tool) => !tool.writes)
    .map((tool) => {
      const inputSchema = { ...(z.toJSONSchema(tool.input as z.ZodType) as Record<string, unknown>) };
      delete inputSchema.$schema;
      return { name: tool.name, description: tool.description, inputSchema };
    });
}
