"use client";

import { useState } from "react";
import { BellIcon, CalendarDaysIcon, ClipboardListIcon, CreditCardIcon, ReceiptTextIcon, ServerIcon, TargetIcon, WrenchIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Messages } from "@/lib/i18n/messages";
import type { NumberFormat } from "@/lib/money";
import { doneButton, itemTitle, PayButton, type AttentionItem } from "@/features/dashboard/client";
import type { Locale } from "@/lib/i18n/config";
import { NotificationList } from "./notification-list";
import { categoryCounts, inCategory, NOTIFICATION_LIMIT, visibleCategories, type NotificationCategory } from "./notification.rules";

// The notifications page (owner 2026-12-09, reworked 2026-12-18): a nav by category (underlined tabs,
// DESIGN.md §9), each with its count and its latest NOTIFICATION_LIMIT items in sections (NotificationList);
// the server's problem, for Admins, is the one red notice, above the list; a bill's Pay opens the entry form here.

const icons: Record<NotificationCategory, typeof BellIcon> = { all: BellIcon, bills: ReceiptTextIcon, cards: CreditCardIcon, services: WrenchIcon, dates: CalendarDaysIcon, todos: ClipboardListIcon, budgets: TargetIcon, system: ServerIcon };

export function NotificationsPanel({
  items,
  system,
  format,
  locale,
  t,
  attention,
  appLocale,
  failed,
}: {
  items: AttentionItem[];
  /** The Admin's notice about saves and the spreadsheets, drawn on the server; null for everyone else. */
  system: React.ReactNode | null;
  format: NumberFormat;
  /** Intl locale, `en-GB`. */
  locale: string;
  t: Messages["notifications"];
  attention: Messages["dashboard"]["attention"];
  appLocale: Locale;
  /** Shown when "Done" could not be saved. */
  failed: string;
}) {
  const counts = categoryCounts(items, system !== null);
  const categories = visibleCategories(counts);
  const [category, setCategory] = useState<NotificationCategory>("all");

  const list = (shown: AttentionItem[]) => (
    <NotificationList
      items={shown}
      format={format}
      locale={locale}
      text={attention}
      t={t}
      limit={NOTIFICATION_LIMIT}
      doneButton={doneButton(attention.done, failed)}
      title={itemTitle(appLocale)}
      payButton={(bill) => <PayButton bill={bill} label={attention.pay} />}
    />
  );

  return (
    <Tabs value={category} onValueChange={(value) => setCategory(value as NotificationCategory)} className="flex flex-col gap-4">
      {/* an icon over each category with its count on it, to read at a glance (owner 2026-12-17) */}
      <TabsList aria-label={t.nav} className="h-auto! max-w-full items-stretch overflow-x-auto">
        {categories.map((c) => {
          const Icon = icons[c];
          return (
            <TabsTrigger key={c} value={c} className="h-auto! min-w-20 flex-col gap-1 py-2 text-xs">
              <span className="relative">
                <Icon aria-hidden className="size-5" />
                {counts[c] > 0 && <span className="absolute -top-1.5 left-3 min-w-5 rounded-full bg-primary px-1 text-center text-xs leading-5 text-primary-foreground tabular-nums">{counts[c]}</span>}
              </span>
              {t.categories[c]}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {categories.map((c) => (
        <TabsContent key={c} value={c} className="flex flex-col gap-2">
          {(c === "all" || c === "system") && system}
          {c === "system" ? null : c === "all" && items.length === 0 && system ? null : list(inCategory(items, c))}
        </TabsContent>
      ))}
      <p className="text-xs text-muted-foreground">{t.limit.replace("{count}", String(NOTIFICATION_LIMIT))}</p>
    </Tabs>
  );
}
