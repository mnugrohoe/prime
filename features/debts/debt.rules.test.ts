import { describe, expect, it } from "vitest";
import { addMonths, cardDebts, cardInstallments, debtCategoryName, debtProgress, installmentEntries, installmentPlan } from "./debt.rules";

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
