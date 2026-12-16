"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useDevice } from "@/components/device";
import { useStates } from "./states-provider";

// Loading skeletons in the shape of each page (owner preference 2026-12-05, DESIGN.md §6): the same
// frame, header and blocks as the page, one per device, so nothing jumps when the content arrives.
// A list or table shows a few skeleton rows. Each page.tsx in app/[locale]/(app)/ uses its own.

function Frame({ children }: { children: React.ReactNode }) {
  const { messages } = useStates();
  const phone = useDevice() === "phone";
  return (
    <div role="status" aria-label={messages.loading} className={`flex flex-col ${phone ? "gap-4 p-4" : "gap-6 px-6 pt-4 pb-8"}`}>
      {children}
    </div>
  );
}

function Title({ description = true }: { description?: boolean }) {
  const phone = useDevice() === "phone";
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-6 w-40" />
      {description && !phone && <Skeleton className="h-4 w-72 max-w-full" />}
    </div>
  );
}

/** Rows of a list: avatar, two lines, an amount on the right. */
function ListRows({ count, framed = true }: { count: number; framed?: boolean }) {
  return (
    <div className={`flex flex-col divide-y ${framed ? "rounded-xl border" : ""}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex min-h-14 items-center gap-3 px-3 py-2.5">
          <Skeleton className="size-6 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

function NetPanel({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-4 rounded-2xl bg-secondary p-5 ${className}`}>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-48" />
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-foreground/10 pt-4">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-24" />
      </div>
    </div>
  );
}

function Tile({ rows, className = "" }: { rows: number; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col overflow-hidden rounded-xl border ${className}`}>
      <div className="flex items-center justify-between border-b px-4 py-3">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-14" />
      </div>
      <ListRows count={rows} framed={false} />
    </div>
  );
}

export function DashboardSkeleton() {
  const phone = useDevice() === "phone";
  return (
    <Frame>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-6 w-24" />
      </div>
      {phone ? (
        <>
          {/* features/dashboard/dashboard.phone.tsx: the net, quick actions in a card, Needs attention, bills and
              budget side by side, net worth and card debt full width, then the accounts (2026-12-17) */}
          <NetPanel />
          <div className="flex flex-col gap-3 rounded-xl border p-4">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <Skeleton className="size-12 rounded-2xl" />
                  <Skeleton className="h-3 w-12" />
                </div>
              ))}
            </div>
          </div>
          <Tile rows={3} />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="col-span-2 h-32 rounded-xl" />
            <Skeleton className="col-span-2 h-28 rounded-xl" />
          </div>
          <Tile rows={4} />
        </>
      ) : (
        <div className="grid grid-cols-12 gap-4">
          {/* Home's rows (features/dashboard/dashboard.desktop.tsx): four stat tiles, net and cash flow, attention and spending, accounts and entries */}
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="col-span-12 h-28 rounded-xl sm:col-span-6 lg:col-span-3" />
          ))}
          <NetPanel className="col-span-12 lg:col-span-4" />
          <Skeleton className="col-span-12 h-80 rounded-xl lg:col-span-8" />
          <Tile rows={4} className="col-span-12 lg:col-span-4" />
          <Tile rows={4} className="col-span-12 lg:col-span-8" />
          <Tile rows={4} className="col-span-12 lg:col-span-4" />
          <Tile rows={4} className="col-span-12 lg:col-span-8" />
        </div>
      )}
    </Frame>
  );
}

function Cards({ count }: { count: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-[1.586] w-full rounded-2xl" />
      ))}
    </div>
  );
}

/** A framed panel with a header and a chart, as on the accounts pages. */
function ChartPanel({ className }: { className?: string }) {
  return (
    <div className={`flex flex-col rounded-xl border ${className ?? ""}`}>
      <div className="flex flex-col gap-1.5 border-b px-4 py-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-48" />
      </div>
      <div className="p-4">
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function AccountsSkeleton() {
  const phone = useDevice() === "phone";
  return (
    <Frame>
      <div className="flex items-end justify-between gap-4">
        <Title />
        <Skeleton className={phone ? "size-11 rounded-lg" : "h-9 w-32 rounded-lg"} />
      </div>
      {phone ? (
        <>
          <div className="flex flex-col gap-2 rounded-2xl bg-secondary p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-44" />
          </div>
          <ChartPanel />
        </>
      ) : (
        // wealth beside where the money is (features/accounts/account-panels.tsx)
        <div className="grid grid-cols-12 gap-4">
          <ChartPanel className="col-span-12 lg:col-span-8" />
          <ChartPanel className="col-span-12 lg:col-span-4" />
        </div>
      )}
      <Skeleton className="h-9 w-40 rounded-lg" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-20" />
        <Cards count={phone ? 2 : 3} />
      </div>
    </Frame>
  );
}

export function AccountDetailSkeleton() {
  const phone = useDevice() === "phone";
  return (
    <Frame>
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-9 w-20 rounded-lg" />
      </div>
      {phone ? (
        <>
          <Skeleton className="aspect-[1.586] w-full max-w-96 rounded-2xl" />
          <ChartPanel />
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-9 w-56" />
          </div>
          {/* balance over time beside month by month, 7:5 as features/accounts/accounts.desktop.tsx */}
          <div className="grid grid-cols-12 gap-4">
            <ChartPanel className="col-span-12 lg:col-span-7" />
            <ChartPanel className="col-span-12 lg:col-span-5" />
          </div>
        </>
      )}
      <TransactionsBody />
    </Frame>
  );
}

/** The transactions list without its page title: the toolbar, then rows or the table. */
function TransactionsBody() {
  const phone = useDevice() === "phone";
  if (phone) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="h-11 flex-1 rounded-lg" />
          <Skeleton className="size-11 rounded-lg" />
          <Skeleton className="size-11 rounded-lg" />
        </div>
        <Skeleton className="h-3 w-16" />
        <ListRows count={8} framed={false} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-9 w-full rounded-lg sm:max-w-xs" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-40 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-9 rounded-lg" />
        ))}
      </div>
      <TableRows count={10} />
    </div>
  );
}

/** Skeleton rows inside a list that is loading (F17): the phone list or the desktop table. */
export function ListSkeleton({ table = false, count = 8 }: { table?: boolean; count?: number }) {
  const { messages } = useStates();
  return (
    <div role="status" aria-label={messages.loading}>
      {table ? <TableRows count={count} /> : <ListRows count={count} framed={false} />}
    </div>
  );
}

/** The transaction table: its header row, then rows in the same columns. */
function TableRows({ count }: { count: number }) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex h-10 items-center gap-4 border-b px-3">
        <Skeleton className="size-4 rounded" />
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 flex-1" />
        <Skeleton className="hidden h-3 w-24 lg:block" />
        <Skeleton className="h-3 w-16" />
        <span className="w-8" />
      </div>
      <div className="flex h-8 items-center bg-muted/50 px-3">
        <Skeleton className="h-3 w-20" />
      </div>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex h-12 items-center gap-4 border-b px-3 last:border-b-0">
          <Skeleton className="size-4 rounded" />
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-4 w-24" />
          <div className="flex min-w-0 flex-1">
            <Skeleton className={`h-4 ${["w-2/3", "w-1/2", "w-3/4", "w-2/5"][i % 4]}`} />
          </div>
          <Skeleton className="hidden h-4 w-24 lg:block" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="size-6 rounded" />
        </div>
      ))}
    </div>
  );
}

export function TransactionsSkeleton() {
  return (
    <Frame>
      <Title />
      <TransactionsBody />
    </Frame>
  );
}

/** More: the profile card, a settings list, a row of page tiles. */
export function MoreSkeleton() {
  return (
    <Frame>
      <Skeleton className="h-6 w-24" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-24" />
        <div className="flex flex-col divide-y rounded-xl border">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex min-h-12 items-center gap-3 px-3">
              <Skeleton className="size-5 rounded" />
              <Skeleton className="h-4 w-32" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <Skeleton className="size-12 rounded-2xl" />
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** Settings: the title and description, then a form's labels and fields. */
export function SettingsSkeleton() {
  return (
    <Frame>
      <div className="flex max-w-2xl flex-col gap-2">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex max-w-2xl flex-col gap-5">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </Frame>
  );
}

/* ---- the list pages (2026-12-10): each had the settings form's skeleton, now its own shape ---- */

/** The frame of the list pages: the same padding and gap as their screens. */
function PageFrame({ children }: { children: React.ReactNode }) {
  const { messages } = useStates();
  return (
    <div role="status" aria-label={messages.loading} className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      {children}
    </div>
  );
}

/** One header: the title, then Add and the view switch in a row (audit 009 #5). */
function ListHeader({ add = true, switcher = true }: { add?: boolean; switcher?: boolean }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <Skeleton className="h-7 w-36" />
      <div className="flex items-center justify-between gap-2 sm:justify-end">
        {add && <Skeleton className="h-9 w-32 rounded-lg" />}
        {switcher && <Skeleton className="h-9 w-28 rounded-lg" />}
      </div>
    </div>
  );
}

/** A section's small heading, then its framed rows: name and a line under it, the amount right. */
function Section({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-24" />
      <div className="flex flex-col divide-y rounded-xl border">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex min-h-14 items-center justify-between gap-4 px-4 py-2.5">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Budget: the month switch and view switch, the all-budgets card, then the budgets, two columns on a computer. */
export function BudgetSkeleton() {
  const phone = useDevice() === "phone";
  return (
    <PageFrame>
      <Skeleton className="h-7 w-28" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="size-9 rounded-lg" />
        </div>
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
      <div className="flex flex-col gap-2 rounded-xl border p-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-2 w-full rounded-full" />
        <Skeleton className="h-4 w-36" />
      </div>
      <div className={`grid rounded-xl border p-4 ${phone ? "grid-cols-1" : "grid-cols-2 gap-x-6"}`}>
        {Array.from({ length: phone ? 5 : 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 border-b py-3 last:border-b-0">
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-10" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
        ))}
      </div>
    </PageFrame>
  );
}

/** Recurring: the header, then the bills by section, rows on a phone and tables on a computer. */
export function RecurringSkeleton() {
  return (
    <PageFrame>
      <ListHeader />
      <Section rows={2} />
      <Section rows={4} />
    </PageFrame>
  );
}

/** To-do: the header, the filters, the quick-add line, then the rows. */
export function TodosSkeleton() {
  return (
    <PageFrame>
      <ListHeader add={false} switcher={false} />
      <Skeleton className="h-9 w-72 rounded-lg" />
      <Skeleton className="h-11 w-full rounded-lg md:h-9" />
      <ListRows count={5} />
    </PageFrame>
  );
}

/** The assistant chat: the title, the message log and the composer. */
export function ChatSkeleton() {
  return (
    <div className="flex h-[calc(100dvh-var(--top-bar)-4.5rem)] flex-col md:h-[calc(100dvh-var(--top-bar))]">
      <div className="border-b px-4 py-3">
        <Skeleton className="h-6 w-32" />
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6">
        <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
        <Skeleton className="h-16 w-3/5 rounded-xl" />
      </div>
      <div className="mx-auto w-full max-w-3xl px-4 pb-3">
        <Skeleton className="h-14 w-full rounded-3xl" />
      </div>
    </div>
  );
}

/** Debts: the header, what you owe and what is owed to you, then the debts as cards. */
export function DebtsSkeleton() {
  return (
    <PageFrame>
      <ListHeader />
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="flex items-baseline justify-between gap-4 rounded-xl border p-4 sm:flex-col sm:justify-start sm:gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-36" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-xl border p-4">
              <div className="flex justify-between gap-4">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-20" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </div>
      </div>
    </PageFrame>
  );
}

/** A plain table: its header row, then rows of a name and a few short columns. */
function PlainTable({ rows, columns = 3 }: { rows: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex h-10 items-center gap-6 border-b px-4">
        <Skeleton className="h-3 w-24" />
        <div className="flex-1" />
        {Array.from({ length: columns }, (_, i) => (
          <Skeleton key={i} className="h-3 w-16" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-12 items-center gap-6 border-b px-4 last:border-b-0">
          <Skeleton className="size-6 shrink-0 rounded" />
          <Skeleton className={`h-4 ${["w-40", "w-32", "w-48", "w-36"][i % 4]}`} />
          <div className="flex-1" />
          {Array.from({ length: columns }, (_, j) => (
            <Skeleton key={j} className="h-4 w-16" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Categories: the header, then grouped rows on a phone, the table on a computer. */
export function CategoriesSkeleton() {
  const phone = useDevice() === "phone";
  return (
    <PageFrame>
      <ListHeader />
      {phone ? (
        <>
          <Skeleton className="h-6 w-40" />
          <Section rows={6} />
        </>
      ) : (
        <PlainTable rows={10} />
      )}
    </PageFrame>
  );
}

/** Analytics accounts: the title, Add and the view switch, then the accounts. */
export function AnalyticsAccountsSkeleton() {
  const phone = useDevice() === "phone";
  return (
    <PageFrame>
      <Skeleton className="h-7 w-48" />
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-9 w-32 rounded-lg" />
          <Skeleton className="h-9 w-20 rounded-lg" />
        </div>
        {phone ? <Section rows={4} /> : <PlainTable rows={5} columns={2} />}
      </div>
    </PageFrame>
  );
}

/** Assets and Important dates: the title with Add beside it, then the framed rows. */
export function HeaderListSkeleton() {
  const phone = useDevice() === "phone";
  return (
    <PageFrame>
      <ListHeader switcher={false} />
      {phone ? <Section rows={4} /> : <PlainTable rows={5} columns={2} />}
    </PageFrame>
  );
}

/** Notifications: the title and its line, the category tabs, then the notices. */
export function NotificationsSkeleton() {
  return (
    <PageFrame>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-72 max-w-full rounded-lg" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-start gap-2.5 rounded-lg border px-3 py-2.5">
              <Skeleton className="size-4 shrink-0 rounded" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-56 max-w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </PageFrame>
  );
}

/** Reconcile: the title, the row of period, statement balance and book balance, then the entries. */
export function ReconcileSkeleton() {
  const phone = useDevice() === "phone";
  const field = (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-9 w-full rounded-lg" />
    </div>
  );
  return (
    <Frame>
      {phone && <Skeleton className="h-4 w-48" />}
      <Skeleton className="h-7 w-64 max-w-full" />
      <div className={`grid gap-4 rounded-xl border p-4 ${phone ? "" : "grid-cols-3"}`}>
        {field}
        {field}
        {field}
      </div>
      <TransactionsBody />
    </Frame>
  );
}
