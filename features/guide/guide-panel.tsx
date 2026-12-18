import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";

// The guide (owner, 2026-12-14; docs/02-DESIGN.md §3.4): one block per task, a few numbered steps and a
// button to the page. Buttons and fields are named with the screens' own message keys ({repay} and the
// like), so a renamed button is renamed here too. Each block has an id, for a link straight to it.

const topics = [
  { key: "installment", page: "debts", path: "/debts" },
  { key: "debt", page: "debts", path: "/debts" },
  { key: "analytics", page: "analyticsAccounts", path: "/analytics-accounts" },
] as const;

export function GuidePanel({ messages, locale }: { messages: Messages; locale: Locale }) {
  const t = messages.settings.guide;
  const pages = messages.nav.items;
  const names: Record<string, string> = {
    debts: pages.debts,
    analytics: pages.analyticsAccounts,
    profile: pages.profile,
    newInstallment: messages.debts.installment.add,
    addDebt: messages.debts.add,
    principal: messages.debts.setStart,
    repay: messages.debts.repay,
    increase: messages.debts.more,
    addAnalytics: messages.analyticsAccounts.add,
    more: messages.transactions.moreFields,
    install: messages.settings.install.open,
  };
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (all, key: string) => names[key] ?? all);

  return (
    <div className="flex flex-col gap-4">
      {topics.map(({ key, page, path }) => (
        <section key={key} id={key} aria-labelledby={`guide-${key}`} className="flex scroll-mt-16 flex-col gap-3 rounded-xl border bg-card shadow-card p-4">
          <h2 id={`guide-${key}`} className="text-sm font-medium">
            {t[key].title}
          </h2>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm marker:text-muted-foreground">
            {Object.values(t[key].steps).map((step) => (
              <li key={step}>{fill(step)}</li>
            ))}
          </ol>
          <Link href={localizePath(locale, path)} className={buttonVariants({ variant: "outline", className: "h-11 self-start md:h-9" })}>
            {t.open.replace("{page}", pages[page])}
          </Link>
        </section>
      ))}
      <p className="text-sm text-muted-foreground">{fill(t.install)}</p>
    </div>
  );
}
