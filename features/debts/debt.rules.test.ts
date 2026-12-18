import { describe, expect, it } from "vitest";
import { addMonths, cardDebts, cardInstallments, debtCategoryName, debtNetByDay, debtProgress, installmentEntries, installmentPlan, openDebtNet, openDebtSides } from "./debt.rules";

const row = (appId: string, amount: number, income: boolean) => ({ appId, day: "2026-12-01", amount, income });

describe("debtProgress", () => {
  it("counts expense rows as repayments of a borrowed debt and skips the row it started with", () => {
    const p = debtProgress({ type: "BORROWED", amount: 10_000_000, initialTransactionAppId: "a" }, [
      row("a", 10_000_000, true),
      row("b", 2_000_000, false),
      row("c", 2_000_000, false),
    ]);
    expect(p).toEqual({ principal: 10_000_000, repaid: 4_000_000, remaining: 6_000_000, settled: false });
  });

  it("adds money received later to a borrowed debt", () => {
    const p = debtProgress({ type: "BORROWED", amount: 1_000_000, initialTransactionAppId: null }, [row("b", 500_000, true)]);
    expect(p.principal).toBe(1_500_000);
    expect(p.remaining).toBe(1_500_000);
  });

  it("counts income rows as repayments of a lent debt and stops at zero", () => {
    const p = debtProgress({ type: "LENT", amount: 2_000_000, initialTransactionAppId: null }, [
      row("x", 1_500_000, true),
      row("y", 800_000, true),
    ]);
    expect(p).toEqual({ principal: 2_000_000, repaid: 2_300_000, remaining: 0, settled: true });
  });
});

describe("debtCategoryName", () => {
  it("pays back with Loan Expense and borrows more with Loan Income", () => {
    expect(debtCategoryName("BORROWED", "repay")).toBe("Loan Expense");
    expect(debtCategoryName("BORROWED", "more")).toBe("Loan Income");
    expect(debtCategoryName("LENT", "repay")).toBe("Loan Income");
    expect(debtCategoryName("LENT", "more")).toBe("Loan Expense");
  });
});

const utc = (day: string) => new Date(`${day}T00:00:00Z`);

describe("installmentPlan", () => {
  it("ends on the last monthly charge, on the month's last day when it is shorter", () => {
    expect(addMonths(utc("2026-01-31"), 1)).toEqual(utc("2026-02-28"));
    expect(installmentPlan(500_000, 12, utc("2026-12-14"))).toEqual({ total: 6_000_000, endDate: utc("2027-11-14") });
  });
});

describe("installmentEntries", () => {
  const plan = {
    name: "Bike",
    monthly: 1_000_000,
    adminFee: 1_000_000,
    adminCategoryAppId: "fees",
    categoryAppId: "installments",
    accountAppId: "card",
    firstDate: utc("2026-01-12"),
  };
  const links = { billAppId: "bill", debtAppId: "debt" };

  it("writes the fee outside the debt and links each due charge to the bill and the debt", () => {
    const [fee, charge] = installmentEntries(plan, links, [utc("2026-01-12")]);
    expect(fee).toEqual({ person: "Bersama", accountAppId: "card", date: utc("2026-01-12"), categoryAppId: "fees", amount: 1_000_000, description: "Bike (admin)" });
    expect(charge).toMatchObject({ amount: 1_000_000, categoryAppId: "installments", recurringAppId: "bill", debtAppId: "debt" });
  });

  it("writes nothing without a fee before the first charge is due", () => {
    expect(installmentEntries({ ...plan, adminFee: null }, links, [])).toEqual([]);
  });
});

describe("cardInstallments", () => {
  const debt = { appId: "d", type: "BORROWED" as const, amount: 6_000_000, initialTransactionAppId: null };

  it("counts what is still open on the card that pays the bill, once per debt", () => {
    const bills = [
      { accountAppId: "card", debtAppId: "d" },
      { accountAppId: "card", debtAppId: "d" },
      { accountAppId: "bank", debtAppId: null },
    ];
    expect(cardInstallments([debt], { d: [row("a", 500_000, false)] }, bills)).toEqual({ card: 5_500_000 });
  });

  it("leaves out money lent and debts without a bill", () => {
    expect(cardInstallments([{ ...debt, type: "LENT" }], {}, [{ accountAppId: "card", debtAppId: "d" }])).toEqual({});
    expect(cardInstallments([debt], {}, [])).toEqual({});
  });
});

describe("wealth netting (Q65)", () => {
  const day = (d: string) => new Date(`${d}T00:00:00Z`);
  const idr = (account: string | null, amount: number) => (account === "usd" ? amount * 16_000 : account === "none" ? null : amount);
  const borrowed = { appId: "b", type: "BORROWED" as const, amount: 10_000_000, date: day("2026-11-01"), accountAppId: "bca", initialTransactionAppId: "t0" };
  const lent = { appId: "l", type: "LENT" as const, amount: 100, date: day("2026-11-10"), accountAppId: "usd", initialTransactionAppId: null };
  const rows = {
    b: [
      { appId: "t0", day: "2026-11-01", amount: 10_000_000, income: true },
      { appId: "t1", day: "2026-12-01", amount: 4_000_000, income: false },
    ],
    l: [{ appId: "t2", day: "2026-12-05", amount: 40, income: true }],
  };

  it("takes the open borrowed amount off and adds the open lent amount, in IDR", () => {
    expect(openDebtNet([borrowed, lent], rows, idr)).toBe(-6_000_000 + 60 * 16_000);
  });

  it("splits the netting into what is owed to the household and what it owes", () => {
    const sides = openDebtSides([borrowed, lent], rows, idr);
    expect(sides).toEqual({ lent: 60 * 16_000, borrowed: 6_000_000 });
    expect(sides.lent - sides.borrowed).toBe(openDebtNet([borrowed, lent], rows, idr));
  });

  it("leaves out a debt whose currency has no rate", () => {
    expect(openDebtNet([{ ...lent, accountAppId: "none" }], rows, idr)).toBe(0);
  });

  it("spreads the same netting over the days the debts moved, and sums to the netting now", () => {
    const byDay = debtNetByDay([borrowed, lent], rows, idr, "2026-12-18");
    expect(Object.fromEntries(byDay)).toEqual({
      "2026-11-01": -10_000_000,
      "2026-11-10": 1_600_000,
      "2026-12-01": 4_000_000,
      "2026-12-05": -640_000,
    });
    expect([...byDay.values()].reduce((a, b) => a + b, 0)).toBe(openDebtNet([borrowed, lent], rows, idr));
  });

  it("stops at today and at zero once a debt is paid off", () => {
    const over = { b: [{ appId: "t1", day: "2026-11-05", amount: 12_000_000, income: false }, { appId: "t3", day: "2027-01-01", amount: 1, income: true }] };
    const byDay = debtNetByDay([{ ...borrowed, initialTransactionAppId: null }], over, idr, "2026-12-18");
    expect(Object.fromEntries(byDay)).toEqual({ "2026-11-01": -10_000_000, "2026-11-05": 10_000_000 });
  });
});

describe("cardDebts", () => {
  const card = (over: Partial<{ appId: string; name: string; type: string; active: boolean; dueDay: number | null; balance: number }>) => ({
    appId: "c",
    name: "Card",
    type: "CREDIT_CARD",
    active: true,
    currency: "IDR" as const,
    dueDay: 5,
    balance: -100,
    ...over,
  });

  it("lists the cards that owe, soonest payment first and those with no due day last", () => {
    const rows = cardDebts(
      [
        card({ appId: "late", name: "B", dueDay: 25 }),
        card({ appId: "none", name: "A", dueDay: null }),
        card({ appId: "soon", name: "C", dueDay: 2, balance: -4_200_000 }),
        card({ appId: "paid", balance: 50 }),
        card({ appId: "closed", active: false }),
        card({ appId: "bank", type: "BANK" }),
      ],
      (day) => `2027-01-${String(day).padStart(2, "0")}`,
    );
    expect(rows.map((r) => r.appId)).toEqual(["soon", "late", "none"]);
    expect(rows[0]).toMatchObject({ owed: 4_200_000, due: "2027-01-02" });
    expect(rows[2].due).toBeNull();
  });
});
