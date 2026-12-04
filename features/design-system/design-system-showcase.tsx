"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowLeftIcon,
  ArrowLeftRightIcon,
  BellIcon,
  CalendarDaysIcon,
  CarIcon,
  ChevronRightIcon,
  CopyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  ReceiptTextIcon,
  SearchXIcon,
  Trash2Icon,
  TriangleAlertIcon,
  WalletIcon,
  WrenchIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar";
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
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field } from "@/components/form-field";
import { Money } from "@/components/money";
import type { Messages } from "@/lib/i18n/messages";
import { getColorByString } from "@/lib/utils/color";
import { AreaChartSpecimen, BudgetMeter, CategoryChartSpecimen, IncomeExpenseChart, KpiTiles } from "./design-system-charts";
import { designGroups, type DesignSection } from "./design-system.sections";

// Every component Prime uses, grouped like the sidebar of this page (design-system.sections.ts).
// Sample values only; no reads or writes. Text of the page is in messages "designSystem"; the
// specimen labels reuse the app's own messages where a screen already has them.

export interface ShowcaseText {
  t: Messages["designSystem"];
  common: Messages["common"];
  people: Messages["people"];
  types: Messages["transactionTypes"];
  tx: Messages["transactions"];
  states: Messages["states"];
}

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

/** One component on show: its name and file, then the live specimen. */
function Specimen({ name, file, children, className }: { name: string; file?: string; children: ReactNode; className?: string }) {
  return (
    <figure className="flex flex-col overflow-hidden rounded-xl border">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/50 px-3 py-1.5 text-xs">
        <span className="font-medium">{name}</span>
        {file && <code className="text-muted-foreground">{file}</code>}
      </figcaption>
      <div className={`flex flex-wrap items-center gap-3 p-4 ${className ?? ""}`}>{children}</div>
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
  ["border", "foreground"],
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

function SectionBody({ id, text }: { id: DesignSection; text: ShowcaseText }) {
  switch (id) {
    case "colors":
      return <Colors />;
    case "typography":
      return <Typography />;
    case "radius":
      return <RadiusSpacing />;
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
      return <Buttons common={text.common} />;
    case "toggles":
      return <Toggles tx={text.tx} />;
    case "menus":
      return <Menus common={text.common} />;
    case "inputs":
      return <Inputs text={text} />;
    case "selects":
      return <Selects text={text} />;
    case "amount":
      return <Amounts common={text.common} />;
    case "choices":
      return <Choices />;
    case "badges":
      return (
        <Specimen name="Badge" file="components/ui/badge.tsx">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="destructive">Destructive</Badge>
          <Badge variant="ghost">Ghost</Badge>
          <Badge variant="link">Link</Badge>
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
    case "tabs":
      return <TabsSpecimen tx={text.tx} />;
    case "breadcrumb":
      return (
        <Specimen name="Breadcrumb / back link" file="components/ui/breadcrumb.tsx" className="flex-col items-start">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#breadcrumb">Accounts</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Mandiri</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <a href="#breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeftIcon className="size-4" /> All accounts
          </a>
        </Specimen>
      );
    case "collapsible":
      return <CollapsibleSpecimen text={text} />;
    case "sheets":
      return <Overlays text={text} />;
    case "toasts":
      return (
        <Specimen name="toast.add" file="components/ui/toast.tsx">
          <Button variant="outline" onClick={() => toast.add({ title: text.tx.saved, type: "success" })}>
            Success
          </Button>
          <Button variant="outline" onClick={() => toast.add({ title: text.common.deleted, type: "info" })}>
            Info
          </Button>
          <Button variant="outline" onClick={() => toast.add({ title: "No exchange rate is stored for USD yet.", type: "warning" })}>
            Warning
          </Button>
          <Button variant="outline" onClick={() => toast.add({ title: "Something went wrong while saving.", type: "error" })}>
            Error
          </Button>
        </Specimen>
      );
    case "kpi":
      return (
        <Specimen name="KPI tile" file="features/design-system/design-system-charts.tsx" className="block">
          <KpiTiles sample={text.t.sample} />
        </Specimen>
      );
    case "barChart":
      return (
        <Specimen name="ChartContainer + BarChart" file="components/ui/chart.tsx" className="block">
          <IncomeExpenseChart t={text.t} />
        </Specimen>
      );
    case "areaChart":
      return (
        <Specimen name="ChartContainer + AreaChart" file="components/ui/chart.tsx" className="block">
          <AreaChartSpecimen t={text.t} />
        </Specimen>
      );
    case "categoryChart":
      return (
        <Specimen name="ChartContainer + BarChart (horizontal)" file="components/ui/chart.tsx" className="block">
          <CategoryChartSpecimen t={text.t} />
        </Specimen>
      );
    case "meter":
      return (
        <Specimen name="Budget meter" className="block">
          <BudgetMeter sample={text.t.sample} />
        </Specimen>
      );
  }
}

function Colors() {
  return (
    <>
      <Specimen name="Semantic tokens" file="app/globals.css" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {colorTokens.map(([bg, fg]) => (
          <div key={bg} className="flex flex-col overflow-hidden rounded-lg border">
            <div className="flex h-14 items-end px-2 pb-1 text-xs font-medium" style={{ background: `var(--${bg})`, color: `var(--${fg})` }}>
              Aa 12.500
            </div>
            <code className="px-2 py-1 text-xs text-muted-foreground">{bg}</code>
          </div>
        ))}
      </Specimen>
      <Specimen name="Chart series, in order" file="app/globals.css" className="grid grid-cols-5 gap-2">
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

function Typography() {
  return (
    <Specimen name="Type scale" className="flex-col items-start gap-4">
      <div className="flex flex-col gap-0.5">
        <span className="font-heading text-[28px] font-semibold tabular-nums md:text-[32px]">Rp 5.180.000</span>
        <code className="text-xs text-muted-foreground">font-heading text-[28px] md:text-[32px] semibold · big numbers</code>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-heading text-xl font-semibold">Transactions</span>
        <code className="text-xs text-muted-foreground">font-heading text-xl semibold · page title (h1)</code>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-heading text-lg font-semibold">Foundations</span>
        <code className="text-xs text-muted-foreground">font-heading text-lg semibold · group title</code>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-base font-semibold">Accounts</span>
        <code className="text-xs text-muted-foreground">text-base semibold · section title</code>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-sm">You spent Rp 1.250.000 this week.</span>
        <code className="text-xs text-muted-foreground">text-sm · body (14 px)</code>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">Cannot change once the account has transactions.</span>
        <code className="text-xs text-muted-foreground">text-xs muted-foreground · hints and captions</code>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-mono text-xs">0 · 5 jt · 10 jt</span>
        <code className="text-xs text-muted-foreground">font-mono text-xs · chart axis labels only</code>
      </div>
    </Specimen>
  );
}

function RadiusSpacing() {
  return (
    <Specimen name="Radius and gaps" className="items-end gap-6">
      {[
        ["rounded-md", "rounded-md"],
        ["rounded-lg", "rounded-lg"],
        ["rounded-xl", "rounded-xl"],
        ["rounded-2xl", "rounded-2xl"],
        ["rounded-full", "rounded-full"],
      ].map(([name, cls]) => (
        <div key={name} className="flex flex-col items-center gap-1">
          <div className={`size-14 border-2 border-primary bg-secondary ${cls}`} />
          <code className="text-xs text-muted-foreground">{name}</code>
        </div>
      ))}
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

function Buttons({ common }: { common: Messages["common"] }) {
  const variants = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;
  const sizes = ["xs", "sm", "default", "lg"] as const;
  return (
    <>
      <Specimen name="Button variants" file="components/ui/button.tsx">
        {variants.map((variant) => (
          <Button key={variant} variant={variant}>
            {variant === "destructive" ? <Trash2Icon /> : null}
            {variant}
          </Button>
        ))}
      </Specimen>
      <Specimen name="Button sizes, icon, disabled" file="components/ui/button.tsx">
        {sizes.map((size) => (
          <Button key={size} size={size}>
            <PlusIcon /> {size}
          </Button>
        ))}
        <Button size="icon" aria-label={common.add}>
          <PlusIcon />
        </Button>
        <Button size="icon-sm" variant="outline" aria-label={common.edit}>
          <PencilIcon />
        </Button>
        <Button disabled>{common.saving}</Button>
      </Specimen>
    </>
  );
}

function Toggles({ tx }: { tx: Messages["transactions"] }) {
  const [density, setDensity] = useState("comfortable");
  return (
    <Specimen name="Toggle, ToggleGroup" file="components/ui/toggle-group.tsx">
      <Toggle aria-label="Bold">B</Toggle>
      <Toggle variant="outline" defaultPressed aria-label="Pressed">
        Pressed
      </Toggle>
      <ToggleGroup
        value={[density]}
        onValueChange={(value: string[]) => value[0] && setDensity(value[0])}
        aria-label={tx.density.label}
        variant="outline"
      >
        <ToggleGroupItem value="comfortable">{tx.density.comfortable}</ToggleGroupItem>
        <ToggleGroupItem value="compact">{tx.density.compact}</ToggleGroupItem>
      </ToggleGroup>
    </Specimen>
  );
}

function Menus({ common }: { common: Messages["common"] }) {
  return (
    <Specimen name="DropdownMenu, Tooltip" file="components/ui/dropdown-menu.tsx">
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More actions" />}>
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>
            <PencilIcon /> {common.edit}
          </DropdownMenuItem>
          <DropdownMenuItem>
            <CopyIcon /> Duplicate
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive">
            <Trash2Icon /> {common.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip>
        <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label={common.edit} />}>
          <PencilIcon />
        </TooltipTrigger>
        <TooltipContent>{common.edit}</TooltipContent>
      </Tooltip>
    </Specimen>
  );
}

function Inputs({ text }: { text: ShowcaseText }) {
  return (
    <Specimen name="Input in Field" file="components/form-field.tsx" className="grid items-start gap-4 sm:grid-cols-3">
      <Field id="ds-desc" label={text.tx.description} hint="Feeds the keyword suggestion.">
        <Input id="ds-desc" placeholder="Indomaret" {...describedBy("ds-desc", undefined, "x")} />
      </Field>
      <Field id="ds-date" label={text.tx.date}>
        <Input id="ds-date" type="date" defaultValue="2026-11-23" />
      </Field>
      <Field id="ds-err" label="Username" error="This username is taken.">
        <Input id="ds-err" defaultValue="admin" {...describedBy("ds-err", "taken")} />
      </Field>
      <Field id="ds-disabled" label="Disabled">
        <Input id="ds-disabled" disabled defaultValue="Opening Balance" />
      </Field>
      <Field id="ds-search" label="Search">
        <Input id="ds-search" type="search" placeholder={text.tx.filters.search} />
      </Field>
    </Specimen>
  );
}

function Selects({ text }: { text: ShowcaseText }) {
  const [account, setAccount] = useState<string | null>("mandiri");
  const [person, setPerson] = useState<string | null>(null);
  return (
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
      <Field id="ds-select-off" label="Disabled">
        <ChoiceSelect id="ds-select-off" value="IDR" onValueChange={() => {}} disabled choices={[{ value: "IDR", label: "IDR" }]} />
      </Field>
    </Specimen>
  );
}

function Amounts({ common }: { common: Messages["common"] }) {
  const [idr, setIdr] = useState<number | null>(45000);
  const [usd, setUsd] = useState<number | null>(null);
  return (
    <Specimen name="AmountInput" file="components/amount-input.tsx" className="grid items-start gap-4 sm:grid-cols-2">
      <Field id="ds-amount" label="Amount (IDR)" hint={common.calculatorHint}>
        <AmountInput
          id="ds-amount"
          value={idr}
          onValueChange={setIdr}
          currency="IDR"
          format="id"
          invalidText={common.calculatorInvalid}
          resultText={common.calculatorResult}
          aria-describedby="ds-amount-hint"
        />
      </Field>
      <Field id="ds-usd" label="Amount (USD, en format)">
        <AmountInput
          id="ds-usd"
          value={usd}
          onValueChange={setUsd}
          currency="USD"
          format="en"
          placeholder="100+20.50"
          invalidText={common.calculatorInvalid}
          resultText={common.calculatorResult}
        />
      </Field>
    </Specimen>
  );
}

function Choices() {
  const [on, setOn] = useState(true);
  return (
    <Specimen name="Switch, Checkbox" file="components/ui/switch.tsx">
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={on} onCheckedChange={setOn} /> Count in reports
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Switch size="sm" defaultChecked /> Small
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Switch disabled /> Disabled
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox defaultChecked /> Groceries
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox /> Fuel
      </label>
    </Specimen>
  );
}

function Cards({ text }: { text: ShowcaseText }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Specimen name="Card" file="components/ui/card.tsx" className="block">
        <Card>
          <CardHeader>
            <CardTitle>Mandiri</CardTitle>
            <CardDescription>Bank · Husband</CardDescription>
            <CardAction>
              <Button variant="outline" size="sm">
                <PencilIcon /> {text.common.edit}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <Money amount={4500000} currency="IDR" format="id" className="font-heading text-2xl font-semibold" />
          </CardContent>
          <CardFooter className="text-xs text-muted-foreground">174 entries</CardFooter>
        </Card>
      </Specimen>
      <Specimen name="List rows in one container" className="block">
        <ul className="flex flex-col divide-y rounded-xl border">
          {[
            ["Mandiri", "Husband", 4500000, "IDR"],
            ["Cash Suami", "Husband", 350000, "IDR"],
            ["CIMB USD", "Shared", 1200, "USD"],
          ].map(([name, person, amount, currency]) => (
            <li key={name as string}>
              <a href="#cards" className="flex min-h-11 items-center justify-between gap-4 px-3 py-2.5 hover:bg-accent first:rounded-t-xl last:rounded-b-xl">
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{name}</span>
                  <span className="text-xs text-muted-foreground">{person}</span>
                </span>
                <span className="flex items-center gap-2">
                  <Money amount={amount as number} currency={currency as "IDR" | "USD"} format="id" className="text-sm" />
                  <ChevronRightIcon className="size-4 text-muted-foreground" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Specimen>
    </div>
  );
}

function TransactionsTable({ text }: { text: ShowcaseText }) {
  const c = text.tx.columns;
  const rows = [
    { day: text.tx.today, items: [["Groceries", "Indomaret", "Cash Suami", "Suami", -45000, "expense"], [text.tx.transferOf, "Tarik tunai", "Mandiri → Cash Suami", "Suami", -100000, "transfer"]] },
    { day: "Sat 22 Nov", items: [["Salary", "", "Mandiri", "Suami", 12500000, "income"]] },
  ] as const;
  return (
    <Specimen name="Table" file="components/ui/table.tsx" className="block p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{c.category}</TableHead>
            <TableHead className="hidden md:table-cell">{c.description}</TableHead>
            <TableHead className="hidden md:table-cell">{c.account}</TableHead>
            <TableHead className="hidden md:table-cell">{c.person}</TableHead>
            <TableHead className="text-right">{c.amount}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.flatMap((group) => [
            <TableRow key={group.day} className="bg-muted/50 hover:bg-muted/50">
              <TableHead colSpan={5} scope="colgroup" className="h-8 text-xs text-muted-foreground">
                {group.day}
              </TableHead>
            </TableRow>,
            ...group.items.map(([category, description, account, person, amount, tone], i) => (
              <TableRow key={`${group.day}-${i}`} className={i === 0 && group.day === text.tx.today ? "bg-highlight" : ""}>
                <TableCell className="py-3">
                  <span className="flex flex-col gap-0.5">
                    <span className="font-medium">{category}</span>
                    <span className="text-xs text-muted-foreground md:hidden">{[description, account].filter(Boolean).join(" · ")}</span>
                  </span>
                </TableCell>
                <TableCell className="hidden md:table-cell">{description}</TableCell>
                <TableCell className="hidden md:table-cell">{account}</TableCell>
                <TableCell className="hidden md:table-cell">{text.people[person]}</TableCell>
                <TableCell className="text-right">
                  <Money amount={amount} currency="IDR" format="id" tone={tone} signed />
                </TableCell>
              </TableRow>
            )),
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
            <AvatarFallback style={getColorByString(people[p]).style}>
              {people[p].slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {people[p]}
        </span>
      ))}
      <AvatarGroup>
        {names.map((p) => (
          <Avatar key={p} size="sm">
            <AvatarFallback style={getColorByString(people[p]).style}>
              {people[p].slice(0, 1)}
            </AvatarFallback>
          </Avatar>
        ))}
      </AvatarGroup>
    </Specimen>
  );
}

function States({ text }: { text: ShowcaseText }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Specimen name="Empty" className="block">
        <div className="flex flex-col items-start gap-3 text-sm text-muted-foreground">
          <ReceiptTextIcon className="size-4" />
          {text.tx.empty}
          <Button size="sm">
            <PlusIcon /> {text.tx.add}
          </Button>
        </div>
      </Specimen>
      <Specimen name="Loading (Skeleton)" file="components/ui/skeleton.tsx" className="block">
        <div role="status" aria-label={text.states.loading} className="flex flex-col gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </Specimen>
      <Specimen name="Error" className="block">
        <div role="alert" className="flex flex-col items-start gap-3 text-sm">
          <TriangleAlertIcon className="size-4 text-destructive" />
          <span>{text.states.errorTitle}</span>
          <Button size="sm" variant="outline">
            {text.states.retry}
          </Button>
        </div>
      </Specimen>
      <Specimen name="Not found" className="block md:col-span-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <SearchXIcon className="size-4" /> {text.states.notFoundBody}
        </div>
      </Specimen>
    </div>
  );
}

function TabsSpecimen({ tx }: { tx: Messages["transactions"] }) {
  return (
    <Specimen name="Tabs" file="components/ui/tabs.tsx" className="block">
      <Tabs defaultValue="EXPENSE">
        <TabsList>
          {(["EXPENSE", "INCOME", "TRANSFER", "OFFICE"] as const).map((m) => (
            <TabsTrigger key={m} value={m}>
              {tx.modes[m]}
            </TabsTrigger>
          ))}
        </TabsList>
        {(["EXPENSE", "INCOME", "TRANSFER", "OFFICE"] as const).map((m) => (
          <TabsContent key={m} value={m} className="pt-3 text-sm text-muted-foreground">
            {tx.modes[m]}: the categories of this mode are offered.
          </TabsContent>
        ))}
      </Tabs>
    </Specimen>
  );
}

function CollapsibleSpecimen({ text }: { text: ShowcaseText }) {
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
              Transfer Out · Mandiri <Money amount={-100000} currency="IDR" format="id" tone="transfer" signed />
            </li>
            <li className="flex justify-between px-3 py-2">
              Transfer In · Cash Suami <Money amount={100000} currency="IDR" format="id" tone="transfer" signed />
            </li>
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </Specimen>
  );
}

function Overlays({ text }: { text: ShowcaseText }) {
  return (
    <Specimen name="Sheet, Drawer" file="components/ui/sheet.tsx">
      <Sheet>
        <SheetTrigger render={<Button variant="outline" />}>Open sheet</SheetTrigger>
        <SheetContent className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{text.tx.add}</SheetTitle>
            <SheetDescription>Forms open here, from the right; full width on a phone.</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
      <Drawer>
        <DrawerTrigger render={<Button variant="outline" />}>Open drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{text.tx.account}</DrawerTitle>
            <DrawerDescription>A bottom drawer for quick picks on a phone.</DrawerDescription>
          </DrawerHeader>
        </DrawerContent>
      </Drawer>
    </Specimen>
  );
}
