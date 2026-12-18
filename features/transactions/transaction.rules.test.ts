import { describe, expect, it } from "vitest";
import { calendarDate } from "@/lib/dates";
import type { TransactionType } from "@/lib/domain";
import {
  filterParts,
  flowSummary,
  groupShape,
  splitLines,
  summarize,
  toWrite,
  transferBalance,
  transferLegs,
  transferRoleOf,
  type TransactionRead,
  officeAnalyticsId,
} from "./transaction.rules";
import type { TransferInput } from "./transaction.schema";

const day = calendarDate(2026, 8, 12);

describe("toWrite", () => {
  it("stores a calendar date and no empty text", () => {
    const row = toWrite(
      {
        date: new Date("2026-08-12T15:00:00Z"),
        person: "Suami",
        categoryAppId: "cat",
        accountAppId: "acc",
        amount: 5000,
        description: "   ",
        recurringAppId: null,
        debtAppId: null,
        analyticsAccountAppId: null,
      },
      "g1",
    );
    expect(row.date.toISOString()).toBe("2026-08-12T00:00:00.000Z");
    expect(row.description).toBeNull();
    expect(row.group_id).toBe("g1");
  });
});

describe("transferLegs", () => {
  // the 12 Aug 2026 transfer: one source, three destinations, one fee
  const input: TransferInput = {
    date: day,
    person: "Suami",
    outCategoryAppId: "out",
    inCategoryAppId: "in",
    description: "Mutasi uang kantor",
    from: [{ accountAppId: "mandiri", amount: 370000, description: "" }],
    to: [
      { accountAppId: "bri", amount: 100000, description: "" },
      { accountAppId: "cash", amount: 170000, description: "own text" },
      { accountAppId: "bca", amount: 100000, description: "", appId: "existing" },
    ],
    fees: [{ accountAppId: "mandiri", amount: 2500, categoryAppId: "fee", description: "" }],
  };
  const legs = transferLegs(input, "g1");

  it("makes one row per source, destination and fee, in one group", () => {
    expect(legs.map((l) => l.role)).toEqual(["out", "in", "in", "in", "fee"]);
    expect(new Set(legs.map((l) => l.write.group_id))).toEqual(new Set(["g1"]));
  });
  it("gives each side its category", () =>
    expect(legs.map((l) => l.write.category_app_id)).toEqual(["out", "in", "in", "in", "fee"]));
  it("lets a line keep its own text, else takes the transfer's", () => {
    expect(legs[1]!.write.description).toBe("Mutasi uang kantor");
    expect(legs[2]!.write.description).toBe("Own text");
  });
  it("keeps the row a line already is", () => expect(legs[3]!.appId).toBe("existing"));
});

describe("transferBalance", () => {
  const leg = (role: "out" | "in" | "fee", amount: number, currency: "IDR" | "USD" = "IDR") => ({ role, amount, currency });
  it("passes when out equals in, fees on top", () =>
    expect(transferBalance([leg("out", 370000), leg("in", 100000), leg("in", 270000), leg("fee", 2500)])).toBeNull());
  it("compares in cents, so float sums still match", () =>
    expect(transferBalance([leg("out", 0.3), leg("in", 0.1), leg("in", 0.2)])).toBeNull());
  it("fails when the sums differ", () => expect(transferBalance([leg("out", 100), leg("in", 90)])).toBe("unbalanced"));
  it("allows two currencies one to one only", () => {
    expect(transferBalance([leg("out", 1600000), leg("in", 100, "USD")])).toBeNull();
    expect(transferBalance([leg("out", 1600000), leg("in", 50, "USD"), leg("in", 50, "USD")])).toBe("currencies");
  });
});

describe("transferRoleOf", () => {
  it("maps types to roles", () => {
    expect(transferRoleOf("TRANSFER_OUT")).toBe("out");
    expect(transferRoleOf("TRANSFER_IN")).toBe("in");
    expect(transferRoleOf("EXPENSE")).toBe("fee");
    expect(transferRoleOf("INCOME")).toBeNull();
    expect(transferRoleOf(undefined)).toBeNull();
  });
});

describe("groupShape", () => {
  const shape = (types: (TransactionType | undefined)[], log = false) => groupShape(types, log);
  it("knows a transfer, with or without fees, one to many", () => {
    expect(shape(["TRANSFER_OUT", "TRANSFER_IN"])).toBe("transfer");
    expect(shape(["TRANSFER_OUT", "TRANSFER_IN", "TRANSFER_IN", "EXPENSE"])).toBe("transfer");
  });
  it("refuses a transfer missing a side or holding income", () => {
    expect(shape(["TRANSFER_OUT", "EXPENSE"])).toBeNull();
    expect(shape(["TRANSFER_OUT", "TRANSFER_IN", "INCOME"])).toBeNull();
  });
  it("knows a split of one entry mode", () => {
    expect(shape(["EXPENSE", "EXPENSE"])).toBe("split");
    expect(shape(["OFFICE_EXPENSE", "OFFICE_INCOME"])).toBe("split");
    expect(shape(["EXPENSE", "INCOME"])).toBeNull();
  });
  it("refuses single rows, unknown types, too many rows and log groups", () => {
    expect(shape(["EXPENSE"])).toBeNull();
    expect(shape(["EXPENSE", undefined])).toBeNull();
    expect(shape(Array(21).fill("EXPENSE"))).toBeNull();
    expect(shape(["EXPENSE", "EXPENSE"], true)).toBeNull();
  });
});

describe("splitLines", () => {
  it("shares date, person and group; a line without text takes the purchase's", () => {
    const rows = splitLines(
      {
        date: day,
        person: "Istri",
        description: "Belanja",
        lines: [
          { categoryAppId: "food", accountAppId: "bca", amount: 50000, description: "" },
          { categoryAppId: "home", accountAppId: "bca", amount: 20000, description: "sapu" },
        ],
      },
      "g2",
    );
    expect(rows.map((r) => [r.category_app_id, r.description, r.group_id])).toEqual([
      ["food", "Belanja", "g2"],
      ["home", "Sapu", "g2"],
    ]);
  });
});

describe("filterParts", () => {
  const row = (over: Partial<TransactionRead>): TransactionRead => ({
    id: "r",
    date: day,
    person: "Suami",
    category_app_id: "food",
    account_app_id: "bca",
    amount: 50000,
    description: "Nasi Padang",
    recurring_app_id: null,
    debt_app_id: null,
    analytics_account_app_id: null,
    group_id: null,
    source_type: null,
    source_app_id: null,
    updated_at: null,
    ...over,
  });
  it("turns an inclusive end day into the start of the next", () => {
    const { dateWhere } = filterParts({ from: calendarDate(2026, 8, 1), to: calendarDate(2026, 8, 31) });
    expect(dateWhere?.gte?.toISOString()).toBe("2026-08-01T00:00:00.000Z");
    expect(dateWhere?.lt?.toISOString()).toBe("2026-09-01T00:00:00.000Z");
  });
  it("has no date part without dates", () => expect(filterParts({}).dateWhere).toBeUndefined());
  it("matches text without case, and every other filter", () => {
    const { matches } = filterParts({ text: "padang", accountAppIds: ["bca"], minAmount: 10000, maxAmount: 50000 });
    expect(matches(row({}))).toBe(true);
    expect(matches(row({ description: null }))).toBe(false);
    expect(matches(row({ account_app_id: "bri" }))).toBe(false);
    expect(matches(row({ amount: 50001 }))).toBe(false);
  });
  it("takes several people and leaves out the is-not picks", () => {
    const { matches } = filterParts({ persons: ["Suami", "Istri"], notCategoryAppIds: ["move"], notAccountAppIds: ["cash"] });
    expect(matches(row({}))).toBe(true);
    expect(matches(row({ person: "Kids" }))).toBe(false);
    expect(matches(row({ category_app_id: "move" }))).toBe(false);
    expect(matches(row({ account_app_id: "cash" }))).toBe(false);
    expect(filterParts({ notPersons: ["Suami"] }).matches(row({}))).toBe(false);
  });
});

describe("summarize", () => {
  const types: Record<string, TransactionType> = { salary: "INCOME", food: "EXPENSE", move: "TRANSFER_OUT" };
  const dec = new Date("2026-12-31T00:00:00.000Z");
  const nov = new Date("2026-11-30T00:00:00.000Z");
  const rows = [
    { date: dec, account_app_id: "bca", category_app_id: "salary", amount: 1000, analytics_account_app_id: null },
    { date: dec, account_app_id: "bca", category_app_id: "food", amount: 300, analytics_account_app_id: "trip" },
    { date: nov, account_app_id: "bca", category_app_id: "move", amount: 200, analytics_account_app_id: null },
    { date: nov, account_app_id: "cash", category_app_id: "gone", amount: 50, analytics_account_app_id: null },
  ];
  const ledger = summarize(rows, (id) => types[id]);
  it("sums balances by the sign of the type", () => expect(ledger.accounts.bca).toEqual({ balance: 500, rowCount: 3 }));
  it("counts an unknown category as an expense, like the sheet", () => expect(ledger.accounts.cash!.balance).toBe(-50));
  it("leaves rows after the as-of day out of the balance and wealth, and counts them as scheduled", () => {
    const asOf = summarize(rows, (id) => types[id], undefined, undefined, "2026-12-18");
    expect(asOf.accounts.bca).toEqual({ balance: -200, rowCount: 3, scheduled: 700, scheduledCount: 2 });
    expect(asOf.flows["2026-12"]!.bca!.wealth).toBe(0);
    // a planned row still shows on its day in the month's income and spending
    expect(asOf.months["2026-12"]).toEqual({ bca: { income: 1000, expense: 300 } });
    expect(summarize(rows, (id) => types[id], undefined, undefined, "2026-12-31").accounts.bca).toEqual({ balance: 500, rowCount: 3 });
  });
  it("counts category use and analytics accounts", () => {
    expect(ledger.categoryUse).toEqual({ salary: 1, food: 1, move: 1, gone: 1 });
    expect(ledger.analytics).toEqual({ trip: { bca: -300 } });
  });
  it("totals income and expense by month and account, leaving out transfers and unknown categories", () =>
    expect(ledger.months).toEqual({ "2026-12": { bca: { income: 1000, expense: 300 } } }));
  it("nets income and expense by day and account", () => expect(ledger.days).toEqual({ "2026-12-31": { bca: 700 } }));
  it("splits every row by month into in and out, transfers included", () =>
    expect(ledger.flows).toEqual({
      "2026-12": { bca: { in: 1000, out: 300, wealth: 700, gain: 700 } },
      "2026-11": { bca: { in: 0, out: 200, wealth: -200, gain: 0 }, cash: { in: 0, out: 50, wealth: -50, gain: 0 } },
    }));
  it("sums expense by month, category and account, and keeps the rows that pay a bill", () => {
    const paid = summarize(
      [...rows, { date: dec, account_app_id: "cash", category_app_id: "food", amount: 20, analytics_account_app_id: null, recurring_app_id: "net" }],
      (id) => types[id],
    );
    expect(paid.spending).toEqual({ "2026-12": { food: { bca: 300, cash: 20 } } });
    expect(paid.payments).toEqual({ net: [{ day: "2026-12-31", amount: 20 }] });
  });
  it("leaves the rows of a category outside wealth out of the wealth sum only", () => {
    const office = summarize(rows, (id) => types[id], (id) => (id === "salary" ? false : undefined));
    expect(office.flows["2026-12"]!.bca).toEqual({ in: 1000, out: 300, wealth: -300, gain: 700 });
  });
  it("leaves transfers and categories outside reports (an opening balance) out of the gain", () => {
    const opened = summarize(rows, (id) => types[id], undefined, (id) => (id === "salary" ? false : undefined));
    expect(opened.flows["2026-12"]!.bca!.gain).toBe(-300);
    expect(opened.flows["2026-11"]!.bca!.gain).toBe(0);
  });
  it("leaves an opening balance out of income, the running net and spending, but not the balance (A3)", () => {
    const outside = new Set(["salary", "food"]);
    const opened = summarize(rows, (id) => types[id], undefined, (id) => !outside.has(id));
    expect(opened.accounts.bca!.balance).toBe(500);
    expect(opened.months["2026-12"]).toBeUndefined();
    expect(opened.days["2026-12-31"]).toBeUndefined();
    expect(opened.spending["2026-12"]?.food).toBeUndefined();
  });
});

describe("flowSummary", () => {
  it("sums income and expense by month and day in IDR, and leaves transfers out", () => {
    const types: Record<string, TransactionType> = { salary: "INCOME", food: "EXPENSE", out: "TRANSFER_OUT", in: "TRANSFER_IN" };
    const row = (date: string, category: string, amount: number, account = "idr") => ({
      date: new Date(`${date}T00:00:00Z`),
      account_app_id: account,
      category_app_id: category,
      amount,
    });
    const summary = flowSummary(
      [row("2026-11-30", "salary", 1000), row("2026-12-01", "food", 200), row("2026-12-01", "food", 10, "usd"), row("2026-12-01", "out", 500), row("2026-12-01", "in", 500)],
      (id) => types[id],
      (account, amount) => (account === "usd" ? amount * 16000 : amount),
    );
    expect(summary.months).toEqual([
      { month: "2026-11", in: 1000, out: 0 },
      { month: "2026-12", in: 0, out: 160200 },
    ]);
    expect(summary.days["2026-12-01"]).toEqual({ in: 0, out: 160200, count: 2 });
  });
});

describe("officeAnalyticsId", () => {
  const accounts = [{ appId: "o", name: "Office Balance", active: true }];

  it("tags office entries to Office Balance, and nothing else", () => {
    expect(officeAnalyticsId("OFFICE_INCOME", accounts)).toBe("o");
    expect(officeAnalyticsId("OFFICE_EXPENSE", accounts)).toBe("o");
    expect(officeAnalyticsId("EXPENSE", accounts)).toBeNull();
    expect(officeAnalyticsId("OFFICE_EXPENSE", [{ ...accounts[0]!, active: false }])).toBeNull();
  });
});
