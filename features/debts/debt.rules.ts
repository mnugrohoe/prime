// Debts: money borrowed or lent (docs/04-DATABASE.md §3). Pure, shared by the model and the schema.

export const debtTypes = ["BORROWED", "LENT"] as const;
export type DebtType = (typeof debtTypes)[number];
