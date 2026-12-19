import { describe, expect, it } from "vitest";
import { calendarDate } from "@/lib/dates";
import type { Recurring } from "@/features/recurring";
import {
  attention,
  moneyShare,
  trendRatio,
  billsDue,
  budgetTotal,
  budgetsFor,
  cardDues,
  cardsOwed,
  cashFlow,
  lastMonths,
  monthEnds,
  runningNet,
  groupSpending,
  spendingThisMonth,
  wealthTrend,
  type CardAccount,
  dueGroup,
  withReminders,
  type Attention,
} from "./dashboard.rules";

const today = calendarDate(2026, 12, 7);
// USD account at 16,000; "jpy" has no rate
const toIdr = (account: string, amount: number) => (account === "usd" ? amount * 16000 : account === "jpy" ? null : amount);

describe("months", () => {
  it("lists the last months, this one last, across a year end", () => {
    expect(lastMonths(calendarDate(2026, 2, 15), 3)).toEqual(["2025-12", "2026-01", "2026-02"]);
  });

  it("sums income and expense in IDR, empty months as zero", () => {
    const flow = cashFlow(
      { "2026-12": { bca: { income: 100, expense: 40 }, usd: { income: 0, expense: 1 }, jpy: { income: 5, expense: 5 } } },
      toIdr,
      today,
      2,
    );
    expect(flow).toEqual([
      { month: "2026-11", in: 0, out: 0 },
      { month: "2026-12", in: 100, out: 16040 },
    ]);
  });

  it("takes net worth at each month end, today's for this month, none before the history", () => {
    // 1 Nov to 7 Dec: 37 values, the value is the day number from the start
    const series = { start: "2026-11-01", values: Array.from({ length: 37 }, (_, i) => i) };
    expect(monthEnds(series, today, 3)).toEqual([29, 36]);
  });
});

describe("running net and trend", () => {
  it("adds the days up in IDR, through today or the last day with entries", () => {
    const run = runningNet({ "2026-12-02": { bca: 100 }, "2026-12-09": { usd: -0.01, jpy: 5 }, "2026-11-30": { bca: 9 } }, toIdr, today);
    expect(run).toHaveLength(9);
    expect(run[0]).toEqual({ day: "2026-12-01", value: 0 });
    expect(run[1]!.value).toBe(100);
    expect(run.at(-1)).toEqual({ day: "2026-12-09", value: -60 });
  });
  it("samples net worth every step days, today last", () => {
    expect(wealthTrend({ start: "2026-01-01", values: [1, 2, 3, 4, 5, 6, 7, 8] }, 6, 3)).toEqual([5, 8]);
    expect(wealthTrend({ start: "2026-01-01", values: [1, 2, 3] }, 30, 2)).toEqual([1, 3]);
  });
});

describe("spending and budgets", () => {
  const budgets = budgetsFor(
    [
      { appId: "1", categoryAppId: "food", amountIdr: 500, startDate: calendarDate(2026, 1, 1), endDate: null },
      { appId: "2", categoryAppId: "food", amountIdr: 100, startDate: calendarDate(2026, 12, 1), endDate: calendarDate(2026, 12, 31) },
      { appId: "3", categoryAppId: "fun", amountIdr: 50, startDate: calendarDate(2027, 1, 1), endDate: null },
      { appId: "4", categoryAppId: "rent", amountIdr: 900, startDate: calendarDate(2026, 1, 1), endDate: calendarDate(2026, 11, 30) },
      { appId: "5", categoryAppId: "gift", amountIdr: 70, startDate: calendarDate(2026, 12, 20), endDate: null },
    ],
    today,
  );

  it("keeps the budgets that touch this month, the later start winning an overlap", () => {
    expect([...budgets]).toEqual([
      ["food", 100],
      ["gift", 70],
    ]);
  });

  it("takes the newer row when two budgets start the same day, in any order", () => {
    const line = (appId: string, amountIdr: number) => ({ appId, categoryAppId: "food", amountIdr, startDate: calendarDate(2026, 12, 1), endDate: null });
    for (const list of [[line("a", 1), line("b", 2)], [line("b", 2), line("a", 1)]]) expect(budgetsFor(list, today).get("food")).toBe(2);
  });

  it("sums this month's spending per category in IDR, largest first, with budgeted categories at zero", () => {
    const rows = spendingThisMonth(
      { "2026-12": { food: { bca: 650, usd: 0 }, fuel: { usd: 0.01 } }, "2026-11": { rent: { bca: 900 } } },
      budgets,
      toIdr,
      today,
    );
    expect(rows).toEqual([
      { categoryAppId: "food", spent: 650, budget: 100 },
      { categoryAppId: "fuel", spent: 160, budget: null },
      { categoryAppId: "gift", spent: 0, budget: 70 },
    ]);
    expect(budgetTotal(rows)).toEqual({ budget: 170, spent: 650 });
    expect(budgetTotal(rows.filter((r) => r.budget === null))).toBeNull();
  });

  it("rolls categories up to their group, budgets summed, children largest first", () => {
    const parent: Record<string, string> = { food: "living", fuel: "transport" };
    const groups = groupSpending(
      [
        { categoryAppId: "food", spent: 650, budget: 600 },
        { categoryAppId: "fuel", spent: 160, budget: null },
        { categoryAppId: "living", spent: 100, budget: 200 },
        { categoryAppId: "gift", spent: 0, budget: 70 },
      ],
      (id) => parent[id] ?? null,
    );
    expect(groups.map((g) => [g.categoryAppId, g.spent, g.budget, g.parts.map((p) => p.categoryAppId)])).toEqual([
      ["living", 750, 800, ["food", "living"]],
      ["transport", 160, null, ["fuel"]],
      ["gift", 0, 70, ["gift"]],
    ]);
  });
});

describe("cards", () => {
  const card = (over: Partial<CardAccount>): CardAccount => ({
    appId: "c",
    name: "Card",
    type: "CREDIT_CARD",
    active: true,
    dueDay: 10,
    balance: -100,
    balanceIdr: -100,
    ...over,
  });

  it("finds the next payment day of cards that owe, soonest first", () => {
    const dues = cardDues(
      [
        card({ appId: "a", name: "A", dueDay: 5 }), // passed this month: 5 Jan
        card({ appId: "b", name: "B", dueDay: 31 }), // 31 Dec
        card({ appId: "c", name: "C", dueDay: 7 }), // today
        card({ appId: "d", balance: 20, balanceIdr: 20 }), // paid ahead
        card({ appId: "e", dueDay: null }),
        card({ appId: "f", type: "BANK" }),
        card({ appId: "g", active: false }),
      ],
      today,
    );
    expect(dues.map((d) => [d.appId, d.due, d.days, d.owed])).toEqual([
      ["c", "2026-12-07", 0, 100],
      ["b", "2026-12-31", 24, 100],
      ["a", "2027-01-05", 29, 100],
    ]);
  });

  it("counts what every active card owes, with a due day or not", () => {
    expect(cardsOwed([card({ dueDay: null }), card({ balance: -50, balanceIdr: -50 }), card({ balance: 20, balanceIdr: 20 }), card({ active: false })])).toBe(150);
  });

  it("moves a day the month lacks to its last", () => {
    expect(cardDues([card({ dueDay: 31 })], calendarDate(2027, 2, 1))[0]?.due).toBe("2027-02-28");
  });
});

describe("bills", () => {
  const bill = (over: Partial<Recurring>): Recurring => ({
    appId: "net",
    name: "Internet",
    amount: 300,
    isVariable: false,
    categoryAppId: "bills",
    accountAppId: "bca",
    type: "MONTHLY",
    interval: 1,
    schedule: "10",
    startDate: calendarDate(2026, 1, 1),
    endDate: null,
    remindSchedule: null,
    debtAppId: null,
    remarks: null,
    autoPay: false,
    active: true,
    ...over,
  });

  it("lists overdue bills and the next ones due within a week, soonest first", () => {
    const due = billsDue(
      [
        bill({}), // paid in November, due 10 Dec
        bill({ appId: "water", name: "Water", schedule: "3" }), // paid to September: October to December unpaid
        bill({ appId: "tax", name: "Tax", type: "YEARLY", schedule: "06-01" }), // next June
        bill({ appId: "old", name: "Old", active: false, schedule: "1" }),
        bill({ appId: "phone", name: "Phone", schedule: "8", isVariable: true }), // variable: the last payment
      ],
      {
        net: [{ day: "2026-11-10", amount: 300 }],
        tax: [{ day: "2026-05-30", amount: 300 }],
        water: [{ day: "2026-09-03", amount: 300 }],
        phone: [{ day: "2026-11-08", amount: 120 }],
      },
      today,
    );
    expect(due.map((d) => [d.appId, d.due, d.days, d.overdue, d.missed, d.amount])).toEqual([
      ["water", "2026-12-03", -4, true, 3, 300],
      ["phone", "2026-12-08", 1, false, 0, 120],
      ["net", "2026-12-10", 3, false, 0, 300],
    ]);
  });

  it("says nothing for a bill paid this month", () => {
    expect(billsDue([bill({})], { net: [{ day: "2026-12-02", amount: 300 }] }, today)).toEqual([]);
  });
});

describe("attention", () => {
  it("puts overdue first, then by due day, cards within the week, budgets gone over last", () => {
    const items = attention(
      [
        { appId: "net", name: "Internet", amount: 300, accountAppId: "bca", due: "2026-12-10", days: 3, overdue: false, missed: 0 },
        { appId: "water", name: "Water", amount: 100, accountAppId: "bca", due: "2026-12-03", days: -4, overdue: true, missed: 1 },
      ],
      [
        { appId: "visa", name: "Visa", owed: 900, due: "2026-12-08", days: 1 },
        { appId: "amex", name: "Amex", owed: 50, due: "2026-12-20", days: 13 },
      ],
      [
        { categoryAppId: "food", spent: 650, budget: 600 },
        { categoryAppId: "fuel", spent: 100, budget: 200 },
        { categoryAppId: "fun", spent: 10, budget: null },
      ],
    );
    expect(items.map((i) => i.key)).toEqual(["bill-water-2026-12-03", "card-visa", "bill-net-2026-12-10", "budget-food"]);
  });
});

describe("withReminders", () => {
  const bill: Attention = { kind: "bill", key: "b", billAppId: "b1", name: "Net", amount: 1, accountAppId: "a", due: "2026-12-20", days: 2, overdue: false, missed: 0 };
  const card: Attention = { kind: "card", key: "c", cardAppId: "c1", name: "Visa", amount: 1, due: "2026-12-19", days: 1, overdue: false };
  const state = (done: boolean, byMember: boolean) => () => ({ id: "r1", done, byMember, read: false });

  it("marks an open item with its row and leaves one without a row alone", () => {
    expect(withReminders([bill], state(false, false))).toEqual([{ ...bill, reminder: { id: "r1", unread: true } }]);
    expect(withReminders([bill], () => undefined)).toEqual([bill]);
  });
  it("hides what a member marked done, and a card the job found paid", () => {
    expect(withReminders([bill, card], state(true, true))).toEqual([]);
    expect(withReminders([bill, card], state(true, false))).toEqual([bill]);
  });
  it("groups by date", () => {
    expect([dueGroup({ ...bill, overdue: true }), dueGroup({ ...card, days: 0 }), dueGroup(card), dueGroup({ ...card, days: 25 }), dueGroup({ kind: "budget" })]).toEqual(["overdue", "today", "week", "later", "budgets"]);
  });
});

describe("trendRatio", () => {
  it("gives the change against the month's start when the start is above zero", () => {
    expect(trendRatio(10, 110)).toBe(0.1);
  });
  it("gives no percent against a start at or below zero", () => {
    expect(trendRatio(-50, -100)).toBeNull();
    expect(trendRatio(100, 100)).toBeNull();
  });
});

describe("moneyShare", () => {
  const accounts = [{ balanceIdr: 300 }, { balanceIdr: 100 }, { balanceIdr: -500 }, { balanceIdr: null }];
  it("is the share of the positive balances, whatever the negative ones", () => {
    expect(moneyShare(300, accounts)).toBe(0.75);
  });
  it("gives no share to an account at or below zero", () => {
    expect(moneyShare(-500, accounts)).toBeNull();
    expect(moneyShare(0, accounts)).toBeNull();
    expect(moneyShare(null, accounts)).toBeNull();
  });
});
