"use client";

import { useState } from "react";
import { ArrowLeftRightIcon, BellIcon, CalendarDaysIcon, CarIcon, CopyIcon, ListFilterIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, ReceiptTextIcon, Rows3Icon, Rows4Icon, Trash2Icon, WalletIcon, WrenchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { sampleAction, Specimen } from "./design-system-specimen";
import type { ShowcaseText, Demo } from "./design-system-showcase";

// Specimens: color, type, spacing, buttons, toggles and menus (split from design-system-showcase.tsx).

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

export const icons = [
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

export const badgeVariants = ["default", "secondary", "outline", "destructive", "ghost", "link"] as const;

export function Colors({ text }: { text: ShowcaseText }) {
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
          <div className="h-10 rounded-lg border border-field bg-input/30" />
          <code className="text-xs text-muted-foreground">field</code>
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

/**
 * Surfaces in layers (owner 2026-12-18, docs/23-REDESIGN.md §1): each nested block takes the next step,
 * and only a page card and what floats carry a shadow.
 */
export function Surfaces({ text }: { text: ShowcaseText }) {
  const d = text.t.demo;
  return (
    <>
      <Specimen name={d.specimens.surfaceSteps} file="app/globals.css" className="block p-0">
        <div className="flex flex-col gap-3 bg-surface-0 p-4">
          <code className="text-xs text-muted-foreground">surface-0 · background</code>
          <div className="flex flex-col gap-3 rounded-xl border bg-surface-1 p-4 shadow-card">
            <code className="text-xs text-muted-foreground">surface-1 · card · shadow-card</code>
            <div className="flex flex-col gap-2 rounded-lg bg-surface-2 p-3">
              <code className="text-xs text-muted-foreground">surface-2 · muted</code>
              <span className="font-heading text-xl font-semibold tabular-nums">Rp 5.180.000</span>
              <div className="flex flex-wrap gap-2">
                {["surface-3", "Rp 12 rb", "Rp 3,8 jt"].map((label) => (
                  <span key={label} className="rounded-md bg-surface-3 px-2 py-1 text-xs">
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Specimen>
      <Specimen name={d.specimens.elevation} file="app/globals.css" className="grid grid-cols-1 gap-4 bg-surface-0 p-4 sm:grid-cols-3">
        <div className="flex h-20 items-end rounded-xl border bg-card p-3 shadow-card">
          <code className="text-xs text-muted-foreground">shadow-card</code>
        </div>
        <div className="flex h-20 items-end rounded-xl bg-popover p-3 shadow-float ring-1 ring-foreground/5">
          <code className="text-xs text-muted-foreground">shadow-float</code>
        </div>
        <div className="flex h-20 items-end rounded-xl border bg-card p-2 shadow-card">
          <div className="flex w-full items-end rounded-lg bg-surface-2 p-2">
            <code className="text-xs text-muted-foreground">surface-2 · no shadow</code>
          </div>
        </div>
      </Specimen>
    </>
  );
}

export function Typography({ text }: { text: ShowcaseText }) {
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

export function RadiusSpacing({ d }: { d: Demo }) {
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

export function Buttons({ text }: { text: ShowcaseText }) {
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

export function Toggles({ text }: { text: ShowcaseText }) {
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

export function Menus({ text }: { text: ShowcaseText }) {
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
