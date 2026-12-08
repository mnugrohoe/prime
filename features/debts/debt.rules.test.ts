import { describe, expect, it } from "vitest";
import { debtCategoryName, debtProgress } from "./debt.rules";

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
