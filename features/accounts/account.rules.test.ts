import { describe, expect, it } from "vitest";
import { remainingOf, splitEmpty, typeFields, withBalance, type Account } from "./account.rules";
import { spentIdr } from "@/features/analytics-accounts/analytics-account.rules";

const account = (over: Partial<Account> = {}): Account => ({
  appId: "a1",
  name: "BCA",
  currency: "IDR",
  type: "BANK",
  person: null,
  creditLimit: null,
  statementDay: null,
  dueDay: null,
  target: null,
  remarks: "",
  logo: "",
  color: "",
  active: true,
  ...over,
});

describe("remainingOf", () => {
  it("is the limit left on a card: spending makes the balance negative", () => {
    expect(remainingOf({ type: "CREDIT_CARD", creditLimit: 10_000_000, target: null }, -2_500_000)).toBe(7_500_000);
  });

  it("is the target still to go on savings", () => {
    expect(remainingOf({ type: "SAVINGS", creditLimit: null, target: 70_000_000 }, 31_266_666)).toBe(38_733_334);
  });

  it("is null for other types or without a limit or target", () => {
    expect(remainingOf({ type: "BANK", creditLimit: 5, target: 5 }, 1)).toBeNull();
    expect(remainingOf({ type: "CREDIT_CARD", creditLimit: null, target: null }, -1)).toBeNull();
    expect(remainingOf({ type: "SAVINGS", creditLimit: null, target: null }, 1)).toBeNull();
  });
});

describe("withBalance", () => {
  it("rounds the balance to the currency and converts it at the current rate", () => {
    const usd = withBalance(account({ currency: "USD" }), 10.005, 3, { IDR: 1, USD: 16_200 });
    expect(usd.balance).toBe(10.01);
    expect(usd.balanceIdr).toBe(162_162);
    expect(usd.rowCount).toBe(3);
  });

  it("leaves the IDR value empty when the currency has no rate yet", () => {
    expect(withBalance(account({ currency: "USD" }), 5, 1, { IDR: 1 }).balanceIdr).toBeNull();
  });

  it("rounds IDR to sen", () => {
    expect(withBalance(account(), 65_252.789, 1, { IDR: 1 }).balance).toBe(65_252.79);
  });
});

describe("typeFields", () => {
  const all = { creditLimit: 1, statementDay: 2, dueDay: 3, target: 4 };
  it("keeps the card fields on a card and the target on savings only", () => {
    expect(typeFields("CREDIT_CARD", all)).toEqual({ creditLimit: 1, statementDay: 2, dueDay: 3, target: null });
    expect(typeFields("SAVINGS", all)).toEqual({ creditLimit: null, statementDay: null, dueDay: null, target: 4 });
    expect(typeFields("CASH", all)).toEqual({ creditLimit: null, statementDay: null, dueDay: null, target: null });
  });
});

describe("analytics spentIdr", () => {
  it("counts expenses up and refunds down", () => {
    expect(spentIdr([-100_000, -50_000, 20_000])).toBe(130_000);
    expect(spentIdr([])).toBe(0);
  });
});

describe("splitEmpty", () => {
  it("folds the accounts at exactly zero and keeps the order of the rest", () => {
    const rows = [{ id: "a", balance: 5 }, { id: "b", balance: 0 }, { id: "c", balance: -2 }, { id: "d", balance: 0 }];
    expect(splitEmpty(rows)).toEqual({ withMoney: [rows[0], rows[2]], empty: [rows[1], rows[3]] });
  });
});
