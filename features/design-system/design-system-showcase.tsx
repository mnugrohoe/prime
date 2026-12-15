"use client";

import { BackLink } from "@/components/back-link";
import { useState, type ReactNode } from "react";
import {
  ArrowLeftRightIcon,
  BellIcon,
  CalendarDaysIcon,
  CarIcon,
  ChevronRightIcon,
  CopyIcon,
  ListFilterIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  ReceiptTextIcon,
  Rows3Icon,
  Rows4Icon,
  SearchXIcon,
  Trash2Icon,
  TriangleAlertIcon,
  WalletIcon,
  WrenchIcon,
  CoinsIcon,
  UserIcon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar";
import { TabBarPreview } from "@/components/tabbar";
import { TopBarPreview } from "@/components/top-bar";
import { FormSheetContent } from "@/components/device";
import { AccountCard } from "@/components/account-card";
import type { Locale } from "@/lib/i18n/config";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AmountInput } from "@/components/amount-input";
import { PasswordInput } from "@/components/password-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { DateRangeField } from "@/components/date-range-field";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { ColorPicker } from "@/components/reui/color-picker";
import { Filters } from "@/components/reui/filters/filters";
import type { FilterQuery } from "@/components/reui/filters/filters-types";
import { chipLabels } from "@/features/transactions/transaction-list-parts";
import { Timeline, TimelineItem } from "@/components/reui/timeline";
import { NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput } from "@/components/reui/number-field";
import type { DayRange } from "@/components/date-range.rules";
import { intlLocales } from "@/lib/i18n/config";
import { describedBy, Field } from "@/components/form-field";
import { Money, SenText } from "@/components/money";
import type { Messages } from "@/lib/i18n/messages";
import { getColorByString } from "@/lib/utils/color";
import { cn } from "cn";
import { AreaChartSpecimen, AttentionSpecimen, BudgetMeter, CategoryChartSpecimen, IncomeExpenseChart, KpiTiles } from "./design-system-charts";
import { designGroups, type DesignSection } from "./design-system.sections";
import {
  AnalyticsAccountsSkeleton,
  BudgetSkeleton,
  CategoriesSkeleton,
  DebtsSkeleton,
  EmptyState,
  ListSkeleton,
  NotificationsSkeleton,
  ReconcileSkeleton,
  RecurringSkeleton,
  TransactionsSkeleton,
} from "@/components/states";

// Every component Prime uses, grouped like the contents list of this page (design-system.sections.ts).
// Sample values only; no reads or writes. Every word shown is in messages "designSystem" or reuses the
// app's own messages; component and file names stay as code. Controls that would act in a real
// screen show the "Sample" toast instead (R-26).

export interface ShowcaseText {
  t: Messages["designSystem"];
  common: Messages["common"];
  people: Messages["people"];
  types: Messages["transactionTypes"];
  tx: Messages["transactions"];
  states: Messages["states"];
  nav: Messages["nav"]["items"];
  /** "Reconcile", the caption of its loading skeleton. */
  reconcile: string;
  accounts: Messages["accounts"];
  accountTypes: Messages["accountTypes"];
  dashboard: Messages["dashboard"];
  tabBar: Messages["nav"]["tabs"] & { locale: Locale };
}

type Demo = Messages["designSystem"]["demo"];

export function DesignSystemShowcase({ text }: { text: ShowcaseText }) {
  const { t } = text;
  return (
    <div className="flex min-w-0 flex-col gap-12">
      {designGroups.map((group) => (
        <div key={group.key} className="flex flex-col gap-10">
          <h2 className="border-b pb-2 font-heading text-lg font-semibold">{t.groups[group.key]}</h2>
          {group.sections.map((id) => (
            <Section key={id} id={id} t={t}>
              <SectionBody id={id} text={text} />
            </Section>
          ))}
        </div>
      ))}
    </div>
  );
}

/** What a specimen control does instead of its real action. */
function sampleAction(text: ShowcaseText) {
  return () => toast.add({ title: text.t.sampleAction, type: "info" });
}

function Section({ id, t, children }: { id: DesignSection; t: ShowcaseText["t"]; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-20 flex-col gap-3 lg:scroll-mt-6">
      <div className="flex flex-col gap-1">
        <h3 id={`${id}-title`} className="text-base font-semibold">
          {t.sections[id].title}
        </h3>
        <p className="max-w-prose text-sm text-muted-foreground">{t.sections[id].note}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * One component on show: its name and file, then the live specimen. `className` goes through cn, so
 * `block` or `grid` replaces the default flex row (a plain string join kept `flex`, and charts then
 * shrank to their content instead of the parent width).
 */
function Specimen({ name, file, children, className }: { name: string; file?: string; children: ReactNode; className?: string }) {
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-xl border">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/50 px-3 py-1.5 text-xs">
        <span className="font-medium">{name}</span>
        {file && <code className="text-muted-foreground">{file}</code>}
      </figcaption>
      <div className={cn("flex flex-wrap items-center gap-3 p-4", className)}>{children}</div>
    </figure>
  );
}

const colorTokens = [
  ["background", "foreground"],
  ["card", "card-foreground"],
  ["primary", "primary-foreground"],
  ["secondary", "secondary-foreground"],
  ["muted", "muted-foreground"],
  ["accent", "accent-foreground"],
  ["destructive", "background"],
  ["income", "background"],
  ["expense", "background"],
  ["highlight", "foreground"],
  ["sidebar-active", "sidebar-active-foreground"],
] as const;

const chartTokens = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

const icons = [
  ["WalletIcon", WalletIcon],
  ["ArrowLeftRightIcon", ArrowLeftRightIcon],
  ["ReceiptTextIcon", ReceiptTextIcon],
  ["CarIcon", CarIcon],
  ["WrenchIcon", WrenchIcon],
  ["CalendarDaysIcon", CalendarDaysIcon],
  ["BellIcon", BellIcon],
  ["PlusIcon", PlusIcon],
  ["PencilIcon", PencilIcon],
  ["Trash2Icon", Trash2Icon],
] as const;

const badgeVariants = ["default", "secondary", "outline", "destructive", "ghost", "link"] as const;

function SectionBody({ id, text }: { id: DesignSection; text: ShowcaseText }) {
  const d = text.t.demo;
  switch (id) {
    case "colors":
      return <Colors text={text} />;
    case "typography":
      return <Typography text={text} />;
    case "radius":
      return <RadiusSpacing d={d} />;
    case "icons":
      return (
        <Specimen name="lucide-react" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {icons.map(([name, Icon]) => (
            <span key={name} className="flex items-center gap-2 text-xs text-muted-foreground">
              <Icon className="size-4 text-foreground" aria-hidden /> {name.replace("Icon", "")}
            </span>
          ))}
        </Specimen>
      );
    case "buttons":
      return <Buttons text={text} />;
    case "toggles":
      return <Toggles text={text} />;
    case "menus":
      return <Menus text={text} />;
    case "inputs":
      return <Inputs text={text} />;
    case "selects":
      return <Selects text={text} />;
    case "amount":
      return <Amounts text={text} />;
    case "choices":
      return <Choices d={d} />;
    case "badges":
      return (
        <Specimen name="Badge" file="components/ui/badge.tsx">
          {badgeVariants.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </Specimen>
      );
    case "cards":
      return <Cards text={text} />;
    case "table":
      return <TransactionsTable text={text} />;
    case "money":
      return <MoneySpecimens />;
    case "people":
      return <People people={text.people} />;
    case "states":
      return <States text={text} />;
    case "accountCards":
      return (
        <Specimen name="AccountCard" file="components/account-card.tsx" className="grid gap-4 sm:grid-cols-2">
          {(
            [
              { appId: "s1", name: "BCA Suami", type: "BANK", logo: "bca/visa", currency: "IDR", balance: 5161988 },
              { appId: "s2", name: "Mandiri CC", type: "CREDIT_CARD", logo: "/mastercard", currency: "IDR", balance: -348936 },
              { appId: "s3", name: "Jago", type: "BANK", logo: "", currency: "IDR", balance: 2681773 },
              { appId: "s4", name: "Cash Istri", type: "CASH", logo: "", currency: "IDR", balance: 249000 },
              { appId: "s5", name: "Tabungan Rumah", type: "SAVINGS", logo: "", color: "#8b5cf6", currency: "IDR", balance: 14147389 },
              { appId: "s6", name: "Dompet Liburan", type: "EWALLET", logo: "", color: "#f59e0b", currency: "IDR", balance: 750000 },
              { appId: "s7", name: "CIMB USD", type: "BANK", logo: "cimb", currency: "USD", balance: 152 },
              // another bank by its website: Brandfetch's logo, or "Bank" without a client id
              { appId: "s8", name: "BSI Haji", type: "SAVINGS", logo: "bankbsi.co.id", color: "#00a39d", currency: "IDR", balance: 3500000 },
            ] as const
          ).map((account) => (
            <AccountCard
              key={account.appId}
              account={account}
              format="id"
              label={text.accounts.balance}
              typeLabel={text.accountTypes[account.type]}
              // the extras the accounts feature adds (features/accounts/account-card-lines.ts)
              converted={account.appId === "s7" ? "Rp 2.791.982" : null}
              progress={
                account.appId === "s2"
                  ? { label: text.accounts.limitUsed, ratio: 0.023, percent: "2,3%" }
                  : account.appId === "s5"
                    ? { label: "Renov Rumah", ratio: 0.447, percent: "44,7%" }
                    : null
              }
            />
          ))}
        </Specimen>
      );
    case "tabBar":
      return (
        <Specimen name="TabBar" file="components/tabbar/tab-bar.tsx">
          <TabBarPreview
            locale={text.tabBar.locale}
            userName="Prime Sample"
            text={{
              dashboard: text.nav.dashboard,
              transactions: text.nav.transactions,
              accounts: text.nav.accounts,
              chat: text.nav.chat,
              more: text.tabBar.more,
              label: text.t.demo.tabBarSample,
            }}
          />
        </Specimen>
      );
    case "topBar":
      return (
        <Specimen name="TopBar" file="components/top-bar/top-bar.tsx">
          <TopBarPreview
            locale={text.tabBar.locale}
            label={text.t.demo.topBarSample}
            crumbs={[{ label: text.nav.accounts, href: "/accounts" }, { label: "BCA" }]}
          />
        </Specimen>
      );
    case "tabs":
      return <TabsSpecimen text={text} />;
    case "breadcrumb":
      return (
        <Specimen name={d.specimens.breadcrumb} file="components/ui/breadcrumb.tsx" className="flex-col items-start">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#breadcrumb">{text.nav.accounts}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Mandiri</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <BackLink href="#breadcrumb" label={d.allAccounts} />
        </Specimen>
      );
    case "collapsible":
      return <CollapsibleSpecimen text={text} />;
    case "sheets":
      return <Overlays text={text} />;
    case "alertDialog":
      return (
        <Specimen name="AlertDialog" file="components/ui/alert-dialog.tsx">
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="outline" className="text-destructive" />}>
              <Trash2Icon /> {text.common.delete}
            </AlertDialogTrigger>
            <AlertDialogContent size="sm">
              <AlertDialogHeader>
                <AlertDialogTitle>{text.tx.confirmDelete}</AlertDialogTitle>
                <AlertDialogDescription>{text.tx.confirmDeleteHint}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{text.common.cancel}</AlertDialogCancel>
                <AlertDialogAction render={<Button variant="destructive" />} onClick={sampleAction(text)}>
                  {text.common.delete}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </Specimen>
      );
    case "dialog":
      return (
        <Specimen name="Dialog" file="components/ui/dialog.tsx">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>{text.t.sections.dialog.title}</DialogTrigger>
            <DialogContent closeLabel={text.common.close}>
              <DialogTitle>{text.t.sections.dialog.title}</DialogTitle>
              <p className="text-sm text-muted-foreground">{text.t.sections.dialog.note}</p>
            </DialogContent>
          </Dialog>
        </Specimen>
      );
    case "popover":
      return (
        <Specimen name="Popover" file="components/ui/popover.tsx">
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>{d.openPopover}</PopoverTrigger>
            <PopoverContent align="start">
              <PopoverHeader>
                <PopoverTitle>{text.t.sections.popover.title}</PopoverTitle>
                <PopoverDescription>{d.popoverNote}</PopoverDescription>
              </PopoverHeader>
            </PopoverContent>
          </Popover>
        </Specimen>
      );
    case "toasts":
      return (
        <Specimen name="toast.add" file="components/ui/toast.tsx">
          <Button variant="outline" onClick={() => toast.add({ title: text.tx.saved, type: "success" })}>
            {d.toastSuccess}
          </Button>
          <Button variant="outline" onClick={() => toast.add({ title: text.common.deleted, type: "info" })}>
            {d.toastInfo}
          </Button>
          <Button variant="outline" onClick={() => toast.add({ title: d.warningMessage, type: "warning" })}>
            {d.toastWarning}
          </Button>
          <Button variant="outline" onClick={() => toast.add({ title: d.errorMessage, type: "error" })}>
            {d.toastError}
          </Button>
        </Specimen>
      );
    case "kpi":
      return (
        <Specimen name={d.specimens.kpi} file="features/dashboard/dashboard-cards.tsx" className="block">
          <KpiTiles t={text.t} dash={text.dashboard} locale={intlLocales[text.tabBar.locale]} />
        </Specimen>
      );
    case "barChart":
      return (
        <Specimen name="FlowChart" file="features/accounts/account-charts.tsx" className="block">
          <IncomeExpenseChart t={text.t} charts={text.accounts.charts} locale={intlLocales[text.tabBar.locale]} />
        </Specimen>
      );
    case "areaChart":
      return (
        <Specimen name="ChartContainer + AreaChart" file="components/ui/chart.tsx" className="block">
          <AreaChartSpecimen t={text.t} dash={text.dashboard} charts={text.accounts.charts} locale={intlLocales[text.tabBar.locale]} />
        </Specimen>
      );
    case "categoryChart":
      return (
        <Specimen name={d.specimens.horizontalBar} file="components/ui/chart.tsx" className="block">
          <CategoryChartSpecimen t={text.t} />
        </Specimen>
      );
    case "meter":
      return (
        <Specimen name={d.specimens.meter} file="features/dashboard/dashboard-cards.tsx" className="block">
          <BudgetMeter t={text.t} dash={text.dashboard} />
        </Specimen>
      );
  }
}

function Colors({ text }: { text: ShowcaseText }) {
  const { t } = text;
  const d = t.demo;
  return (
    <>
      <p className="text-sm text-muted-foreground">{t.themeNote}</p>
      <Specimen name={d.specimens.semanticTokens} file="app/globals.css" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {colorTokens.map(([bg, fg]) => (
          <div key={bg} className="flex flex-col overflow-hidden rounded-lg border">
            <div className="flex h-14 items-end px-2 pb-1 text-xs font-medium" style={{ background: `var(--${bg})`, color: `var(--${fg})` }}>
              Aa 12.500
            </div>
            <code className="px-2 py-1 text-xs text-muted-foreground">{bg}</code>
          </div>
        ))}
      </Specimen>
      <Specimen name={d.specimens.linesFocus} file="app/globals.css" className="grid grid-cols-3 gap-4">
        <div className="flex flex-col gap-1">
          <div className="h-10 rounded-lg border border-border" />
          <code className="text-xs text-muted-foreground">border</code>
        </div>
        <div className="flex flex-col gap-1">
          <div className="h-10 rounded-lg border border-input dark:bg-input/30" />
          <code className="text-xs text-muted-foreground">input</code>
        </div>
        <div className="flex flex-col gap-1">
          <div className="h-10 rounded-lg border border-ring ring-3 ring-ring/50" />
          <code className="text-xs text-muted-foreground">ring · {d.focusRing}</code>
        </div>
      </Specimen>
      <Specimen name={d.specimens.chartSeries} file="app/globals.css" className="grid grid-cols-5 gap-2">
        {chartTokens.map((token) => (
          <div key={token} className="flex flex-col gap-1">
            <div className="h-10 rounded-md" style={{ background: `var(--${token})` }} />
            <code className="text-xs text-muted-foreground">{token}</code>
          </div>
        ))}
      </Specimen>
    </>
  );
}

function Typography({ text }: { text: ShowcaseText }) {
  const d = text.t.demo;
  const rows = [
    // the roles of DESIGN.md §4 (headings by role, antislop audit 008)
    ["font-heading text-[28px] font-semibold tabular-nums lg:text-[32px]", "Rp 5.180.000", `font-heading text-[28px] lg:text-[32px] semibold · ${d.type.bigNumbers}`],
    ["font-heading text-xl font-semibold", text.nav.transactions, `font-heading text-xl semibold · ${d.type.pageTitle}`],
    ["font-heading text-lg font-semibold", text.t.groups.foundations, `font-heading text-lg semibold · ${d.type.groupTitle}`],
    ["font-heading text-base font-semibold", text.nav.accounts, `font-heading text-base semibold · ${d.type.sectionTitle}`],
    ["text-sm font-medium", d.type.groupLabelSample, `text-sm medium · ${d.type.groupLabel}`],
    ["text-sm", d.type.bodySample, `text-sm · ${d.type.body}`],
    ["text-xs text-muted-foreground", d.type.hintSample, `text-xs muted-foreground · ${d.type.hint}`],
    ["font-mono text-xs", "0 · 5 jt · 10 jt", `font-mono text-xs · ${d.type.axis}`],
  ] as const;
  return (
    <Specimen name={d.specimens.typeScale} className="flex-col items-start gap-4">
      {rows.map(([cls, sample, caption]) => (
        <div key={caption} className="flex flex-col gap-0.5">
          <span className={cls}>{sample}</span>
          <code className="text-xs text-muted-foreground">{caption}</code>
        </div>
      ))}
    </Specimen>
  );
}

function RadiusSpacing({ d }: { d: Demo }) {
  return (
    <Specimen name={d.specimens.radiusGaps} className="items-end gap-6">
      {["rounded-md", "rounded-lg", "rounded-xl", "rounded-2xl", "rounded-full"].map((cls) => (
        <div key={cls} className="flex flex-col items-center gap-1">
          <div className={`size-14 border-2 border-primary bg-secondary ${cls}`} />
          <code className="text-xs text-muted-foreground">{cls}</code>
        </div>
      ))}
      <Separator orientation="vertical" className="h-16" />
      <div className="flex flex-col items-center gap-1">
        <div
          tabIndex={0}
          role="region"
          aria-label={d.scrollbar}
          className="h-14 w-24 overflow-y-auto rounded-lg border px-2 py-1 text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <p key={n}>{d.scrollLine.replace("{n}", String(n))}</p>
          ))}
        </div>
        <code className="text-xs text-muted-foreground">{d.scrollbar}</code>
      </div>
      <Separator orientation="vertical" className="h-16" />
      {[
        ["gap-2", "w-2"],
        ["gap-4", "w-4"],
        ["gap-6", "w-6"],
      ].map(([name, w]) => (
        <div key={name} className="flex flex-col items-center gap-1">
          <div className={`h-14 ${w} bg-primary/30`} />
          <code className="text-xs text-muted-foreground">{name}</code>
        </div>
      ))}
    </Specimen>
  );
}

function Buttons({ text }: { text: ShowcaseText }) {
  const { common } = text;
  const d = text.t.demo;
  const sample = sampleAction(text);
  const variants = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;
  const sizes = ["xs", "sm", "default", "lg"] as const;
  return (
    <>
      <Specimen name={d.specimens.buttonVariants} file="components/ui/button.tsx">
        {variants.map((variant) => (
          <Button key={variant} variant={variant} onClick={sample}>
            {variant === "destructive" ? <Trash2Icon /> : null}
            {variant}
          </Button>
        ))}
      </Specimen>
      <Specimen name={d.specimens.buttonSizes} file="components/ui/button.tsx">
        {sizes.map((size) => (
          <Button key={size} size={size} onClick={sample}>
            <PlusIcon /> {size}
          </Button>
        ))}
        <Button size="icon" aria-label={common.add} onClick={sample}>
          <PlusIcon />
        </Button>
        <Button size="icon-sm" variant="outline" aria-label={common.edit} onClick={sample}>
          <PencilIcon />
        </Button>
        <Button disabled>{common.saving}</Button>
      </Specimen>
    </>
  );
}

function Toggles({ text }: { text: ShowcaseText }) {
  const { tx } = text;
  const d = text.t.demo;
  const [density, setDensity] = useState("comfortable");
  const [groupBy, setGroupBy] = useState("date");
  return (
    <Specimen name="Toggle, ToggleGroup" file="components/ui/toggle-group.tsx">
      {/* The name says what the toggle does; aria-pressed says whether it is on. */}
      <Toggle aria-label={d.clearedOnly}>
        <ListFilterIcon />
      </Toggle>
      <Toggle variant="outline" defaultPressed>
        {d.showFuture}
      </Toggle>
      <ToggleGroup
        value={[groupBy]}
        onValueChange={(value: string[]) => value[0] && setGroupBy(value[0])}
        aria-label={tx.groupBy.label}
        variant="outline"
      >
        {(["date", "person", "account"] as const).map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {tx.groupBy[value]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ToggleGroup
        value={[density]}
        onValueChange={(value: string[]) => value[0] && setDensity(value[0])}
        aria-label={tx.density.label}
        variant="outline"
      >
        {(["comfortable", "compact"] as const).map((value) => (
          <Tooltip key={value}>
            <TooltipTrigger render={<ToggleGroupItem value={value} aria-label={tx.density[value]} />}>
              {value === "comfortable" ? <Rows3Icon /> : <Rows4Icon />}
            </TooltipTrigger>
            <TooltipContent>{tx.density[value]}</TooltipContent>
          </Tooltip>
        ))}
      </ToggleGroup>
    </Specimen>
  );
}

function Menus({ text }: { text: ShowcaseText }) {
  const { common } = text;
  const d = text.t.demo;
  const sample = sampleAction(text);
  return (
    <Specimen name="DropdownMenu, Tooltip" file="components/ui/dropdown-menu.tsx">
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label={d.moreActions} />}>
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={sample}>
            <PencilIcon /> {common.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={sample}>
            <CopyIcon /> {d.duplicate}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={sample}>
            <Trash2Icon /> {common.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip>
        <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label={common.edit} onClick={sample} />}>
          <PencilIcon />
        </TooltipTrigger>
        <TooltipContent>{common.edit}</TooltipContent>
      </Tooltip>
    </Specimen>
  );
}

function Inputs({ text }: { text: ShowcaseText }) {
  const d = text.t.demo;
  const [color, setColor] = useState("");
  const [range, setRange] = useState<DayRange | null>({ from: "2026-11-01", to: "2026-11-30" });
  const [day, setDay] = useState("2026-11-23");
  const [month, setMonth] = useState("2026-11");
  return (
    <Specimen name={d.specimens.inputInField} file="components/form-field.tsx" className="grid items-start gap-4 sm:grid-cols-3">
      <Field id="ds-desc" label={text.tx.description} hint={d.descriptionHint}>
        <Input id="ds-desc" placeholder="Indomaret" {...describedBy("ds-desc", undefined, d.descriptionHint)} />
      </Field>
      <Field id="ds-date" label={text.tx.date}>
        <DateField id="ds-date" value={day} onChange={setDay} locale={intlLocales[text.tabBar.locale]} common={text.common} />
      </Field>
      <Field id="ds-month" label={d.monthField}>
        <DateField id="ds-month" period="month" value={month} onChange={setMonth} locale={intlLocales[text.tabBar.locale]} common={text.common} />
      </Field>
      {/* components/date-range-field.tsx: ReUI's date selector in a popover, a bottom drawer on a phone */}
      <Field id="ds-range" label={d.dateRange}>
        <DateRangeField
          id="ds-range"
          value={range}
          onChange={setRange}
          locale={intlLocales[text.tabBar.locale]}
          text={text.common.dateRange}
          cancelText={text.common.cancel}
          clearLabel={text.tx.filters.allTime}
        />
      </Field>
      {/* components/reui/number-field.tsx: a whole number in a range, with − and + (account statement and due day) */}
      <Field id="ds-number" label={d.numberField}>
        <NumberField defaultValue={25} min={1} max={31} step={1} format={{ maximumFractionDigits: 0 }}>
          <NumberFieldGroup>
            <NumberFieldDecrement aria-label={text.common.lowerField.replace("{field}", d.numberField)} />
            <NumberFieldInput id="ds-number" />
            <NumberFieldIncrement aria-label={text.common.raiseField.replace("{field}", d.numberField)} />
          </NumberFieldGroup>
        </NumberField>
      </Field>
      {/* components/reui/color-picker.tsx: square, hue, hex and suggestions (an account's card color) */}
      <Field id="ds-color" label={d.colorField}>
        <ColorPicker
          id="ds-color"
          value={color}
          fallback="#0060AF"
          onChange={setColor}
          swatches={[
            { value: "#0060AF", label: "Blue" },
            { value: "#0B6B6E", label: "Teal" },
            { value: "#B5121B", label: "Red" },
            { value: "#FDB813", label: "Yellow" },
          ]}
          text={text.common.colorPicker}
          className="w-36"
        />
      </Field>
      <Field id="ds-err" label={d.username} error={d.usernameTaken}>
        <Input id="ds-err" defaultValue="admin" {...describedBy("ds-err", d.usernameTaken)} />
      </Field>
      <Field id="ds-disabled" label={d.disabled}>
        <Input id="ds-disabled" disabled defaultValue="Opening Balance" />
      </Field>
      <Field id="ds-search" label={d.search}>
        <Input id="ds-search" type="search" placeholder={text.tx.filters.search} />
      </Field>
      {/* components/password-input.tsx: InputGroup with a show and hide button */}
      <Field id="ds-password" label={d.password}>
        <PasswordInput
          id="ds-password"
          defaultValue="rahasia123"
          showLabel={text.common.showPassword}
          hideLabel={text.common.hidePassword}
        />
      </Field>
    </Specimen>
  );
}

function Selects({ text }: { text: ShowcaseText }) {
  const d = text.t.demo;
  const [account, setAccount] = useState<string | null>("mandiri");
  const [person, setPerson] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [chips, setChips] = useState<FilterQuery>({
    id: "root",
    type: "group",
    combinator: "and",
    rules: [{ id: "person", type: "rule", path: ["person"], operator: "is_none_of", value: ["Kids"] }],
  });
  const c = text.tx.filters.chips;
  const pickOperators = [
    { value: "is_any_of", label: c.is, arity: "many" as const, inverse: "is_none_of" },
    { value: "is_none_of", label: c.isNot, arity: "many" as const, inverse: "is_any_of" },
  ];
  return (
    <>
    <Specimen name="ChoiceSelect" file="components/choice-select.tsx" className="grid items-start gap-4 sm:grid-cols-3">
      <Field id="ds-account" label={text.tx.account}>
        <ChoiceSelect
          id="ds-account"
          value={account}
          onValueChange={setAccount}
          choices={[
            { value: "mandiri", label: "Mandiri", detail: "IDR" },
            { value: "cash", label: "Cash Suami", detail: "IDR" },
            { value: "cimb-usd", label: "CIMB USD", detail: "USD" },
          ]}
        />
      </Field>
      <Field id="ds-person" label={text.tx.person}>
        <ChoiceSelect
          id="ds-person"
          value={person}
          onValueChange={setPerson}
          choices={[
            { value: null, label: text.tx.filters.anyPerson },
            ...(["Suami", "Istri", "Bersama", "Kids"] as const).map((p) => ({ value: p, label: text.people[p] })),
          ]}
        />
      </Field>
      {/* ten choices or more, with search text: a search box on top (components/ui/combobox.tsx) */}
      <Field id="ds-category" label={text.tx.category}>
        <ChoiceSelect
          id="ds-category"
          value={category}
          onValueChange={setCategory}
          search={text.common.listSearch}
          choices={[
            { value: null, label: text.tx.filters.anyCategory },
            ...["Belanja", "Makan", "Bensin", "Listrik", "Air", "Internet", "Pulsa", "Parkir", "Sekolah", "Obat", "Gaji"].map((n) => ({ value: n, label: n })),
          ]}
        />
      </Field>
      <Field id="ds-select-off" label={d.disabled}>
        <ChoiceSelect id="ds-select-off" value="IDR" onValueChange={() => {}} disabled choices={[{ value: "IDR", label: "IDR" }]} />
      </Field>
    </Specimen>
    {/* components/reui/filters: the Transactions filter chips (features/transactions/transaction-list-parts.tsx) */}
    <Specimen name={d.specimens.filterChips} file="components/reui/filters/filters.tsx" className="block">
      <Filters
        fields={[
          { id: "person", label: text.tx.filters.person, icon: <UserIcon />, type: "select", searchable: false, operators: pickOperators, options: (["Suami", "Istri", "Bersama", "Kids"] as const).map((p) => ({ value: p, label: text.people[p] })) },
          { id: "amount", label: text.tx.filters.amount, icon: <CoinsIcon />, type: "number", operators: [{ value: "gte", label: c.atLeast }, { value: "lte", label: c.atMost }, { value: "between", label: c.between, arity: "range" }] },
        ]}
        query={chips}
        onQueryChange={setChips}
        labels={chipLabels(c)}
      />
    </Specimen>
    </>
  );
}

function Amounts({ text }: { text: ShowcaseText }) {
  const { common } = text;
  const d = text.t.demo;
  const [idr, setIdr] = useState<number | null>(45000);
  const [usd, setUsd] = useState<number | null>(null);
  return (
    <Specimen name="AmountInput" file="components/amount-input.tsx" className="grid items-start gap-4 sm:grid-cols-2">
      <Field id="ds-amount" label={d.amountIdr} hint={common.calculatorHint}>
        <AmountInput
          id="ds-amount"
          value={idr}
          onValueChange={setIdr}
          currency="IDR"
          format="id"
          invalidText={common.calculatorInvalid}
          resultText={common.calculatorResult}
          calculator={common.calculator}
          aria-describedby="ds-amount-hint"
        />
      </Field>
      <Field id="ds-usd" label={d.amountUsd}>
        <AmountInput
          id="ds-usd"
          value={usd}
          onValueChange={setUsd}
          currency="USD"
          format="en"
          placeholder="100+20.50"
          invalidText={common.calculatorInvalid}
          resultText={common.calculatorResult}
          calculator={common.calculator}
        />
      </Field>
    </Specimen>
  );
}

function Choices({ d }: { d: Demo }) {
  const [on, setOn] = useState(true);
  return (
    <Specimen name="Switch, Checkbox" file="components/ui/switch.tsx">
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={on} onCheckedChange={setOn} /> {d.countInReports}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Switch size="sm" defaultChecked /> {d.small}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Switch disabled /> {d.disabled}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox defaultChecked /> {d.categories.groceries}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox /> {d.categories.fuel}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox indeterminate /> {d.someSelected}
      </label>
    </Specimen>
  );
}

function Cards({ text }: { text: ShowcaseText }) {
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

function TransactionsTable({ text }: { text: ShowcaseText }) {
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

function MoneySpecimens() {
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

function People({ people }: { people: Messages["people"] }) {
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

function States({ text }: { text: ShowcaseText }) {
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

function TabsSpecimen({ text }: { text: ShowcaseText }) {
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

function CollapsibleSpecimen({ text }: { text: ShowcaseText }) {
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

function Overlays({ text }: { text: ShowcaseText }) {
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
