"use client";

import { useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { CalendarIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { defaultLocale, hasLocale, intlLocales } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { DateSelector, dateTriggerClass, preload, selectorText, weekStart } from "./date-range-field";
import { localDate, localDay, rangeLabel } from "./date-range.rules";

// One date or one month, in the same control as a range (owner 2026-12-09: "single date picker and range picker have
// different UI, UX fail"): the select box's face with the day in words, the same calendar in a popover on a
// computer and a bottom drawer on a phone, and the same Cancel and Apply. Days only; a tap picks the day,
// Apply sets it. The value is a calendar day, `yyyy-MM-dd`, or "" for none. `period="month"` picks a whole
// month from the month grid instead, and the value is `yyyy-MM` (owner 2026-12-14: one component for every
// single date, never the browser's own picker).

export function DateField({
  id,
  period = "day",
  value,
  onChange,
  locale: localeProp,
  common,
  clearLabel,
  disabled,
  minYear,
  maxYear,
  className,
  align = "start",
  ...aria
}: {
  id: string;
  /** What is picked: a day, or a whole month. */
  period?: "day" | "month";
  value: string;
  onChange: (value: string) => void;
  /** Intl locale (`en-GB`, `id-ID`); by default the page's language. */
  locale?: string;
  /** The field's words (`dateField`), the calendar's (`dateRange`) and Cancel. */
  common: Pick<Messages["common"], "dateField" | "dateRange" | "cancel">;
  /** When set, the field may be empty: this choice clears it ("No end date"). */
  clearLabel?: string;
  disabled?: boolean;
  minYear?: number;
  maxYear?: number;
  className?: string;
  align?: "start" | "center" | "end";
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}) {
  const params = useParams<{ locale?: string }>();
  const locale = localeProp ?? intlLocales[hasLocale(params?.locale) ? params.locale : defaultLocale];
  const { dateField: text, dateRange: rangeText, cancel: cancelText } = common;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  // focus opens on the hint, never on a button: Enter at once must not clear or apply anything
  const hintRef = useRef<HTMLParagraphElement>(null);
  const isMobile = useIsMobile();
  const i18n = useMemo(() => selectorText(locale, rangeText, cancelText), [locale, rangeText, cancelText]);
  const thisYear = new Date().getFullYear();
  const monthly = period === "month";
  const choose_ = monthly ? text.monthChoose : text.choose;
  /** The draft or value as a day: a month is its first. */
  const asDay = (picked: string) => (monthly ? `${picked}-01` : picked);
  const words = (picked: string) => {
    if (!monthly) return rangeLabel({ from: picked, to: picked }, locale);
    const [year, month] = picked.split("-").map(Number) as [number, number];
    return rangeLabel({ from: asDay(picked), to: localDay(new Date(year, month, 0)) }, locale);
  };
  const draftDate = draft ? localDate(asDay(draft)) : undefined;
  // years are listed newest first, so the month grid reaches only one year ahead unless the value is further
  const lastYear = maxYear ?? Math.max(thisYear + (monthly ? 1 : 5), draftDate?.getFullYear() ?? thisYear);
  const firstYear = minYear ?? Math.min(thisYear - 10, draftDate?.getFullYear() ?? thisYear);

  function openChange(next: boolean) {
    // each opening starts from the set day
    if (next) setDraft(value);
    setOpen(next);
  }

  function choose(day: string) {
    onChange(day);
    setOpen(false);
  }

  const face = (
    <>
      <CalendarIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate tabular-nums">{value ? words(value) : (clearLabel ?? choose_)}</span>
    </>
  );
  const triggerClass = cn(dateTriggerClass, !value && "text-muted-foreground", className);
  const selector = (
    <DateSelector
      value={
        monthly
          ? { period: "month", operator: "is", year: draftDate?.getFullYear(), month: draftDate?.getMonth() }
          : { period: "day", operator: "is", startDate: draftDate }
      }
      onChange={(next) => {
        if (!monthly) {
          if (next.startDate) setDraft(localDay(next.startDate));
        } else if (next.year !== undefined && next.month !== undefined) {
          setDraft(localDay(new Date(next.year, next.month, 1)).slice(0, 7));
        }
      }}
      presetMode="is"
      showFilterToggle={false}
      showInput={false}
      showTwoMonths={false}
      periodTypes={[period]}
      defaultPeriodType={period}
      defaultMonth={draftDate}
      minYear={firstYear}
      maxYear={lastYear}
      i18n={i18n}
      weekStartsOn={weekStart(locale)}
      className="sm:w-72"
    />
  );
  const summary = (
    <p className="min-w-0 text-sm tabular-nums" aria-live="polite">
      {draft ? words(draft) : <span className="text-muted-foreground">{choose_}</span>}
    </p>
  );
  const buttons = (tall: boolean) => (
    <>
      {clearLabel && (
        <Button type="button" variant="ghost" className={tall ? "h-11 flex-1" : undefined} onClick={() => choose("")}>
          {clearLabel}
        </Button>
      )}
      <Button type="button" variant="outline" className={tall ? "h-11 flex-1" : undefined} onClick={() => setOpen(false)}>
        {cancelText}
      </Button>
      <Button type="button" disabled={!draft} className={tall ? "h-11 flex-1" : undefined} onClick={() => choose(draft)}>
        {rangeText.apply}
      </Button>
    </>
  );

  if (isMobile) {
    return (
      <>
        <button type="button" id={id} disabled={disabled} {...aria} className={triggerClass} onPointerEnter={preload} onFocus={preload} onClick={() => openChange(true)}>
          {face}
        </button>
        <Drawer open={open} onOpenChange={openChange}>
          <DrawerContent initialFocus={hintRef}>
            <DrawerHeader>
              <DrawerTitle>{monthly ? text.monthChoose : text.dialog}</DrawerTitle>
              <DrawerDescription ref={hintRef} tabIndex={-1} className="outline-none">
                {monthly ? text.monthHint : text.hint}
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
      <PopoverTrigger id={id} disabled={disabled} {...aria} className={triggerClass} onPointerEnter={preload} onFocus={preload}>
        {face}
      </PopoverTrigger>
      <PopoverContent align={align} aria-label={monthly ? text.monthChoose : text.dialog} initialFocus={hintRef} className="w-auto gap-3">
        <p ref={hintRef} tabIndex={-1} className="text-xs text-muted-foreground outline-none">
          {monthly ? text.monthHint : text.hint}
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
