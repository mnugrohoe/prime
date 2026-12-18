import "server-only";
import { cache } from "react";
import type { Currency, Person } from "@/lib/domain";
import { cardInstallments, listDebts } from "@/features/debts";
import { getRates } from "@/features/exchange-rates";
import { listRecurring } from "@/features/recurring";
import { getLedger } from "@/features/transactions";
import { accountModel } from "./account.model";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { withBalance, type Account, type AccountType, type AccountWithBalance } from "./account.rules";

// Read side of accounts (R1.4). Balances are summed from the rows, never read from the formula column.

// an arrow: the cached function below is only defined once the module has run
export const listAccounts = cache(() => readAccounts());

async function readAccounts(): Promise<Account[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("accounts.list", async () => {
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
}

export const listAccountsWithBalances = cache(async (): Promise<AccountWithBalance[]> => {
  const [accounts, ledger, rates, debts, bills] = await Promise.all([listAccounts(), getLedger(), getRates(), listDebts(), listRecurring()]);
  const installments = cardInstallments(debts, ledger.debts, bills);
  return accounts.map((account) => {
    const sums = ledger.accounts[account.appId] ?? { balance: 0, rowCount: 0 };
    return withBalance(account, sums.balance, sums.rowCount, rates, installments[account.appId], sums.scheduled);
  });
});

export async function getAccountWithBalance(appId: string): Promise<AccountWithBalance | null> {
  return (await listAccountsWithBalances()).find((a) => a.appId === appId) ?? null;
}
