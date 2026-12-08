// Debts: money borrowed or lent (docs/04-DATABASE.md §3). Pure, shared by the model, the schema and the
// Debts page.

export const debtTypes = ["BORROWED", "LENT"] as const;
export type DebtType = (typeof debtTypes)[number];

/** A row linked to a debt, as the ledger keeps it (features/transactions DebtRow). */
export interface DebtEntry {
  appId: string;
  day: string;
  amount: number;
  income: boolean;
}

export interface DebtProgress {
  /** The amount on the debt plus every later row that moved money the debt's way ("Record more"). */
  principal: number;
  /** Rows that moved money back: expense rows on a borrowed debt, income rows on a lent one (Q66). */
  repaid: number;
  /** Principal less repaid, never below 0. */
  remaining: number;
  settled: boolean;
}

/**
 * Where a debt stands, from its rows (Q66). For BORROWED, income rows are money received and expense rows
 * are repayments; for LENT, expense rows are money lent and income rows repayments received. The row the
 * debt started with (`initialTransactionAppId`) is the amount itself, so it is not counted again.
 * The spreadsheet's `payment` column adds every linked row, so it reads more money as a repayment; this
 * is what the app shows.
 */
export function debtProgress(
  debt: { type: DebtType; amount: number; initialTransactionAppId: string | null },
  rows: DebtEntry[],
): DebtProgress {
  let more = 0;
  let repaid = 0;
  for (const row of rows) {
    if (row.appId && row.appId === debt.initialTransactionAppId) continue;
    const towardsDebt = debt.type === "BORROWED" ? row.income : !row.income;
    if (towardsDebt) more += row.amount;
    else repaid += row.amount;
  }
  const principal = debt.amount + more;
  const remaining = Math.max(0, principal - repaid);
  return { principal, repaid, remaining, settled: remaining <= 0 };
}

/** The category a new row takes: a repayment, or more money the debt's way (Q66). */
export function debtCategoryName(type: DebtType, action: "repay" | "more"): "Loan Expense" | "Loan Income" {
  const outgoing = type === "BORROWED" ? action === "repay" : action === "more";
  return outgoing ? "Loan Expense" : "Loan Income";
}
