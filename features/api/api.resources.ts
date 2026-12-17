import "server-only";
import { z } from "zod";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { appIdSchema } from "@/lib/id";
import { accountInputSchema, listAccountsWithBalances, saveAccount, setAccountActive, type AccountWithBalance } from "@/features/accounts";
import {
  analyticsAccountInputSchema,
  listAnalyticsAccounts,
  saveAnalyticsAccount,
  setAnalyticsAccountActive,
} from "@/features/analytics-accounts";
import { budgetInputSchema, deleteBudget, listBudgets, saveBudget } from "@/features/budgets";
import { categoryInputSchema, isCategoryIcon, listCategories, saveCategory, setCategoryActive } from "@/features/categories";
import { debtInputSchema, deleteDebt, listDebts, saveDebt } from "@/features/debts";
import { deleteExchangeRate, exchangeRateInputSchema, listExchangeRates, saveExchangeRate } from "@/features/exchange-rates";
import { deleteRecurring, listRecurring, recurringInputSchema, saveRecurring } from "@/features/recurring";
import { syncNow } from "@/features/sync";
import {
  createSplit,
  createTransaction,
  createTransactions,
  createTransfer,
  deleteTransaction,
  deleteTransactions,
  findGroupRows,
  findRowsOfGroups,
  findTransactionRows,
  fromRead,
  getTransaction,
  listTransactions,
  splitInputSchema,
  transactionFilterSchema,
  transactionInputSchema,
  transferInputSchema,
  updateSplit,
  updateTransaction,
  updateTransactions,
  updateTransfer,
  type Transaction,
} from "@/features/transactions";
import { householdResources } from "./api.household";
import { listResource, type FilterDoc, type Resource } from "./api.resource";
import { listParam, merged, numberParam } from "./api.rules";

// Every resource of the REST API (docs/18-REST-API.md §4). Members read and write the household's money,
// as on the screens; exchange rates are changed and the sync is started by Admins and Developers.

const isAppId = (id: string) => appIdSchema.safeParse(id).success;
const notFound = (what: string) => fail("NOT_FOUND", `${what} not found`);

/* ------------------------------ transactions ------------------------------ */

const transactionFilters: FilterDoc[] = [
  { name: "from", type: "date", description: "On or after this day, yyyy-MM-dd." },
  { name: "to", type: "date", description: "On or before this day, yyyy-MM-dd." },
  { name: "category", type: "list", description: "Category appIds, comma separated: rows with any of them." },
  { name: "account", type: "list", description: "Account appIds: rows on any of them." },
  { name: "person", type: "list", description: "Persons: Suami, Istri, Kids, Bersama." },
  { name: "notCategory", type: "list", description: "Rows with none of these categories." },
  { name: "notAccount", type: "list", description: "Rows on none of these accounts." },
  { name: "notPerson", type: "list", description: "Rows of none of these persons." },
  { name: "q", type: "string", description: "Text in the description, category or account name." },
  { name: "min", type: "number", description: "Amount at least this, in the account currency." },
  { name: "max", type: "number", description: "Amount at most this." },
];

/** The list filters from a query string, checked by the same schema as the screen's filters. */
export function transactionFilterOf(query: URLSearchParams) {
  return transactionFilterSchema.safeParse({
    from: query.get("from") ?? undefined,
    to: query.get("to") ?? undefined,
    categoryAppIds: listParam(query, "category"),
    accountAppIds: listParam(query, "account"),
    persons: listParam(query, "person"),
    notCategoryAppIds: listParam(query, "notCategory"),
    notAccountAppIds: listParam(query, "notAccount"),
    notPersons: listParam(query, "notPerson"),
    text: query.get("q") ?? undefined,
    minAmount: numberParam(query, "min"),
    maxAmount: numberParam(query, "max"),
  });
}

/** What `updateTransaction` takes, from a row as the list gives it. */
const transactionInput = (t: Transaction) => ({
  date: t.date,
  person: t.person,
  categoryAppId: t.categoryAppId,
  accountAppId: t.accountAppId,
  amount: t.amount,
  description: t.description,
  recurringAppId: t.recurringAppId,
  debtAppId: t.debtAppId,
  analyticsAccountAppId: t.analyticsAccountAppId,
});

const transactions: Resource = {
  name: "transactions",
  summary: "Income and expense rows, and the legs of transfers and splits.",
  read: "member",
  write: "member",
  input: transactionInputSchema,
  filters: transactionFilters,
  notes: [
    "Newest first. A bulk create (an array) is all or none: a bad row fails the request with its `details.index`.",
    "DELETE of a transfer or split leg deletes the whole transfer or split. Rows made by a fuel or maintenance log answer LINKED: change them in fuel-logs or maintenance-logs.",
    "PATCH changes one row; a transfer or split leg is changed alone. To change a transfer or split as a whole, PUT /transfers/{groupId} or /splits/{groupId}.",
  ],
  async list(query, limit, cursor) {
    const filter = transactionFilterOf(query);
    if (!filter.success) return validationFailed(filter.error);
    try {
      const page = await listTransactions(filter.data, cursor, limit);
      return ok({ items: page.rows, cursor: page.cursor });
    } catch (error) {
      return storageFailed("api.transactions.list", error);
    }
  },
  async get(id) {
    if (!isAppId(id)) return notFound("Transaction");
    const row = await getTransaction(id);
    return row ? ok(row) : notFound("Transaction");
  },
  create: (item) => createTransaction(item as never),
  createMany: (items) => createTransactions(items as never),
  async update(id, patch) {
    if (!isAppId(id)) return notFound("Transaction");
    const row = await getTransaction(id);
    if (!row) return notFound("Transaction");
    const next = merged(transactionInput(row), patch);
    if ("error" in next) return fail("VALIDATION", next.error);
    return updateTransaction(id, next.value as never, row.date);
  },
  // one read of the rows, then one write for every item that passes (was a read and a write per item)
  async updateMany(items) {
    const ids = items.map((item) => item.appId).filter(isAppId);
    const rows = new Map((await findTransactionRows(ids)).map((row) => [row.id, fromRead(row)]));
    const merges = items.map((item) => {
      const row = isAppId(item.appId) ? rows.get(item.appId) : undefined;
      return row ? merged(transactionInput(row), item.patch) : null;
    });
    const results: (ActionResult<unknown> | null)[] = merges.map((next) =>
      next === null ? notFound("Transaction") : "error" in next ? fail("VALIDATION", next.error) : null,
    );
    const todo = items.flatMap((item, index) => {
      const next = merges[index];
      return results[index] === null && next && !("error" in next) ? [{ index, appId: item.appId, input: next.value }] : [];
    });
    if (todo.length) {
      const saved = await updateTransactions(todo.map(({ appId, input }) => ({ appId, input })));
      // one result per item; a request refused as a whole answers every item with it
      todo.forEach((t, i) => (results[t.index] = saved[i] ?? saved[0]!));
    }
    return results as ActionResult<unknown>[];
  },
  remove: (id) => (isAppId(id) ? deleteTransaction(id) : Promise.resolve(notFound("Transaction"))),
  // the action finds each row by its id in one read of every year; the date it takes is not needed then
  removeMany: (ids) => deleteTransactions(ids.map((appId) => ({ appId, date: new Date(0) }))),
};

/* ------------------------------ transfers and splits ------------------------------ */

async function group(id: string, what: string): Promise<ActionResult<{ groupId: string; rows: Transaction[] }>> {
  if (!isAppId(id)) return notFound(what);
  try {
    const rows = (await findGroupRows(id)).map(fromRead);
    return rows.length ? ok({ groupId: id, rows }) : notFound(what);
  } catch (error) {
    return storageFailed("api.group", error);
  }
}

/**
 * Removes many transfers or splits: their rows in one read, then one delete (was a read and a delete per
 * group). An id that names no group is reported as skipped, like a bulk delete of transactions.
 */
async function removeGroups(ids: string[], what: string): Promise<ActionResult<unknown>> {
  const groupIds = ids.filter(isAppId);
  if (groupIds.length === 0) return notFound(what);
  try {
    const legs = await findRowsOfGroups(groupIds);
    const first = new Map<string, string>();
    for (const row of legs) if (!first.has(row.group_id!)) first.set(row.group_id!, row.id);
    const deleted = first.size ? await deleteTransactions([...first.values()].map((appId) => ({ appId, date: new Date(0) }))) : ok({ appIds: [], skipped: 0 });
    return deleted.ok ? ok({ ...deleted.data, skipped: deleted.data.skipped + ids.length - first.size }) : deleted;
  } catch (error) {
    return storageFailed("api.groups.delete", error);
  }
}

/** Removes a whole transfer or split: deleting any leg takes the group. */
async function removeGroup(id: string, what: string) {
  const found = await group(id, what);
  return found.ok ? deleteTransaction(found.data.rows[0]!.appId) : found;
}

const transfers: Resource = {
  name: "transfers",
  summary: "Money moved between accounts, with optional fees: one group of rows.",
  read: "member",
  write: "member",
  input: transferInputSchema,
  notes: [
    "GET, PUT and DELETE take the transfer's groupId (the `groupId` of its rows in /transactions).",
    "In one currency both sides add up to the same amount; two currencies go one account to one, each with its real amount.",
    "PUT sends the whole transfer again; give each existing row's `appId` in its line to keep it.",
  ],
  get: (id) => group(id, "Transfer"),
  create: (item) => createTransfer(item as never),
  replace: (id, body) => (isAppId(id) ? updateTransfer(id, body as never) : Promise.resolve(notFound("Transfer"))),
  remove: (id) => removeGroup(id, "Transfer"),
  removeMany: (ids) => removeGroups(ids, "Transfer"),
};

const splits: Resource = {
  name: "splits",
  summary: "One purchase split over several categories or accounts: one group of rows.",
  read: "member",
  write: "member",
  input: splitInputSchema,
  notes: ["GET, PUT and DELETE take the split's groupId. PUT sends the whole split again; give each existing line's `appId` to keep it."],
  get: (id) => group(id, "Split"),
  create: (item) => createSplit(item as never),
  replace: (id, body) => (isAppId(id) ? updateSplit(id, body as never) : Promise.resolve(notFound("Split"))),
  remove: (id) => removeGroup(id, "Split"),
  removeMany: (ids) => removeGroups(ids, "Split"),
};

/* ------------------------------ lists ------------------------------ */

const activeFilter: FilterDoc = { name: "active", type: "boolean", description: "true or false: only active or only inactive items." };

function byActive<T extends { active: boolean | null }>(items: T[], query: URLSearchParams): T[] | { error: string } {
  const active = query.get("active");
  if (active === null) return items;
  if (active !== "true" && active !== "false") return { error: "active must be true or false." };
  return items.filter((item) => item.active === (active === "true"));
}

const accountInput = (a: AccountWithBalance) => ({
  name: a.name,
  currency: a.currency,
  type: a.type,
  person: a.person,
  creditLimit: a.creditLimit,
  statementDay: a.statementDay,
  dueDay: a.dueDay,
  target: a.target,
  remarks: a.remarks,
  logo: a.logo,
  color: a.color,
});

const accounts = listResource({
  name: "accounts",
  summary: "Bank accounts, cards, cash and savings, with their balances.",
  what: "Account",
  read: "member",
  write: "member",
  input: accountInputSchema,
  notes: [
    "An account is never deleted: PATCH `active: false` instead, so old rows keep it.",
    "`openingBalance` and `openingDate` work on create only: they add an Opening Balance row.",
    "The currency is fixed once the account has rows.",
  ],
  all: listAccountsWithBalances,
  filter: byActive,
  filters: [activeFilter],
  toInput: accountInput,
  save: saveAccount,
  setActive: setAccountActive,
});

const categories = listResource({
  name: "categories",
  summary: "What each transaction is for, with the keywords that suggest it.",
  what: "Category",
  read: "member",
  write: "member",
  input: categoryInputSchema,
  notes: [
    "A category is never deleted, only archived: PATCH `active: false` (owner, 2026-12-07). Old entries, bills and budgets keep it.",
    "The categories the app relies on (transfers, opening balance, adjustments, loans, office, fuel) keep their name and type and cannot be archived.",
    "`parentAppId` puts a category under a group of its type (two levels only). A group is not picked for entries: its children are. Archive a group after its children.",
    "`remarks` says what the category is for: read it to pick the right one.",
    "`icon` is one of a fixed set of icon names (the schema lists them); null shows the default for the name.",
  ],
  all: listCategories,
  filter: byActive,
  filters: [activeFilter],
  toInput: (c) => ({ name: c.name, type: c.type, inReports: c.inReports, inWealth: c.inWealth, parentAppId: c.parentAppId, remarks: c.remarks, icon: isCategoryIcon(c.icon) ? c.icon : null, keywords: c.keywords }),
  save: saveCategory,
  setActive: setCategoryActive,
});

const analyticsAccounts = listResource({
  name: "analytics-accounts",
  summary: "Events and projects to tag transactions with, such as a trip.",
  what: "Analytics account",
  read: "member",
  write: "member",
  input: analyticsAccountInputSchema,
  notes: ["Not deleted: PATCH `active: false` instead."],
  all: listAnalyticsAccounts,
  filter: byActive,
  filters: [activeFilter],
  toInput: (a) => ({ name: a.name, budgetIdr: a.budgetIdr, startDate: a.startDate, endDate: a.endDate, remarks: a.remarks }),
  save: saveAnalyticsAccount,
  setActive: setAnalyticsAccountActive,
});

const budgets = listResource({
  name: "budgets",
  summary: "A monthly amount in IDR per category, from a start date to an optional end date.",
  what: "Budget",
  read: "member",
  write: "member",
  input: budgetInputSchema,
  all: listBudgets,
  toInput: (b) => ({ categoryAppId: b.categoryAppId, amountIdr: b.amountIdr, startDate: b.startDate, endDate: b.endDate }),
  save: saveBudget,
  remove: deleteBudget,
});

const recurring = listResource({
  name: "recurring",
  summary: "Bills and other payments that come back.",
  what: "Bill",
  read: "member",
  write: "member",
  input: recurringInputSchema,
  notes: [
    "`schedule`: a weekday 1 (Monday) to 7 for WEEKLY, a day 1 to 31 for MONTHLY, MM-DD for YEARLY, or null for the start date's.",
    "`active` is worked out from `endDate`: end a bill by setting it. DELETE answers LINKED when payments point to the bill.",
    "`autoPay`: the bill is paid by itself (a card charge); the midnight job records each payment on its due day.",
  ],
  all: listRecurring,
  filter: byActive,
  filters: [activeFilter],
  toInput: (r) => ({
    name: r.name,
    amount: r.amount,
    isVariable: r.isVariable,
    autoPay: r.autoPay,
    categoryAppId: r.categoryAppId,
    accountAppId: r.accountAppId,
    type: r.type,
    interval: r.interval,
    schedule: r.schedule,
    startDate: r.startDate,
    endDate: r.endDate,
    remindSchedule: r.remindSchedule,
    debtAppId: r.debtAppId,
    remarks: r.remarks,
  }),
  save: saveRecurring,
  remove: deleteRecurring,
});

const debts = listResource({
  name: "debts",
  summary: "Money borrowed or lent.",
  what: "Debt",
  read: "member",
  write: "member",
  input: debtInputSchema,
  notes: ["`paid`, `remaining` and `active` come from the spreadsheet's formulas: null until the next sync.", "DELETE answers LINKED when payments or a bill point to the debt."],
  all: listDebts,
  filter: byActive,
  filters: [activeFilter],
  toInput: (d) => ({
    date: d.date,
    type: d.type,
    name: d.name,
    description: d.description,
    amount: d.amount,
    accountAppId: d.accountAppId,
    remarks: d.remarks,
    initialTransactionAppId: d.initialTransactionAppId,
  }),
  save: saveDebt,
  remove: deleteDebt,
});

const exchangeRates = listResource({
  name: "exchange-rates",
  summary: "IDR for one unit of each currency. The midnight job refreshes them.",
  what: "Exchange rate",
  read: "member",
  write: "admin",
  input: exchangeRateInputSchema,
  notes: ["Admins and Developers change them. IDR has no row: it is always 1. DELETE answers LINKED when an account uses the currency."],
  all: listExchangeRates,
  toInput: (r) => ({ code: r.code, name: r.name, symbol: r.symbol, rate: r.rate }),
  save: saveExchangeRate,
  remove: deleteExchangeRate,
});

/* ------------------------------ sync ------------------------------ */

const sync: Resource = {
  name: "sync",
  summary: "Runs the sync with Google Sheets now, as Settings → Spreadsheets → Sync now does.",
  read: "admin",
  write: "admin",
  input: z.object({}),
  notes: ["POST with an empty object `{}`. Answers SHEETS_BUSY (503) when Google's quota is used up: try again in a minute."],
  create: () => syncNow(),
};

export const resources: Resource[] = [
  transactions,
  transfers,
  splits,
  accounts,
  categories,
  analyticsAccounts,
  budgets,
  recurring,
  debts,
  exchangeRates,
  ...householdResources,
  sync,
];

export function resourceNamed(name: string): Resource | undefined {
  return resources.find((r) => r.name === name);
}
