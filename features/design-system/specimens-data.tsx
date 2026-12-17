"use client";

import { useState, type ReactNode } from "react";
import { ChevronRightIcon, CopyIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, ReceiptTextIcon, SearchXIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar";
import { FormSheetContent } from "@/components/device";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Timeline, TimelineItem } from "@/components/reui/timeline";
import { intlLocales } from "@/lib/i18n/config";
import { Money, SenText } from "@/components/money";
import type { Messages } from "@/lib/i18n/messages";
import { getColorByString } from "@/lib/utils/color";
import { AttentionSpecimen } from "./design-system-charts";
import { AnalyticsAccountsSkeleton, BudgetSkeleton, CategoriesSkeleton, DebtsSkeleton, EmptyState, ListSkeleton, NotificationsSkeleton, ReconcileSkeleton, RecurringSkeleton, TransactionsSkeleton } from "@/components/states";
import { sampleAction, Specimen } from "./design-system-specimen";
import type { ShowcaseText } from "./design-system-showcase";

// Specimens: cards, the table, money, people, page states, tabs and overlays (split from design-system-showcase.tsx).

export function Cards({ text }: { text: ShowcaseText }) {
  const { people } = text;
  const d = text.t.demo;
  const rows = [
    { name: "Mandiri", person: people.Suami, amount: 4500000, currency: "IDR" },
    { name: "Cash Suami", person: people.Suami, amount: 350000, currency: "IDR" },
    { name: "CIMB USD", person: people.Bersama, amount: 1200, currency: "USD" },
  ] as const;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Specimen name="Card" file="components/ui/card.tsx" className="block">
        <Card>
          <CardHeader>
            <CardTitle>Mandiri</CardTitle>
            <CardDescription>
              {d.bank} · {people.Suami}
            </CardDescription>
            <CardAction>
              <Button variant="outline" size="sm" onClick={sampleAction(text)}>
                <PencilIcon /> {text.common.edit}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <Money amount={4500000} currency="IDR" format="id" className="font-heading text-2xl font-semibold" />
          </CardContent>
          <CardFooter className="text-xs text-muted-foreground">{d.entries.replace("{count}", "174")}</CardFooter>
        </Card>
      </Specimen>
      <Specimen name={d.specimens.senText} className="block">
        <p className="text-sm tabular-nums">
          <SenText format="id">{"Spent Rp 1.234.567,89 of Rp 3.000.000, Rp 1.765.432,11 left"}</SenText>
        </p>
      </Specimen>
      <Specimen name={d.specimens.listRows} className="block">
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((row) => (
            <li key={row.name}>
              <a href="#cards" className="flex min-h-11 items-center justify-between gap-4 px-3 py-2.5 hover:bg-accent first:rounded-t-xl last:rounded-b-xl">
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{row.name}</span>
                  <span className="text-xs text-muted-foreground">{row.person}</span>
                </span>
                <span className="flex items-center gap-2">
                  <Money amount={row.amount} currency={row.currency} format="id" className="text-sm" />
                  <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Specimen>
      {/* components/reui/timeline.tsx: the steps of a release on the progress page */}
      <Specimen name={d.specimens.timeline} file="components/reui/timeline.tsx" className="block">
        <Timeline>
          {(["done", "started", "todo"] as const).map((status) => (
            <TimelineItem key={status} status={status}>
              <span className="text-sm font-medium">{d.timeline[status]}</span>
              <span className="text-sm text-muted-foreground">{d.timeline.note}</span>
            </TimelineItem>
          ))}
        </Timeline>
      </Specimen>
    </div>
  );
}

export function TransactionsTable({ text }: { text: ShowcaseText }) {
  const c = text.tx.columns;
  const d = text.t.demo;
  const sample = sampleAction(text);
  const [picked, setPicked] = useState<Set<string>>(new Set(["today-0"]));
  const rows = [
    {
      day: text.tx.today,
      items: [
        [d.categories.groceries, "Indomaret", "Cash Suami", "Suami", -45000, "expense"],
        [text.tx.transferOf, "Tarik tunai", "Mandiri → Cash Suami", "Istri", -100000, "transfer"],
      ],
    },
    { day: d.sampleDay, items: [[d.categories.salary, "", "Mandiri", "Suami", 12500000, "income"]] },
  ] as const;
  const ids = rows.flatMap((g, gi) => g.items.map((_, i) => `${gi === 0 ? "today" : "day"}-${i}`));
  const all = ids.every((id) => picked.has(id));
  const toggle = (id: string, on: boolean) =>
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  return (
    <Specimen name="Table" file="features/transactions/transaction-list.tsx" className="block p-0">
      {picked.size > 0 && (
        <div className="m-3 flex flex-wrap items-center gap-2 rounded-xl border bg-muted/50 px-3 py-2 text-sm">
          <span className="font-medium">{text.tx.selected.replace("{count}", String(picked.size))}</span>
          <Button variant="outline" size="sm" className="text-destructive" onClick={sample}>
            <Trash2Icon /> {text.tx.deleteSelected}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setPicked(new Set())}>
            {text.tx.clearSelection}
          </Button>
        </div>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10 pr-0">
              <Checkbox
                aria-label={text.tx.select.all}
                checked={all}
                indeterminate={picked.size > 0 && !all}
                onCheckedChange={(on) => setPicked(on ? new Set(ids) : new Set())}
              />
            </TableHead>
            <TableHead className="w-12 lg:w-36">
              <span className="sr-only lg:not-sr-only">{c.person}</span>
            </TableHead>
            <TableHead>
              <span className="lg:hidden">
                {c.category} · {c.description}
              </span>
              <span className="hidden lg:inline">{c.category}</span>
            </TableHead>
            <TableHead className="hidden lg:table-cell">{c.description}</TableHead>
            <TableHead className="hidden lg:table-cell">{c.account}</TableHead>
            <TableHead className="text-right">{c.amount}</TableHead>
            <TableHead className="w-12 pl-0">
              <span className="sr-only">{c.actions}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.flatMap((group, gi) => [
            <TableRow key={group.day} className="bg-muted/50 hover:bg-muted/50">
              <TableHead colSpan={7} scope="colgroup" className="h-8 text-xs text-muted-foreground">
                {group.day}
              </TableHead>
            </TableRow>,
            ...group.items.map(([category, description, account, person, amount, tone], i) => {
              const id = `${gi === 0 ? "today" : "day"}-${i}`;
              const name = text.people[person];
              return (
                <TableRow key={id} className={i === 0 && gi === 0 ? "bg-highlight" : ""}>
                  <TableCell className="w-10 pr-0">
                    <Checkbox aria-label={text.tx.select.row} checked={picked.has(id)} onCheckedChange={(on) => toggle(id, on)} />
                  </TableCell>
                  <TableCell className="w-12 lg:w-36">
                    <span className="flex items-center gap-2">
                      <Avatar size="sm" aria-hidden>
                        <AvatarFallback style={getColorByString(name).style}>{name.slice(0, 1)}</AvatarFallback>
                      </Avatar>
                      <span className="sr-only lg:not-sr-only">{name}</span>
                    </span>
                  </TableCell>
                  <TableCell className="py-3 whitespace-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium">{category}</span>
                      <span className="text-xs text-muted-foreground lg:hidden">{[description, account].filter(Boolean).join(" · ")}</span>
                    </span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{description}</TableCell>
                  <TableCell className="hidden lg:table-cell">{account}</TableCell>
                  <TableCell className="text-right">
                    <Money amount={amount} currency="IDR" format="id" tone={tone} signed />
                  </TableCell>
                  <TableCell className="w-12 pl-0">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={text.tx.actions.menu} />}>
                        <MoreHorizontalIcon />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={sample}>
                          <PencilIcon /> {text.tx.actions.details}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={sample}>
                          <CopyIcon /> {text.tx.actions.duplicate}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={sample}>
                          <Trash2Icon /> {text.tx.actions.delete}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            }),
          ])}
        </TableBody>
      </Table>
    </Specimen>
  );
}

export function MoneySpecimens() {
  return (
    <Specimen name="Money" file="components/money.tsx" className="gap-6">
      <Money amount={500000} currency="IDR" format="id" tone="income" signed />
      <Money amount={-120000} currency="IDR" format="id" tone="expense" signed />
      <Money amount={-100000} currency="IDR" format="id" tone="transfer" signed />
      <Money amount={4500000} currency="IDR" format="id" />
      <Money amount={1200.5} currency="USD" format="en" />
      <Money amount={1250000.5} currency="IDR" format="en" />
    </Specimen>
  );
}

export function People({ people }: { people: Messages["people"] }) {
  const names = ["Suami", "Istri", "Kids"] as const;
  return (
    <Specimen name="Avatar" file="components/ui/avatar.tsx">
      {names.map((p) => (
        <span key={p} className="flex items-center gap-2 text-sm">
          <Avatar>
            <AvatarFallback style={getColorByString(people[p]).style}>{people[p].slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          {people[p]}
        </span>
      ))}
      <AvatarGroup>
        {names.map((p) => (
          <Avatar key={p} size="sm">
            <AvatarFallback style={getColorByString(people[p]).style}>{people[p].slice(0, 1)}</AvatarFallback>
          </Avatar>
        ))}
      </AvatarGroup>
    </Specimen>
  );
}

/** The page error and not-found layout (components/states/page-states.tsx), at specimen height. */
function PageStateSample({ icon, title, body, actions }: { icon: ReactNode; title: string; body: string; actions: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <span aria-hidden className="[&_svg]:size-6">
        {icon}
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="font-heading text-xl font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">{actions}</div>
    </div>
  );
}

export function States({ text }: { text: ShowcaseText }) {
  const d = text.t.demo;
  const sample = sampleAction(text);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Specimen name={d.specimens.empty} file="components/states/empty-state.tsx" className="block">
        <EmptyState
          icon={<ReceiptTextIcon />}
          caption={text.tx.empty}
          action={
            <Button onClick={sample}>
              <PlusIcon /> {text.tx.add}
            </Button>
          }
        />
      </Specimen>
      <Specimen name={d.specimens.loading} file="components/ui/skeleton.tsx" className="block">
        <div role="status" aria-label={text.states.loading} className="flex flex-col gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </Specimen>
      <Specimen name={d.specimens.notice} file="components/reui/alert.tsx" className="block">
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>{text.states.errorTitle}</AlertTitle>
          <AlertDescription>{text.states.errorBody}</AlertDescription>
          <AlertAction>
            <Button variant="outline" onClick={sample}>
              {text.states.retry}
            </Button>
          </AlertAction>
        </Alert>
      </Specimen>
      <Specimen name={text.dashboard.attention.title} file="features/dashboard/dashboard-cards.tsx" className="block">
        <AttentionSpecimen t={text.t} dash={text.dashboard} locale={intlLocales[text.tabBar.locale]} />
      </Specimen>
      <Specimen name={d.specimens.listLoading} file="components/states/page-skeletons.tsx" className="block">
        <div className="overflow-hidden rounded-xl border">
          <ListSkeleton count={3} />
        </div>
      </Specimen>
      <Specimen name={d.specimens.pageLoading} file="components/states/page-skeletons.tsx" className="block">
        {/* each page's own skeleton, named by its page (2026-12-10) */}
        <div className="grid gap-4 lg:grid-cols-2">
          {(
            [
              [text.nav.transactions, <TransactionsSkeleton key="t" />],
              [text.nav.budget, <BudgetSkeleton key="b" />],
              [text.nav.recurring, <RecurringSkeleton key="r" />],
              [text.nav.debts, <DebtsSkeleton key="d" />],
              [text.nav.categories, <CategoriesSkeleton key="c" />],
              [text.nav.analyticsAccounts, <AnalyticsAccountsSkeleton key="a" />],
              [text.nav.notifications, <NotificationsSkeleton key="n" />],
              [text.reconcile, <ReconcileSkeleton key="rc" />],
            ] as const
          ).map(([name, skeleton]) => (
            <figure key={name} className="flex flex-col gap-1.5">
              <figcaption className="text-xs text-muted-foreground">{name}</figcaption>
              <div className="max-h-96 overflow-hidden rounded-xl border">{skeleton}</div>
            </figure>
          ))}
        </div>
      </Specimen>
      <Specimen name={d.specimens.error} file="components/states/page-states.tsx" className="block">
        <PageStateSample
          icon={<TriangleAlertIcon className="text-destructive" />}
          title={text.states.errorTitle}
          body={text.states.errorBody}
          actions={
            <>
              <Button onClick={sample}>{text.states.retry}</Button>
              <Button variant="secondary" onClick={sample}>
                {text.states.home}
              </Button>
            </>
          }
        />
      </Specimen>
      <Specimen name={d.specimens.notFound} file="components/states/page-states.tsx" className="block">
        <PageStateSample
          icon={<SearchXIcon className="text-muted-foreground" />}
          title={text.states.notFoundTitle}
          body={text.states.notFoundBody}
          actions={<Button onClick={sample}>{text.states.home}</Button>}
        />
      </Specimen>
    </div>
  );
}

const modes = ["EXPENSE", "INCOME", "TRANSFER", "OFFICE"] as const;

export function TabsSpecimen({ text }: { text: ShowcaseText }) {
  const { tx } = text;
  return (
    <Specimen name="Tabs" file="components/ui/tabs.tsx" className="block">
      <Tabs defaultValue="EXPENSE">
        <TabsList>
          {modes.map((m) => (
            <TabsTrigger key={m} value={m}>
              {tx.modes[m]}
            </TabsTrigger>
          ))}
        </TabsList>
        {modes.map((m) => (
          <TabsContent key={m} value={m} className="pt-3 text-sm text-muted-foreground">
            {text.t.demo.tabNote.replace("{mode}", tx.modes[m])}
          </TabsContent>
        ))}
      </Tabs>
    </Specimen>
  );
}

export function CollapsibleSpecimen({ text }: { text: ShowcaseText }) {
  const { types } = text;
  const [open, setOpen] = useState(false);
  return (
    <Specimen name="Collapsible" file="components/ui/collapsible.tsx" className="block">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
          <ChevronRightIcon className={`transition-transform ${open ? "rotate-90" : ""}`} />
          {(open ? text.tx.hideLegs : text.tx.legs).replace("{count}", "2")}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="mt-2 flex flex-col divide-y rounded-xl border text-sm">
            <li className="flex justify-between px-3 py-2">
              {types.TRANSFER_OUT} · Mandiri <Money amount={-100000} currency="IDR" format="id" tone="transfer" signed />
            </li>
            <li className="flex justify-between px-3 py-2">
              {types.TRANSFER_IN} · Cash Suami <Money amount={100000} currency="IDR" format="id" tone="transfer" signed />
            </li>
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </Specimen>
  );
}

export function Overlays({ text }: { text: ShowcaseText }) {
  const d = text.t.demo;
  return (
    <Specimen name="FormSheetContent, Drawer" file="components/device/form-sheet.tsx">
      <Sheet>
        <SheetTrigger render={<Button variant="outline" />}>{d.openSheet}</SheetTrigger>
        <FormSheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{text.tx.add}</SheetTitle>
            <SheetDescription>{d.sheetNote}</SheetDescription>
          </SheetHeader>
        </FormSheetContent>
      </Sheet>
      <Drawer>
        <DrawerTrigger render={<Button variant="outline" />}>{d.openDrawer}</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{text.tx.account}</DrawerTitle>
            <DrawerDescription>{d.drawerNote}</DrawerDescription>
          </DrawerHeader>
        </DrawerContent>
      </Drawer>
    </Specimen>
  );
}
