"use client";

import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CalendarRangeIcon } from "lucide-react";
import { cn } from "cn";
import type { DateSelectorI18nConfig, DateSelectorPeriodType } from "@/components/reui/date-selector";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Messages } from "@/lib/i18n/messages";
import { draftFromRange, draftFromSelector, rangeLabel, rangeOfDraft, selectorFromDraft, type DayRange, type RangeDraft } from "./date-range.rules";

// Prime's one date range control (DESIGN.md §9, "Date ranges"; owner request 2026-12-06): a field that
// shows the range in words and opens ReUI's date selector (free registry, `components/reui`) fixed to a
// range. Picks wait for Apply, so a filter does not reload on every click. Days, months, quarters and
// years; one pick alone means that one day, month, quarter or year. While it is open the field holds
// one draft, the tab and the two ends (owner, 2026-12-08); the selector is controlled and draws it.

export type DateRangeText = Messages["common"]["dateRange"];

// The selector (with react-day-picker and date-fns) loads when a field first opens, not with the page;
// pointing at or focusing a field starts the download early. The space keeps the popover from jumping.
const loadSelector = () => import("@/components/reui/date-selector");
export const DateSelector = dynamic(() => loadSelector().then((m) => m.DateSelector), {
  ssr: false,
  loading: () => <div className="h-72 w-full sm:w-110" />,
});
export const preload = () => void loadSelector();

const allPeriods: DateSelectorPeriodType[] = ["day", "month", "quarter", "year"];

/** The selector's words in the reader's language: names from Intl, the rest from the messages. */
export function selectorText(locale: string, text: DateRangeText, cancel: string): Partial<DateSelectorI18nConfig> {
  const month = (style: "long" | "short") => {
    const f = new Intl.DateTimeFormat(locale, { month: style, timeZone: "UTC" });
    return Array.from({ length: 12 }, (_, m) => f.format(new Date(Date.UTC(2026, m, 1))));
  };
  const weekday = (style: "long" | "narrow" | "short") => {
    const f = new Intl.DateTimeFormat(locale, { weekday: style, timeZone: "UTC" });
    // 2026-01-04 is a Sunday: the selector's lists start on Sunday
    return Array.from({ length: 7 }, (_, d) => f.format(new Date(Date.UTC(2026, 0, 4 + d))));
  };
  return {
    locale,
    apply: text.apply,
    cancel,
    today: text.today,
    previousMonth: text.previousMonth,
    nextMonth: text.nextMonth,
    periodTypes: { day: text.day, month: text.month, quarter: text.quarter, halfYear: text.quarter, year: text.year },
    months: month("long"),
    monthsShort: month("short"),
    quarters: [1, 2, 3, 4].map((n) => text.quarterShort.replace("{n}", String(n))),
    weekdays: weekday("long"),
    weekdaysShort: weekday("short"),
  };
}

/** Monday or Sunday first, as the reader's region does. */
export function weekStart(locale: string): 0 | 1 {
  const info = (new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } }).getWeekInfo?.();
  return info?.firstDay === 7 ? 0 : 1;
}

/** The field's face, shared with the single date field (components/date-field.tsx): a select box's style. */
export const dateTriggerClass =
  "flex h-9 w-full min-w-0 items-center gap-2 rounded-lg pointer-coarse:h-11 border border-field bg-input/30 px-3 text-left text-sm whitespace-nowrap transition-colors outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:hover:bg-input/50";

export function DateRangeField({
  id,
  value,
  onChange,
  locale,
  text,
  cancelText,
  periods = allPeriods,
  minYear,
  maxYear,
  clearLabel,
  emptyLabel,
  formatValue,
  className,
  align = "start",
  ...aria
}: {
  id: string;
  value: DayRange | null;
  onChange: (value: DayRange | null) => void;
  /** Intl locale (`en-GB`, `id-ID`). */
  locale: string;
  text: DateRangeText;
  cancelText: string;
  /** What the selector offers; the first is where an empty field opens. */
  periods?: DateSelectorPeriodType[];
  minYear?: number;
  maxYear?: number;
  /** When set, the popover offers an empty choice with this name ("All time", "No dates"). */
  clearLabel?: string;
  /** What the field shows with no range. Defaults to `clearLabel`, then "Choose dates". */
  emptyLabel?: string;
  /** Words for a chosen range, when a field means something more than the days ("from 3 Nov 2026"). */
  formatValue?: (range: DayRange) => string;
  className?: string;
  align?: "start" | "center" | "end";
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // focus opens on the hint, never on a button: Enter at once must not clear or apply anything
  const hintRef = useRef<HTMLParagraphElement>(null);
  const [draft, setDraft] = useState<RangeDraft>(() => draftFromRange(value, periods));
  // the grids draw the draft; a pick comes back as the next draft
  const shownValue = useMemo(() => selectorFromDraft(draft), [draft]);
  const picked = rangeOfDraft(draft);
  const i18n = useMemo(() => selectorText(locale, text, cancelText), [locale, text, cancelText]);
  const thisYear = new Date().getFullYear();
  const isMobile = useIsMobile();
  // money looks back: an empty calendar ends on this month (one month on a phone, last and this on a computer)
  const defaultMonth = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() - (isMobile ? 0 : 1), 1);
  }, [isMobile]);
  function openChange(next: boolean) {
    // each opening starts from the applied range
    if (next) setDraft(draftFromRange(value, periods));
    setOpen(next);
  }

  function choose(range: DayRange | null) {
    onChange(range);
    setOpen(false);
  }

  const shown = value ? (formatValue ?? ((r: DayRange) => rangeLabel(r, locale)))(value) : (emptyLabel ?? clearLabel ?? text.choose);
  const triggerClass = cn(dateTriggerClass, !value && "text-muted-foreground", className);
  const face = (
    <>
      <CalendarRangeIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate tabular-nums">{shown}</span>
    </>
  );
  const selector = (
    <DateSelector
      value={shownValue}
      onChange={(next) => setDraft(draftFromSelector(next))}
      presetMode="between"
      showFilterToggle={false}
      showInput={false}
      periodTypes={periods}
      defaultPeriodType={periods[0]}
      defaultMonth={defaultMonth}
      minYear={minYear ?? thisYear - 10}
      maxYear={maxYear ?? thisYear}
      i18n={i18n}
      weekStartsOn={weekStart(locale)}
      className="sm:w-110"
    />
  );
  const summary = (
    <p className="min-w-0 text-sm tabular-nums" aria-live="polite" data-range-draft>
      {picked ? rangeLabel(picked, locale) : <span className="text-muted-foreground">{text.choose}</span>}
    </p>
  );
  // on a phone the buttons share the row and stand 44 px tall (DESIGN.md §9)
  const buttons = (tall: boolean) => (
    <>
      {clearLabel && (
        <Button type="button" variant="ghost" className={tall ? "h-11 flex-1" : undefined} onClick={() => choose(null)}>
          {clearLabel}
        </Button>
      )}
      <Button type="button" variant="outline" className={tall ? "h-11 flex-1" : undefined} onClick={() => setOpen(false)}>
        {cancelText}
      </Button>
      <Button type="button" disabled={!picked} className={tall ? "h-11 flex-1" : undefined} onClick={() => choose(picked)}>
        {text.apply}
      </Button>
    </>
  );

  // a phone gets a bottom drawer: a popover under a field near the bottom has no room and runs off the top
  if (isMobile) {
    return (
      <>
        <button type="button" id={id} {...aria} className={triggerClass} onPointerEnter={preload} onFocus={preload} onClick={() => openChange(true)}>
          {face}
        </button>
        <Drawer open={open} onOpenChange={openChange}>
          <DrawerContent initialFocus={hintRef}>
            <DrawerHeader>
              <DrawerTitle>{text.dialog}</DrawerTitle>
              <DrawerDescription ref={hintRef} tabIndex={-1} className="outline-none">
                {text.hint}
              </DrawerDescription>
            </DrawerHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3">{selector}</div>
            <DrawerFooter className="gap-3 border-t pt-3">
              {summary}
              <div className="flex gap-2">{buttons(true)}</div>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={openChange}>
      <PopoverTrigger id={id} {...aria} className={triggerClass} onPointerEnter={preload} onFocus={preload}>
        {face}
      </PopoverTrigger>
      <PopoverContent align={align} aria-label={text.dialog} initialFocus={hintRef} className="w-auto gap-3">
        <p ref={hintRef} tabIndex={-1} className="text-xs text-muted-foreground outline-none">
          {text.hint}
        </p>
        {selector}
        <div className="flex items-center gap-2 border-t pt-3">
          <div className="mr-auto">{summary}</div>
          {buttons(false)}
        </div>
      </PopoverContent>
    </Popover>
  );
}
