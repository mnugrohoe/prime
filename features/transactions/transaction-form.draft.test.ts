import { describe, expect, it } from "vitest";
import type { Person, TransactionType } from "@/lib/domain";
import type { Account } from "@/features/accounts/account.rules";
import type { Category } from "@/features/categories/category.rules";
import type { Transaction } from "./transaction.rules";
import { formStart, localIssues, modeTypesFor, savePlan, serverReason, transferCategory, type FormDraft } from "./transaction-form.draft";

// The transaction form's rules without React (audit A6): where the fields start, the device's checks, the
// server's messages and which save a press of Save makes.
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const category = (appId: string, name: string, type: TransactionType, active = true) => ({ appId, name, type, active }) as Category;
const account = (appId: string, person: Person | null, over: Partial<Account> = {}) =>
  ({ appId, name: appId, currency: "IDR", person, active: true, ...over }) as Account;
const categories = [
  category("food", "Food", "EXPENSE"),
  category("pay", "Salary", "INCOME"),
  category("move", "Move out", "TRANSFER_OUT"),
  category("out", "Transfer Out", "TRANSFER_OUT"),
  category("in", "Transfer In", "TRANSFER_IN"),
  category("fee", "Bank fee", "EXPENSE"),
];
const lookups = {
  categories,
  accounts: [account("old", "Istri", { active: false }), account("bca", "Istri"), account("cash", "Suami"), account("wise", null, { currency: "USD" })],
  defaultPerson: "Suami" as Person,
  today: "2026-12-17",
};
const currencyOf = (id: string | null) => lookups.accounts.find((a) => a.appId === id)?.currency;
let n = 0;
const tx = (over: Partial<Transaction>): Transaction => ({
  appId: `t${++n}`,
  date: utc(2026, 12, 10),
  person: "Istri",
  categoryAppId: "food",
  accountAppId: "bca",
  amount: 10_000,
  description: "",
  recurringAppId: null,
  debtAppId: null,
  analyticsAccountAppId: null,
  groupId: null,
  sourceType: null,
  sourceAppId: null,
  updatedAt: null,
  ...over,
});
const draftOf = (start: ReturnType<typeof formStart>, over: Partial<FormDraft> = {}): FormDraft => ({
  ...start.initial,
  analytics: start.initial.analyticsAppId,
  ...over,
});

describe("formStart", () => {
  it("starts a new entry today, for the default person's first active account", () => {
    const start = formStart({ kind: "new", accountAppId: null }, lookups);
    expect(start.initial).toMatchObject({ mode: "EXPENSE", date: "2026-12-17", person: "Suami", accountAppId: "cash", amount: null, split: false });
    expect(start.activeAccounts.map((a) => a.appId)).toEqual(["bca", "cash", "wise"]);
    expect(start.initial.fromLines).toEqual([{ key: 1, accountAppId: "cash", amount: null }]);
  });

  it("opens a new entry on the tab and account it was asked for", () => {
    const start = formStart({ kind: "new", accountAppId: "bca", mode: "INCOME" }, lookups);
    expect(start.initial).toMatchObject({ mode: "INCOME", accountAppId: "bca" });
  });

  it("edits a row from its own fields and keeps its inactive account offered", () => {
    const entry = tx({ accountAppId: "old", categoryAppId: "pay", amount: 5_000, recurringAppId: "bill" });
    const start = formStart({ kind: "edit", entry, legCount: 1 }, lookups);
    expect(start.initial).toMatchObject({ mode: "INCOME", date: "2026-12-10", accountAppId: "old", amount: 5_000, moreOpen: true, categoryTouched: true, analyticsTouched: true });
    expect(start.activeAccounts.map((a) => a.appId)).toContain("old");
  });

  it("dates a duplicate today and drops its links unless asked to keep them", () => {
    const entry = tx({ recurringAppId: "bill", debtAppId: "debt" });
    expect(formStart({ kind: "copy", entry }, lookups).initial).toMatchObject({ date: "2026-12-17", recurringAppId: null, debtAppId: null });
    expect(formStart({ kind: "copy", entry, keepDate: true, keepLinks: true }, lookups).initial).toMatchObject({
      date: "2026-12-10",
      recurringAppId: "bill",
      debtAppId: "debt",
    });
  });

  it("leaves the amount empty for a prefilled 0", () => {
    expect(formStart({ kind: "copy", entry: tx({ amount: 0 }) }, lookups).initial.amount).toBeNull();
  });

  it("reads a transfer's out, in and fee rows into their lines", () => {
    const legs = [
      tx({ categoryAppId: "out", accountAppId: "bca", amount: 100, description: "Rent", groupId: "g" }),
      tx({ categoryAppId: "in", accountAppId: "cash", amount: 100, description: "Rent", groupId: "g" }),
      tx({ categoryAppId: "fee", accountAppId: "bca", amount: 5, description: "Admin", groupId: "g" }),
    ];
    const start = formStart({ kind: "editGroup", legs }, lookups);
    expect(start.groupKind).toBe("transfer");
    expect(start.outLeg).toBe(legs[0]);
    expect(start.initial.mode).toBe("TRANSFER");
    expect(start.initial.fromLines).toEqual([{ key: 1, appId: legs[0]!.appId, accountAppId: "bca", amount: 100, description: "" }]);
    expect(start.initial.toLines).toEqual([{ key: 101, appId: legs[1]!.appId, accountAppId: "cash", amount: 100, description: "" }]);
    expect(start.initial.fees).toEqual([{ key: 201, appId: legs[2]!.appId, accountAppId: "bca", amount: 5, categoryAppId: "fee", description: "Admin" }]);
  });

  it("shows a split's shared text once, and each line's own text otherwise", () => {
    const shared = [tx({ description: "Shop", groupId: "s" }), tx({ description: "Shop", groupId: "s" })];
    const own = [tx({ description: "Milk", groupId: "s" }), tx({ description: "Bread", groupId: "s" })];
    const a = formStart({ kind: "editGroup", legs: shared }, lookups);
    expect(a.groupKind).toBe("split");
    expect(a.initial).toMatchObject({ split: true, description: "Shop" });
    expect(a.initial.lines.map((l) => l.description)).toEqual(["", ""]);
    const b = formStart({ kind: "editGroup", legs: own }, lookups);
    expect(b.initial.description).toBe("");
    expect(b.initial.lines.map((l) => l.description)).toEqual(["Milk", "Bread"]);
  });
});

describe("localIssues", () => {
  const start = formStart({ kind: "new", accountAppId: null }, lookups);

  it("names each empty field of a plain entry", () => {
    expect(localIssues(draftOf(start, { accountAppId: null, date: "" }), start, currencyOf)).toEqual({
      date: "date",
      accountAppId: "pickAccount",
      categoryAppId: "pickCategory",
      amount: "amount",
    });
    expect(localIssues(draftOf(start, { categoryAppId: "food", amount: 1 }), start, currencyOf)).toEqual({});
  });

  it("checks each line of a split", () => {
    const lines = [
      { key: 1, categoryAppId: "food", accountAppId: "bca", amount: 1, description: "" },
      { key: 2, categoryAppId: null, accountAppId: null, amount: 0, description: "" },
    ];
    expect(localIssues(draftOf(start, { split: true, lines }), start, currencyOf)).toEqual({
      "line.2.category": "pickCategory",
      "line.2.account": "pickAccount",
      "line.2.amount": "amount",
    });
  });

  it("uses the transfer check for a new transfer", () => {
    const draft = draftOf(start, { mode: "TRANSFER", fromLines: [{ key: 1, accountAppId: "bca", amount: 100 }], toLines: [{ key: 101, accountAppId: "bca", amount: 100 }] });
    expect(localIssues(draft, start, currencyOf)).toEqual({ "to.101.account": "inFrom" });
  });

  it("leaves a row made by a log to its log", () => {
    const linked = formStart({ kind: "edit", entry: tx({ sourceType: "FUEL_LOG", sourceAppId: "f1" }), legCount: 1 }, lookups);
    expect(linked.linked).toBe(true);
    expect(localIssues(draftOf(linked, { amount: null }), linked, currencyOf)).toEqual({});
  });
});

describe("serverReason", () => {
  const known = (key: string) => ["pickAccount", "date", "amount", "sameAmount", "unbalanced"].includes(key);

  it("maps the transfer reasons to their own messages", () => {
    expect(serverReason("amountIn", ["same"], known)).toBe("sameAmount");
    expect(serverReason("to", ["unbalanced"], known)).toBe("unbalanced");
    expect(serverReason("toAccountAppId", ["same"], known)).toBe("same");
  });

  it("takes a known reason, else the field's general message, else the general error", () => {
    expect(serverReason("accountAppId", ["x", "pickAccount"], known)).toBe("pickAccount");
    expect(serverReason("date", ["weird"], known)).toBe("date");
    expect(serverReason("amountOut", ["weird"], known)).toBe("amount");
    expect(serverReason("description", ["weird"], known)).toBe("VALIDATION");
  });
});

describe("transferCategory", () => {
  it("prefers the fixed category, then the first active one of the type", () => {
    expect(transferCategory(categories, "TRANSFER_OUT")).toBe("out");
    expect(transferCategory([category("out", "Transfer Out", "TRANSFER_OUT", false), category("move", "Move", "TRANSFER_OUT")], "TRANSFER_OUT")).toBe("move");
    expect(transferCategory([], "TRANSFER_IN")).toBeNull();
  });
});

describe("savePlan", () => {
  const options = { background: true, categories, currencyOf, newId: () => "pending-1" };

  it("saves a plain new entry in the background, shown with its new id", () => {
    const start = formStart({ kind: "new", accountAppId: null }, lookups);
    const plan = savePlan(draftOf(start, { categoryAppId: "food", amount: 7, description: " Lunch " }), start, { kind: "new", accountAppId: null }, options);
    expect(plan.kind).toBe("backgroundNew");
    if (plan.kind !== "backgroundNew") return;
    expect(plan.values).toMatchObject({ date: "2026-12-17", accountAppId: "cash", categoryAppId: "food", amount: 7, description: " Lunch " });
    expect(plan.row).toMatchObject({ appId: "pending-1", description: "Lunch", groupId: null });
    expect(plan.row.date).toEqual(utc(2026, 12, 17));
  });

  it("saves an edit under the date it was saved with", () => {
    const entry = tx({});
    const target = { kind: "edit" as const, entry, legCount: 1, savedDate: utc(2026, 11, 30) };
    const start = formStart(target, lookups);
    const background = savePlan(draftOf(start), start, target, options);
    expect(background).toMatchObject({ kind: "backgroundEdit", appId: entry.appId, savedDate: utc(2026, 11, 30) });
    const direct = savePlan(draftOf(start), start, target, { ...options, background: false });
    expect(direct).toMatchObject({ kind: "updateTransaction", appId: entry.appId, savedDate: utc(2026, 11, 30) });
  });

  it("sends a new transfer with the fixed categories and blanks as empty", () => {
    const start = formStart({ kind: "new", accountAppId: null }, lookups);
    const draft = draftOf(start, {
      mode: "TRANSFER",
      fromLines: [{ key: 1, accountAppId: "bca", amount: 100 }],
      toLines: [{ key: 101, accountAppId: null, amount: null }],
    });
    const plan = savePlan(draft, start, { kind: "new", accountAppId: null }, options);
    expect(plan.kind).toBe("createTransfer");
    if (plan.kind !== "createTransfer") return;
    expect(plan.input).toMatchObject({ outCategoryAppId: "out", inCategoryAppId: "in", fees: [] });
    expect(plan.input.from).toEqual([{ appId: undefined, accountAppId: "bca", amount: 100, description: "" }]);
    expect(plan.input.to[0]).toMatchObject({ accountAppId: "" });
  });

  it("sends a split's lines, and an edited group by its group id", () => {
    const start = formStart({ kind: "new", accountAppId: null }, lookups);
    const lines = [{ key: 1, categoryAppId: "food", accountAppId: null, amount: 3, description: "a" }];
    expect(savePlan(draftOf(start, { split: true, lines }), start, { kind: "new", accountAppId: null }, options)).toMatchObject({
      kind: "createSplit",
      input: { lines: [{ categoryAppId: "food", accountAppId: "", amount: 3, description: "a" }] },
    });
    const legs = [tx({ groupId: "s" }), tx({ groupId: "s" })];
    const group = formStart({ kind: "editGroup", legs }, lookups);
    expect(savePlan(draftOf(group), group, { kind: "editGroup", legs }, options)).toMatchObject({
      kind: "updateSplit",
      groupId: "s",
      input: { lines: [{ appId: legs[0]!.appId }, { appId: legs[1]!.appId }] },
    });
  });
});

describe("modeTypesFor", () => {
  it("keeps a transfer leg's type and offers a mode's types otherwise", () => {
    expect(modeTypesFor("TRANSFER_IN", "TRANSFER")).toEqual(["TRANSFER_IN"]);
    expect(modeTypesFor("EXPENSE", "OFFICE")).toEqual(["OFFICE_EXPENSE", "OFFICE_INCOME"]);
    expect(modeTypesFor(undefined, "EXPENSE")).toEqual(["EXPENSE"]);
  });
});
