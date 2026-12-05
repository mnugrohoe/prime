import "server-only";
import { cache } from "react";
import type { Currency, Person } from "@/lib/domain";
import { getRates } from "@/features/exchange-rates";
import { getLedger } from "@/features/transactions";
import { accountModel } from "./account.model";
import { withBalance, type Account, type AccountType, type AccountWithBalance } from "./account.rules";

// Read side of accounts (R1.4). Balances are summed from the rows, never read from the formula column.

export const listAccounts = cache(async (): Promise<Account[]> => {
  const rows = await (await accountModel()).findMany({ orderBy: { field: "name", dir: "asc" } });
  return rows.map((row) => ({
    appId: row.id,
    name: row.name,
    currency: row.curr as Currency,
    type: row.type as AccountType,
    person: (row.person ?? null) as Person | null,
    creditLimit: row.credit_limit ?? null,
    statementDay: row.statement_day ?? null,
    dueDay: row.due_day ?? null,
    target: row.target ?? null,
    remarks: row.remarks ?? "",
    logo: row.logo ?? "",
    color: row.color ?? "",
    active: row.active,
  }));
});

export const listAccountsWithBalances = cache(async (): Promise<AccountWithBalance[]> => {
  const [accounts, ledger, rates] = await Promise.all([listAccounts(), getLedger(), getRates()]);
  return accounts.map((account) => {
    const sums = ledger.accounts[account.appId] ?? { balance: 0, rowCount: 0 };
    return withBalance(account, sums.balance, sums.rowCount, rates);
  });
});

export async function getAccountWithBalance(appId: string): Promise<AccountWithBalance | null> {
  return (await listAccountsWithBalances()).find((a) => a.appId === appId) ?? null;
}
