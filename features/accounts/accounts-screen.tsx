import type { Metadata } from "next";
import { getDevice } from "@/lib/device";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireSession } from "@/features/auth";
import { getAccountWithBalance } from "./account.queries";
import { loadAccount, loadAccounts } from "./accounts.data";
import { AccountDetailDesktop, AccountsDesktop } from "./accounts.desktop";
import { AccountDetailPhone, AccountsPhone } from "./accounts.phone";

// Accounts (R1.4, docs/02-DESIGN.md §3.8): every account with its balance summed from its rows, and
// one account's page with its transactions. One data loader, one layout per device (DESIGN.md §5).
// Reconcile (R1.8) is in reconcile-screen.tsx.

export async function generateMetadata(): Promise<Metadata> {
  const { accounts } = await getMessages();
  return { title: accounts.title };
}

export async function AccountsScreen() {
  const data = await loadAccounts();
  return (await getDevice()) === "phone" ? <AccountsPhone data={data} /> : <AccountsDesktop data={data} />;
}

type DetailParams = Promise<{ id: string }>;

export async function generateDetailMetadata({ params }: { params: DetailParams }): Promise<Metadata> {
  await requireSession();
  const [{ accounts: t }, account] = await Promise.all([getMessages(), getAccountWithBalance((await params).id)]);
  return { title: account ? `${account.name} · ${t.title}` : t.title };
}

export async function AccountDetailScreen({ params }: { params: DetailParams }) {
  const data = await loadAccount((await params).id);
  return (await getDevice()) === "phone" ? <AccountDetailPhone data={data} /> : <AccountDetailDesktop data={data} />;
}
