import { notFound } from "next/navigation";
import { listDebts, openDebtNet, openDebtSides } from "@/features/debts";
import { getRates } from "@/features/exchange-rates";
import { getLedger } from "@/features/transactions";
import { loadAccountsContext } from "./accounts-parts";
import { getAccountWithBalance, listAccountsWithBalances } from "./account.queries";
import { readAccountDays, readWealthDays } from "./account-history.queries";
import { accountSeries, idrOnAccount, liveWealth, monthFlows, shares, wealthSeries } from "./account-history.rules";

// The accounts pages' data (R1.4), read once for the phone and the desktop layout (DESIGN.md §5),
// with the charts' series: the stored days from the midnight job and today from the live ledger.

/** Accounts named in the share list before the rest fold into one line. */
const SHARE_LIMIT = 6;
/** Months in an account's money in and out chart. */
const FLOW_MONTHS = 12;

export async function loadAccounts() {
  // the session first: it makes the render request-time before any Sheets read (Cache Components)
  const context = await loadAccountsContext();
  const [accounts, ledger, rates, wealthDays, debts] = await Promise.all([listAccountsWithBalances(), getLedger(), getRates(), readWealthDays(), listDebts()]);
  const active = accounts.filter((a) => a.active);
  // open debts are netted into wealth (Q65): borrowed money is not ours, lent money still is
  const idr = idrOnAccount(accounts, rates);
  const debtNet = openDebtNet(debts, ledger.debts, idr);
  const wealthNow = liveWealth(ledger.flows, accounts, rates, context.today.slice(0, 7), debtNet);
  // its parts, so a negative number explains itself (redesign stage 4): the money in accounts, then the debts
  const sides = openDebtSides(debts, ledger.debts, idr);
  return {
    ...context,
    accounts,
    active,
    inactive: accounts.filter((a) => !a.active),
    total: active.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0),
    wealth: { now: wealthNow, parts: { accounts: Math.round((wealthNow - debtNet) * 100) / 100, ...sides }, series: wealthDays && wealthSeries(wealthDays, context.today, wealthNow) },
    shares: shares(active, SHARE_LIMIT),
  };
}

export async function loadAccount(id: string) {
  const context = await loadAccountsContext();
  const [account, ledger] = await Promise.all([getAccountWithBalance(id), getLedger()]);
  if (!account) notFound();
  // read (and cached) only for an account that exists, so made-up ids in the URL add no cache entries (Cloudflare audit F-7bfcb5f576)
  const days = await readAccountDays(id);
  const month = context.today.slice(0, 7);
  return {
    ...context,
    account,
    history: days && accountSeries(days, context.today, account.balance),
    flows: monthFlows(ledger.flows, account.appId, month, FLOW_MONTHS),
  };
}

export type AccountsData = Awaited<ReturnType<typeof loadAccounts>>;
export type AccountData = Awaited<ReturnType<typeof loadAccount>>;
