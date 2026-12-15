"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Messages } from "@/lib/i18n/messages";
import type { NumberFormat } from "@/lib/money";
import { AttentionList, doneButton, itemTitle, PayButton, type AttentionItem } from "@/features/dashboard/client";
import type { Locale } from "@/lib/i18n/config";
import { categoryCounts, inCategory, NOTIFICATION_LIMIT, visibleCategories, type NotificationCategory } from "./notification.rules";

// The notifications page's list (owner 2026-12-09): a nav by category (underlined tabs, DESIGN.md §9), each
// with its count and its latest NOTIFICATION_LIMIT items; a bill's Pay opens the entry form here.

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
    <AttentionList
      items={shown}
      format={format}
      locale={locale}
      text={attention}
      limit={NOTIFICATION_LIMIT}
      grouped
      doneButton={doneButton(attention.done, failed)}
      title={itemTitle(appLocale)}
      payButton={(bill) => <PayButton bill={bill} label={attention.pay} />}
    />
  );

  return (
    <Tabs value={category} onValueChange={(value) => setCategory(value as NotificationCategory)} className="flex flex-col gap-4">
      <TabsList aria-label={t.nav} className="max-w-full overflow-x-auto">
        {categories.map((c) => (
          <TabsTrigger key={c} value={c}>
            {t.categories[c]}
            <span className="text-xs text-muted-foreground tabular-nums">{counts[c]}</span>
          </TabsTrigger>
        ))}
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
