"use client";

import { BackLink } from "@/components/back-link";
import { Trash2Icon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { TabBarPreview } from "@/components/tabbar";
import { TopBarPreview } from "@/components/top-bar";
import { AccountCard } from "@/components/account-card";
import type { Locale } from "@/lib/i18n/config";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { intlLocales } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { AreaChartSpecimen, BudgetMeter, CategoryChartSpecimen, IncomeExpenseChart, KpiTiles } from "./design-system-charts";
import { designGroups, type DesignSection } from "./design-system.sections";
import { sampleAction, Section, Specimen } from "./design-system-specimen";
import { icons, badgeVariants, Colors, Surfaces, Typography, RadiusSpacing, Buttons, Toggles, Menus } from "./specimens-basics";
import { Inputs, Selects, Amounts, Choices } from "./specimens-forms";
import { Cards, TransactionsTable, MoneySpecimens, People, States, TabsSpecimen, CollapsibleSpecimen, Overlays } from "./specimens-data";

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

export type Demo = Messages["designSystem"]["demo"];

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

function SectionBody({ id, text }: { id: DesignSection; text: ShowcaseText }) {
  const d = text.t.demo;
  switch (id) {
    case "colors":
      return <Colors text={text} />;
    case "surfaces":
      return <Surfaces text={text} />;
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
              money: text.tabBar.money,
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
