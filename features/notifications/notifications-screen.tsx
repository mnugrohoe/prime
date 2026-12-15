import type { Metadata } from "next";
import { getMessages } from "@/lib/i18n/dictionaries";
import { intlLocales } from "@/lib/i18n/config";
import { loadAttention, SyncNoticeView } from "@/features/dashboard";
import { HomeEntryProvider } from "@/features/dashboard/client";
import { NotificationsPanel } from "./notifications-panel";

// Notifications (owner 2026-12-09): everything that needs a look, by category: bills due and overdue,
// card payments, budgets gone over, and for Admins the notice about saves and the spreadsheets. Home's
// Needs attention shows the first five; See all opens this page.

export async function generateMetadata(): Promise<Metadata> {
  const { notifications } = await getMessages();
  return { title: notifications.title };
}

export async function NotificationsScreen() {
  const data = await loadAttention();
  const { messages } = data;
  return (
    <HomeEntryProvider entry={data.entry}>
      <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
        <header className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold">{messages.notifications.title}</h1>
          <p className="text-sm text-muted-foreground">{messages.notifications.description}</p>
        </header>
        <NotificationsPanel
          items={data.items}
          system={
            data.syncNotice ? (
              <SyncNoticeView notice={data.syncNotice} t={messages.dashboard.sync} locale={data.locale} canOpenLog={data.canOpenLog} />
            ) : null
          }
          format={data.format}
          locale={intlLocales[data.locale]}
          t={messages.notifications}
          attention={messages.dashboard.attention}
          appLocale={data.locale}
          failed={messages.errors.STORAGE}
        />
      </div>
    </HomeEntryProvider>
  );
}
