import { BellIcon } from "lucide-react";
import { TitleWithTip } from "@/components/info-tip";
import Link from "next/link";
import { ChevronRightIcon, RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { buttonVariants } from "@/components/ui/button";
import { localizePath, type Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import type { SyncNotice as SyncNoticeData } from "@/features/sync";
import type { DashboardData } from "./dashboard.data";
import { Shortcuts as ShortcutsCard } from "./shortcuts";

// The pieces Home's phone and desktop layouts share (DESIGN.md §5). Server components only.

export function Greeting({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <header className="flex flex-col gap-0.5">
      <p className="text-sm text-muted-foreground">{t.greeting.replace("{name}", data.firstName)}</p>
      <h1 className="font-heading text-xl font-semibold">{t.title}</h1>
    </header>
  );
}

/** Phone only: the way to Notifications, with how many reminders are still unread (antislop audit 012 #1). */
export function NotificationBell({ data }: { data: DashboardData }) {
  const unread = data.attention.filter((item) => item.kind !== "budget" && item.reminder?.unread).length;
  const name = data.messages.nav.items.notifications;
  return (
    <Link
      href={localizePath(data.locale, "/notifications")}
      aria-label={unread ? `${name}: ${data.messages.dashboard.unreadCount.replace("{count}", String(unread))}` : name}
      className="relative flex size-11 shrink-0 items-center justify-center rounded-full border bg-card outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <BellIcon className="size-5" aria-hidden />
      {unread > 0 && (
        <span aria-hidden className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1 text-xs font-medium text-background tabular-nums">
          {unread}
        </span>
      )}
    </Link>
  );
}

/**
 * Admins only: the sync with the spreadsheets or the server needs a look (features/sync/sync.rules.ts). On Home it
 * is one line that opens Notifications, where the whole notice and its button are (owner 2026-12-18: the numbers
 * come first, a three-line alert pushed them below the first screen).
 */
export function SyncNotice({ data }: { data: DashboardData }) {
  const notice = data.syncNotice;
  if (!notice) return null;
  const t = data.messages.dashboard.sync;
  const problem = notice.kind !== "notImported";
  const title = notice.kind === "errors" ? t.titleErrors : notice.kind === "writes" ? t.titleWrites : problem ? t.titleProblem : t.titleImport;
  return (
    <Link
      href={localizePath(data.locale, "/notifications")}
      role={problem ? "alert" : "status"}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
        problem ? "border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10" : "bg-card hover:bg-accent",
      )}
    >
      {problem ? <TriangleAlertIcon aria-hidden className="size-4 shrink-0" /> : <RefreshCwIcon aria-hidden className="size-4 shrink-0" />}
      <span className="min-w-0 flex-1 truncate">{title}</span>
      <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
    </Link>
  );
}

/**
 * The notice itself, on Home and on the notifications page. Each one says what to do (owner 2026-12-09):
 * the button goes where it is done.
 */
export function SyncNoticeView({
  notice,
  t,
  locale,
  canOpenLog,
}: {
  notice: SyncNoticeData;
  t: DashboardData["messages"]["dashboard"]["sync"];
  locale: Locale;
  canOpenLog: boolean;
}) {
  if (notice.kind === "errors") {
    return (
      <Alert variant="destructive" role="alert">
        <TriangleAlertIcon aria-hidden />
        <AlertTitle>{t.titleErrors}</AlertTitle>
        <AlertDescription>{t.errors.replace("{count}", String(notice.count))}</AlertDescription>
        {canOpenLog && (
          <AlertAction>
            <Link href={localizePath(locale, "/settings/developer")} className={buttonVariants({ variant: "outline" })}>
              {t.openLog}
            </Link>
          </AlertAction>
        )}
      </Alert>
    );
  }
  const text =
    notice.kind === "writes"
      ? t.writesGaveUp.replace("{gaveUp}", String(notice.gaveUp))
      : notice.kind === "failed"
      ? t.failed.replace("{tabs}", notice.tabs.join(", "))
      : notice.kind === "stuck" || notice.kind === "dropsSkipped"
        ? t[notice.kind].replace("{count}", String(notice.count))
        : notice.kind === "stale"
          ? t.stale.replace("{hours}", String(notice.hours))
          : t.notImported;
  const problem = notice.kind !== "notImported";
  return (
    <Alert variant={problem ? "destructive" : "default"} role={problem ? "alert" : "status"}>
      {problem ? <TriangleAlertIcon aria-hidden /> : <RefreshCwIcon aria-hidden />}
      <AlertTitle>{notice.kind === "writes" ? t.titleWrites : problem ? t.titleProblem : t.titleImport}</AlertTitle>
      <AlertDescription>{text}</AlertDescription>
      <AlertAction>
        <Link href={localizePath(locale, "/settings/spreadsheets")} className={buttonVariants({ variant: "outline" })}>
          {t.open}
        </Link>
      </AlertAction>
    </Alert>
  );
}

/** Phone only: the shortcuts card with its title and See more (features/dashboard/shortcuts.tsx). */
export function Shortcuts({ data, children }: { data: DashboardData; children?: React.ReactNode }) {
  const { messages: m } = data;
  return (
    <ShortcutsCard
      locale={data.locale}
      text={{
        title: m.dashboard.shortcuts,
        seeMore: m.dashboard.seeMore,
        add: m.dashboard.shortcutsAdd,
        open: m.dashboard.shortcutsOpen,
        close: m.common.close,
        labels: {
          expense: m.dashboard.addExpense,
          income: m.dashboard.addIncome,
          transfer: m.dashboard.transfer,
          recurring: m.nav.items.recurring,
          budget: m.nav.items.budget,
          debts: m.nav.items.debts,
          fuel: m.nav.items.fuel,
          maintenance: m.nav.items.maintenance,
          todo: m.nav.items.todo,
          dates: m.nav.items.importantDates,
        },
      }}
    >
      {children}
    </ShortcutsCard>
  );
}

export function SectionHeader({
  id,
  title,
  href,
  more,
  children,
  tip,
  aboutLabel,
  soon,
  action,
}: {
  id: string;
  title: string;
  /** "See all" and where it goes; a card whose page is not built yet has none. */
  href?: string;
  more?: string;
  children?: React.ReactNode;
  /** An explanation, in an info tip after the title (Clean screens, DESIGN.md §5). */
  tip?: string;
  aboutLabel?: string;
  /** A See all whose page is not built yet: shown, disabled, with this reason. */
  soon?: string;
  /** A control of the card's own in "See all"'s place. */
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <TitleWithTip as="h2" id={id} title={title} tip={tip} aboutLabel={aboutLabel ?? title} className="font-heading text-base font-semibold" />
        {children}
      </div>
      {action}
      {!href && soon && more && (
        <span aria-disabled="true" title={soon} className="-my-2 flex min-h-11 cursor-not-allowed items-center gap-0.5 px-2 text-sm text-muted-foreground">
          {more}
          <span className="sr-only">({soon})</span>
          <ChevronRightIcon className="size-4" />
        </span>
      )}
      {href && (
        <Link
          href={href}
          className="-my-2 flex min-h-11 items-center gap-0.5 rounded-lg px-2 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {more}
          <ChevronRightIcon className="size-4" />
        </Link>
      )}
    </div>
  );
}
