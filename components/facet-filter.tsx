"use client";

import { useState } from "react";
import { ChevronDownIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// A filter like Vercel's and Excel's (owner 2026-12-17): one button per field, a checklist of its values
// with a search and Select all; ticking several shows rows matching any of them. No "is" or "is not".

export interface FacetOption {
  value: string;
  label: string;
  /** A quieter word after the label (a currency, a type). */
  detail?: string;
}

export interface FacetText {
  search: string;
  selectAll: string;
  clear: string;
  empty: string;
}

/** "Account", or "Account: BCA", or "Account: BCA +2". */
function summary(label: string, picked: FacetOption[]): React.ReactNode {
  if (picked.length === 0) return label;
  return (
    <>
      {label}: <span className="max-w-32 truncate font-medium">{picked[0]!.label}</span>
      {picked.length > 1 && <span className="text-muted-foreground tabular-nums">+{picked.length - 1}</span>}
    </>
  );
}

function FacetButton({ active, icon, children, onClear, clearLabel }: { active: boolean; icon?: React.ReactNode; children: React.ReactNode; onClear: () => void; clearLabel: string }) {
  return (
    <span className={cn("inline-flex h-9 items-center rounded-full border pointer-coarse:h-11", active ? "border-primary/60 bg-primary/5" : "border-dashed")}>
      <PopoverTrigger render={<button type="button" className="flex h-full items-center gap-1.5 rounded-full pr-2 pl-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:text-muted-foreground" />}>
        {icon}
        {children}
        {!active && <ChevronDownIcon aria-hidden />}
      </PopoverTrigger>
      {active && (
        <button type="button" aria-label={clearLabel} onClick={onClear} className="mr-1 flex size-7 items-center pointer-coarse:mr-0 pointer-coarse:size-11 justify-center rounded-full text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
          <XIcon aria-hidden className="size-3.5" />
        </button>
      )}
    </span>
  );
}

export function FacetFilter({
  label,
  icon,
  options,
  selected,
  onChange,
  text,
}: {
  label: string;
  icon?: React.ReactNode;
  options: FacetOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  text: FacetText;
}) {
  const [search, setSearch] = useState("");
  const chosen = new Set(selected);
  const q = search.trim().toLowerCase();
  const shown = q ? options.filter((o) => `${o.label} ${o.detail ?? ""}`.toLowerCase().includes(q)) : options;
  const allShown = shown.length > 0 && shown.every((o) => chosen.has(o.value));
  const someShown = shown.some((o) => chosen.has(o.value));
  const toggle = (value: string, on: boolean) => onChange(on ? [...selected, value] : selected.filter((v) => v !== value));
  const toggleShown = (on: boolean) => {
    const ids = new Set(shown.map((o) => o.value));
    onChange(on ? [...new Set([...selected, ...ids])] : selected.filter((v) => !ids.has(v)));
  };

  return (
    <Popover onOpenChange={(open) => !open && setSearch("")}>
      <FacetButton active={selected.length > 0} icon={icon} onClear={() => onChange([])} clearLabel={`${text.clear}: ${label}`}>
        {summary(label, options.filter((o) => chosen.has(o.value)))}
      </FacetButton>
      <PopoverContent align="start" className="w-72 gap-2 p-2">
        {options.length > 7 && <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={text.search} aria-label={text.search} className="h-9" />}
        {shown.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">{text.empty}</p>
        ) : (
          <>
            <label className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-accent">
              <Checkbox checked={allShown} indeterminate={someShown && !allShown} onCheckedChange={(on) => toggleShown(on === true)} />
              {text.selectAll}
            </label>
            <ul role="group" aria-label={label} className="flex max-h-72 flex-col overflow-y-auto border-t pt-1">
              {shown.map((o) => (
                <li key={o.value}>
                  <label className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-accent">
                    <Checkbox checked={chosen.has(o.value)} onCheckedChange={(on) => toggle(o.value, on === true)} />
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    {o.detail && <span className="shrink-0 text-xs text-muted-foreground">{o.detail}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
        {selected.length > 0 && (
          <Button variant="ghost" size="sm" className="self-end" onClick={() => onChange([])}>
            {text.clear}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** A range, "from" and "to", either one may stay empty. */
export function RangeFilter({
  label,
  icon,
  min,
  max,
  onChange,
  text,
  format,
}: {
  label: string;
  icon?: React.ReactNode;
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
  text: { from: string; to: string; clear: string; apply: string };
  format: (value: number) => string;
}) {
  const [draft, setDraft] = useState({ min: min?.toString() ?? "", max: max?.toString() ?? "" });
  const active = min !== null || max !== null;
  const read = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));
  const shown = active ? (
    <>
      {label}: <span className="font-medium tabular-nums">{min !== null && max !== null ? `${format(min)}–${format(max)}` : min !== null ? `≥ ${format(min)}` : `≤ ${format(max!)}`}</span>
    </>
  ) : (
    label
  );
  return (
    <Popover onOpenChange={(open) => open && setDraft({ min: min?.toString() ?? "", max: max?.toString() ?? "" })}>
      <FacetButton active={active} icon={icon} onClear={() => onChange(null, null)} clearLabel={`${text.clear}: ${label}`}>
        {shown}
      </FacetButton>
      <PopoverContent align="start" className="w-64 gap-3">
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            onChange(read(draft.min), read(draft.max));
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <Input inputMode="decimal" aria-label={text.from} placeholder={text.from} value={draft.min} onChange={(e) => setDraft((d) => ({ ...d, min: e.target.value }))} />
            <Input inputMode="decimal" aria-label={text.to} placeholder={text.to} value={draft.max} onChange={(e) => setDraft((d) => ({ ...d, max: e.target.value }))} />
          </div>
          <Button type="submit" size="sm">
            {text.apply}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
