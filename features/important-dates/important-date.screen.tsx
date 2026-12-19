import type { Metadata } from "next";
import { TitleWithTip } from "@/components/info-tip";
import { requireSession } from "@/features/auth";
import { listMembers } from "@/features/users";
import { todayIn, toIsoDay } from "@/lib/dates";
import { intlLocales } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { ImportantDatesPanel } from "./important-dates-panel";
import { listImportantDates } from "./important-date.queries";
import { nextOccurrence } from "./important-date.rules";

// Important dates (R4.1, 10: 3.5 #1; docs/02-DESIGN.md §3.15): birthdays, documents and vehicle dates.

export async function generateMetadata(): Promise<Metadata> {
  const { importantDates } = await getMessages();
  return { title: importantDates.title };
}

export async function ImportantDatesScreen() {
  const user = await requireSession();
  const [messages, locale, dates, members] = await Promise.all([getMessages(), getLocale(), listImportantDates(), listMembers()]);
  const today = todayIn(user.timezone);
  // soonest first; passed and switched-off ones last
  const rows = dates
    .map((date) => {
      const next = nextOccurrence(date, today);
      return { ...date, next: next ? toIsoDay(next) : null };
    })
    .sort((a, b) => Number(b.active) - Number(a.active) || (a.next ?? "9999").localeCompare(b.next ?? "9999"));
  const { title, description } = messages.importantDates;
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <ImportantDatesPanel
        heading={<TitleWithTip title={title} tip={description} aboutLabel={messages.common.aboutTip.replace("{title}", title)} className="font-heading text-xl font-semibold" />}
        dates={rows}
        today={toIsoDay(today)}
        // ids and names only: the rest of a member never reaches the browser
        members={members.map((m) => ({ id: m.id, name: m.displayName }))}
        me={user.id}
        locale={intlLocales[locale]}
        text={{ t: messages.importantDates, common: messages.common, errors: messages.errors }}
      />
    </div>
  );
}
