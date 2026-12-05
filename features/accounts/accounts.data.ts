import { notFound } from "next/navigation";
import { loadAccountsContext } from "./accounts-parts";
import { getAccountWithBalance, listAccountsWithBalances } from "./account.queries";

// The accounts pages' data (R1.4), read once for the phone and the desktop layout (DESIGN.md §5).

export async function loadAccounts() {
  // the session first: it makes the render request-time before any Sheets read (Cache Components)
  const context = await loadAccountsContext();
  const accounts = await listAccountsWithBalances();
  const active = accounts.filter((a) => a.active);
  return {
    ...context,
    accounts,
    active,
    inactive: accounts.filter((a) => !a.active),
    total: active.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0),
  };
}

export async function loadAccount(id: string) {
  const context = await loadAccountsContext();
  const account = await getAccountWithBalance(id);
  if (!account) notFound();
  return { ...context, account };
}

export type AccountsData = Awaited<ReturnType<typeof loadAccounts>>;
export type AccountData = Awaited<ReturnType<typeof loadAccount>>;
