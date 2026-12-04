// Fixed values shared by every feature (docs/04-DATABASE.md §1 and §5). Pure, no server code.

/** Who a row belongs to (Q76). A login has a default; `Bersama` (together) is only picked by hand. */
export const persons = ["Suami", "Istri", "Bersama", "Kids"] as const;
export type Person = (typeof persons)[number];

/** Category types. The transaction's type comes from its category, never typed on the row. */
export const transactionTypes = [
  "EXPENSE",
  "INCOME",
  "TRANSFER_IN",
  "TRANSFER_OUT",
  "OFFICE_INCOME",
  "OFFICE_EXPENSE",
] as const;
export type TransactionType = (typeof transactionTypes)[number];

const adding: ReadonlySet<TransactionType> = new Set(["INCOME", "TRANSFER_IN", "OFFICE_INCOME"]);

/** +1 for types that add to the account balance, -1 for types that subtract. */
export function signOf(type: TransactionType): 1 | -1 {
  return adding.has(type) ? 1 : -1;
}

/** Office rows count in balances but not in wealth or normal reports (Q59). */
export function isOffice(type: TransactionType): boolean {
  return type === "OFFICE_INCOME" || type === "OFFICE_EXPENSE";
}

export function isTransfer(type: TransactionType): boolean {
  return type === "TRANSFER_IN" || type === "TRANSFER_OUT";
}

/** Currencies in use (PRD §3): ISO codes in the data, `Rp` only on screen (Q47). */
export const currencies = ["IDR", "USD"] as const;
export type Currency = (typeof currencies)[number];
export const BASE_CURRENCY: Currency = "IDR";
