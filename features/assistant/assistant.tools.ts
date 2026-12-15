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
import { createTransaction, getLedger } from "@/features/transactions";
import { persons } from "@/lib/domain";
import { todayIn, toIsoDay } from "@/lib/dates";
import { balancesSummary, billsSummary, budgetSummary, matchName, spendingSummary, todosSummary, TOP, top, type CategoryMonth } from "./assistant.rules";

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
  run: (user: CurrentUser, input: z.infer<S>) => Promise<Reply>;
}

function define<S extends z.ZodType>(tool: AssistantTool<S>): AssistantTool<S> {
  return tool;
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** This month's spending per category in IDR, named, with each category's budget. */
async function monthByCategory(user: CurrentUser): Promise<CategoryMonth[]> {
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
  return spendingThisMonth(ledger.spending, budgetsFor(budgets, today), toIdr, today).map((r) => ({ name: named.get(r.categoryAppId) ?? "?", spent: r.spent, budget: r.budget }));
}

export const getBalances = define({
  name: "get_balances",
  description: "Balances of the active accounts and their total in IDR. Give `account` for one account.",
  writes: false,
  input: z.object({ account: z.string().trim().max(80).optional(), accounts: z.array(z.string().trim().max(80)).max(5).optional() }),
  async run(_user, { account, accounts }) {
    const all = await listAccountsWithBalances();
    // several named accounts ("cc" fits two): exactly those, each matched by name like a single one
    if (accounts && accounts.length > 0) {
      const chosen = accounts.map((name) => matchName(all.filter((a) => a.active), name));
      const items = chosen.flatMap((c) => (c.kind === "one" ? [c.item] : []));
      return items.length > 0 ? balancesSummary(items) : { error: "no_such_account", accounts: top(all.filter((a) => a.active).map((a) => a.name)).rows };
    }
    if (!account) return balancesSummary(all);
    const found = matchName(all.filter((a) => a.active), account);
    if (found.kind === "none") return { error: "no_such_account", accounts: top(all.filter((a) => a.active).map((a) => a.name)).rows };
    if (found.kind === "many") return { error: "several_accounts", accounts: top(found.items.map((a) => a.name)).rows };
    return balancesSummary([found.item]);
  },
});

export const getSpending = define({
  name: "get_spending",
  description: "This month's spending in IDR: the total and the largest categories. Give `category` for one category.",
  writes: false,
  input: z.object({ category: z.string().trim().max(80).optional() }),
  async run(user, { category }) {
    const rows = await monthByCategory(user);
    if (!category) return spendingSummary(rows);
    const found = matchName(rows, category);
    if (found.kind === "none") return { error: "no_such_category" };
    if (found.kind === "many") return { error: "several_categories", categories: top(found.items.map((r) => r.name)).rows };
    return spendingSummary([found.item]);
  },
});

export const getBudgetLeft = define({
  name: "get_budget_left",
  description: "This month's budgets: what each has left in IDR (below zero is over), most over first, and the sum.",
  writes: false,
  input: z.object({}),
  async run(user) {
    return budgetSummary(await monthByCategory(user));
  },
});

export const getBillsDue = define({
  name: "get_bills_due",
  description: "Recurring bills overdue or due within `days` days (default 7), soonest first.",
  writes: false,
  input: z.object({ days: z.number().int().min(1).max(60).default(7) }),
  async run(user, { days }) {
    const [bills, ledger] = await Promise.all([listRecurring(), getLedger()]);
    return billsSummary(billsDue(bills, ledger.payments, todayIn(user.timezone), days));
  },
});

export const getTodos = define({
  name: "get_todos",
  description: "Open to-dos, the soonest due first. `scope` mine (default) is the member's own and the shared ones; all is everyone's.",
  writes: false,
  input: z.object({ scope: z.enum(["mine", "all"]).default("mine") }),
  async run(user, { scope }) {
    const today = toIsoDay(todayIn(user.timezone));
    const open = sortTodos(filterTodos(filterTodos(await listTodos(), "open", user.person), scope === "mine" ? "mine" : "all", user.person));
    return todosSummary(open.map((t) => ({ title: t.title, assignee: t.assignee, dueDate: t.dueDate, overdue: isOverdue(t, today) })));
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

export const assistantTools = [getBalances, getSpending, getBudgetLeft, getBillsDue, getTodos, addTransaction, addTodo] as const;

export type AssistantToolName = (typeof assistantTools)[number]["name"];

/**
 * Runs a tool by name for the signed-in member. Bad input or a failed read comes back as `{ error }` for
 * the model to read; it never throws to the chat.
 */
export async function runAssistantTool(name: string, rawInput: unknown): Promise<Reply> {
  const user = await requireSession();
  const tool = assistantTools.find((t) => t.name === name);
  if (!tool) return { error: "unknown_tool" };
  const parsed = (tool.input as z.ZodType).safeParse(rawInput ?? {});
  if (!parsed.success) return { error: "bad_input", fields: parsed.error.issues.slice(0, TOP).map((i) => i.path.join(".")) };
  try {
    return await (tool.run as (u: CurrentUser, i: unknown) => Promise<Reply>)(user, parsed.data);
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
