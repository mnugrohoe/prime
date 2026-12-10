import type { Metadata } from "next";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { requireDeveloper } from "@/features/auth";
import { DesignSystemNav } from "./design-system-nav";
import { DesignSystemShowcase } from "./design-system-showcase";

// The design system page (owner request 2026-12-05): every component Prime uses with its variants,
// grouped by category with a contents list. Developers only, like the design draft.

export async function generateMetadata(): Promise<Metadata> {
  const { designSystem } = await getMessages();
  return { title: designSystem.title };
}

export async function DesignSystemScreen() {
  const [messages, locale] = await Promise.all([getMessages(), getLocale(), requireDeveloper()]);
  const t = messages.designSystem;
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold">{t.title}</h1>
        <p className="max-w-prose text-sm text-muted-foreground">{t.description}</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[180px_minmax(0,1fr)]">
        <DesignSystemNav t={t} />
        <DesignSystemShowcase
          text={{
            t,
            common: messages.common,
            people: messages.people,
            types: messages.transactionTypes,
            tx: messages.transactions,
            states: messages.states,
            nav: messages.nav.items,
            reconcile: messages.accounts.reconcile.button,
            accounts: messages.accounts,
            accountTypes: messages.accountTypes,
            dashboard: messages.dashboard,
            tabBar: { ...messages.nav.tabs, locale },
          }}
        />
      </div>
    </div>
  );
}
