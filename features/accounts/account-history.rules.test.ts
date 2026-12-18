import { describe, expect, it } from "vitest";
import type { TransactionType } from "@/lib/domain";
import {
  accountSeries,
  addDays,
  dailyHistory,
  idrOnAccount,
  liveWealth,
  monthFlows,
  rangePoints,
  shares,
  usefulRanges,
  wealthSeries,
} from "./account-history.rules";

const at = (day: string) => new Date(`${day}T00:00:00Z`);
const types: Record<string, TransactionType> = { salary: "INCOME", food: "EXPENSE", office: "OFFICE_INCOME" };
const wealthFlag: Record<string, boolean> = { salary: true, food: true, office: false };

describe("dailyHistory", () => {
  const rows = [
    { date: at("2026-12-01"), account_app_id: "bca", category_app_id: "salary", amount: 1000 },
    { date: at("2026-12-03"), account_app_id: "bca", category_app_id: "food", amount: 300 },
    { date: at("2026-12-03"), account_app_id: "usd", category_app_id: "salary", amount: 2 },
    { date: at("2026-12-03"), account_app_id: "bca", category_app_id: "office", amount: 50 },
    { date: at("2026-12-09"), account_app_id: "bca", category_app_id: "salary", amount: 999 },
  ];
  const { accountDays, wealthDays } = dailyHistory(
    rows,
    (id) => types[id],
    (id) => wealthFlag[id],
    [
      { appId: "bca", currency: "IDR" },
      { appId: "usd", currency: "USD" },
    ],
    { USD: 100 },
    "2026-12-04",
  );
  it("keeps a running balance on the days an account had rows, leaving out later rows", () =>
    expect(accountDays).toEqual([
      { account_app_id: "bca", day: "2026-12-01", balance: 1000, wealth: 1000 },
      { account_app_id: "bca", day: "2026-12-03", balance: 750, wealth: 700 },
      { account_app_id: "usd", day: "2026-12-03", balance: 2, wealth: 2 },
    ]));
  it("gives wealth every day up to today, in IDR, office funds left out", () =>
    expect(wealthDays).toEqual([
      { day: "2026-12-01", value_idr: 1000 },
      { day: "2026-12-02", value_idr: 1000 },
      { day: "2026-12-03", value_idr: 900 },
      { day: "2026-12-04", value_idr: 900 },
    ]));
  it("leaves an account without a rate out of wealth only", () => {
    const noRate = dailyHistory(rows, (id) => types[id], (id) => wealthFlag[id], [{ appId: "usd", currency: "USD" }], {}, "2026-12-03");
    expect(noRate.wealthDays.at(-1)).toEqual({ day: "2026-12-03", value_idr: 700 });
    expect(noRate.accountDays.find((d) => d.account_app_id === "usd")!.balance).toBe(2);
  });
  it("nets open debts into wealth on the days they moved (Q65)", () => {
    const netted = dailyHistory(rows, (id) => types[id], (id) => wealthFlag[id], [{ appId: "bca", currency: "IDR" }, { appId: "usd", currency: "USD" }], { USD: 100 }, "2026-12-04", new Map([["2026-12-02", -400], ["2026-12-09", 50]]));
    expect(netted.wealthDays.map((d) => d.value_idr)).toEqual([1000, 600, 500, 500]);
  });
  it("is empty without rows", () =>
    expect(dailyHistory([], () => undefined, () => true, [], {}, "2026-12-04")).toEqual({ accountDays: [], wealthDays: [] }));
});

describe("series", () => {
  it("fills an account's gaps with the day before and ends on today's live balance", () =>
    expect(
      accountSeries(
        [
          { day: "2026-12-01", balance: 10 },
          { day: "2026-12-03", balance: 30 },
          { day: "2026-12-05", balance: 99 },
        ],
        "2026-12-05",
        50,
      ),
    ).toEqual({ start: "2026-12-01", values: [10, 10, 30, 30, 50] }));
  it("is today alone before the first nightly run", () =>
    expect(accountSeries([], "2026-12-05", 50)).toEqual({ start: "2026-12-05", values: [50] }));
  it("ends wealth on the live value", () =>
    expect(wealthSeries([{ day: "2026-12-03", value_idr: 5 }, { day: "2026-12-04", value_idr: 6 }], "2026-12-05", 7)).toEqual({
      start: "2026-12-03",
      values: [5, 6, 7],
    }));
});

describe("ranges", () => {
  const series = { start: "2025-01-01", values: Array.from({ length: 400 }, (_, i) => i) };
  it("cuts a range to its days plus today", () => {
    const month = rangePoints(series, "1m");
    expect(month).toHaveLength(31);
    expect(month.at(-1)).toEqual({ day: addDays("2025-01-01", 399), value: 399 });
  });
  it("thins a long range but always keeps today", () => {
    const all = rangePoints(series, "all", 100);
    expect(all.length).toBeLessThanOrEqual(100);
    expect(all.at(-1)!.value).toBe(399);
  });
  it("offers only the ranges shorter than the history", () => {
    expect(usefulRanges({ start: "2026-12-01", values: [1, 2, 3] })).toEqual(["all"]);
    // a picked range keeps only the history's days inside it
    expect(rangePoints({ start: "2026-12-01", values: [1, 2, 3, 4] }, { from: "2026-11-20", to: "2026-12-02" })).toEqual([
      { day: "2026-12-01", value: 1 },
      { day: "2026-12-02", value: 2 },
    ]);
    expect(usefulRanges(series)).toEqual(["1m", "3m", "6m", "1y", "all"]);
  });
});

describe("liveWealth and monthFlows", () => {
  const flows = {
    "2026-11": { bca: { in: 100, out: 0, wealth: 100, gain: 5 }, usd: { in: 1, out: 0, wealth: 1, gain: 0 } },
    "2026-12": { bca: { in: 0, out: 40, wealth: -40, gain: -2 } },
    "2027-01": { bca: { in: 999, out: 0, wealth: 999, gain: 0 } },
  };
  it("sums wealth up to this month at today's rates", () =>
    expect(liveWealth(flows, [{ appId: "usd", currency: "USD" }], { USD: 10 }, "2026-12")).toBe(70));
  it("adds what open debts net to wealth", () =>
    expect(liveWealth(flows, [{ appId: "usd", currency: "USD" }], { USD: 10 }, "2026-12", -20)).toBe(50));
  it("lists the last months oldest first, empty months as zero", () =>
    expect(monthFlows(flows, "bca", "2026-12", 3)).toEqual([
      { month: "2026-10", in: 0, out: 0, gain: 0 },
      { month: "2026-11", in: 100, out: 0, gain: 5 },
      { month: "2026-12", in: 0, out: 40, gain: -2 },
    ]));
});

describe("shares", () => {
  const accounts = [
    { appId: "a", name: "A", balanceIdr: 600 },
    { appId: "b", name: "B", balanceIdr: 300 },
    { appId: "c", name: "C", balanceIdr: 100 },
    { appId: "card", name: "Card", balanceIdr: -250 },
    { appId: "x", name: "X", balanceIdr: null },
  ];
  it("ranks the accounts with money, folds the rest and totals what is below zero", () => {
    const result = shares(accounts, 2);
    expect(result.top.map((s) => [s.appId, s.share])).toEqual([
      ["a", 0.6],
      ["b", 0.3],
    ]);
    expect(result.other).toEqual({ count: 1, value: 100, share: 0.1 });
    expect(result.belowZero).toBe(-250);
  });
});

describe("idrOnAccount", () => {
  const idr = idrOnAccount([{ appId: "usd", currency: "USD" }], { USD: 16_000 });
  it("turns an amount on an account into IDR, an unknown account as IDR", () => {
    expect(idr("usd", 2)).toBe(32_000);
    expect(idr(null, 5)).toBe(5);
  });
  it("gives null for a currency without a rate", () => expect(idrOnAccount([{ appId: "usd", currency: "USD" }], {})("usd", 1)).toBeNull());
});
