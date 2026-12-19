"use client";

import { useState } from "react";
import { CalendarDaysIcon, PlusIcon } from "lucide-react";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { WholeNumberField } from "@/components/whole-number-field";
import { FormSheetContent } from "@/components/device";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { EmptyState } from "@/components/states";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { toIsoDay } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { deleteImportantDate, saveImportantDate } from "./important-date.actions";
import type { ImportantDate } from "./important-date.queries";
import { dateKinds, groupDates, repeats, type DateKind, type Repeat } from "./important-date.rules";
import { useSaveAction } from "@/hooks/use-save-action";
import { useDayText } from "@/components/day-text";

export interface ImportantDatesText {
  t: Messages["importantDates"];
  common: Messages["common"];
  errors: Messages["errors"];
}

type Row = ImportantDate & { next: string | null };

interface Shared {
  members: { id: string; name: string }[];
  me: string;
  locale: string;
  text: ImportantDatesText;
}

/** The page's title comes in as heading, so Add sits beside it as on Recurring, Debts and Categories. */
export function ImportantDatesPanel({ heading, dates, today, ...shared }: Shared & { heading: React.ReactNode; dates: Row[]; today: string }) {
  const { t } = shared.text;
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const day = useDayText();
  return (
    <>
      {/* one header: the title, then Add (2026-12-17, same as Recurring, Debts and Categories) */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        {heading}
        <Button className="self-start sm:self-auto" onClick={() => setEditing("new")}>
          <PlusIcon /> {t.add}
        </Button>
      </header>
    <div className="flex flex-col gap-4">
      {dates.length === 0 ? (
        <EmptyState icon={<CalendarDaysIcon />} caption={t.empty} />
      ) : (
        groupDates(dates, today).map((group) => (
        <section key={group.key} className="flex flex-col gap-2">
          <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t.groups[group.key]} · {group.rows.length}
          </h2>
        <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card shadow-card">
          {group.rows.map((date) => (
            <li key={date.appId}>
              <button type="button" onClick={() => setEditing(date)} className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="truncate">{date.title}</span>
                    {!date.active && <Badge variant="secondary">{t.off}</Badge>}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[t.kinds[date.kind], date.repeat === "NONE" ? t.once : date.everyYears > 1 ? t.everyN.replace("{n}", String(date.everyYears)) : t.yearly].join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{date.next ? day(date.next) : t.passed}</span>
              </button>
            </li>
          ))}
        </ul>
        </section>
        ))
      )}
      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && <DateForm key={editing === "new" ? "new" : editing.appId} date={editing === "new" ? null : editing} {...shared} onDone={() => setEditing(null)} />}
        </FormSheetContent>
      </Sheet>
    </div>
    </>
  );
}

function DateForm({ date, members, me, locale, text, onDone }: Shared & { date: Row | null; onDone: () => void }) {
  const { t, common, errors } = text;
  const [values, setValues] = useState(() => ({
    title: date?.title ?? "",
    kind: (date?.kind ?? "BIRTHDAY") as DateKind,
    date: date ? toIsoDay(date.date) : "",
    repeat: (date?.repeat ?? "YEARLY") as Repeat,
    everyYears: date?.everyYears ?? 1,
    remindSchedule: date?.remindSchedule ?? "7,1",
    userIds: date?.userIds ?? [me],
    notes: date?.notes ?? "",
    active: date?.active ?? true,
  }));
  type Values = typeof values;
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const fields = fieldErrorsOf(result);
  const errorOf = (field: string) => {
    const code = fields[field]?.[0];
    if (!code) return undefined;
    return code === "schedule" ? t.errors.schedule : code === "nobody" ? t.errors.nobody : errors.VALIDATION;
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveImportantDate(date?.appId ?? null, values));
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{date ? t.edit : t.add}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="date-title" label={t.name} error={errorOf("title")}>
          <Input id="date-title" value={values.title} onChange={(e) => set("title", e.target.value)} maxLength={80} required {...describedBy("date-title", errorOf("title"))} />
        </Field>
        <Field id="date-kind" label={t.kind}>
          <ChoiceSelect id="date-kind" value={values.kind} onValueChange={(v) => set("kind", v)} choices={dateKinds.map((v) => ({ value: v, label: t.kinds[v] }))} />
        </Field>
        <Field id="date-date" label={t.date} error={errorOf("date")}>
          <DateField id="date-date" value={values.date} onChange={(v) => set("date", v)} locale={locale} common={common} minYear={1920} maxYear={new Date().getFullYear() + 20} />
        </Field>
        <Field id="date-repeat" label={t.repeat}>
          <ChoiceSelect id="date-repeat" value={values.repeat} onValueChange={(v) => set("repeat", v)} choices={repeats.map((v) => ({ value: v, label: v === "NONE" ? t.once : t.yearly }))} />
        </Field>
        {values.repeat === "YEARLY" && (
          <Field id="date-every" label={t.everyYears} error={errorOf("everyYears")}>
            <WholeNumberField id="date-every" label={t.everyYears} value={values.everyYears || null} onChange={(v) => set("everyYears", v ?? 0)} min={1} max={50} common={common} {...describedBy("date-every", errorOf("everyYears"))} />
          </Field>
        )}
        <Field id="date-remind" label={t.remind} hint={t.remindHint} error={errorOf("remindSchedule")}>
          <Input id="date-remind" value={values.remindSchedule} onChange={(e) => set("remindSchedule", e.target.value)} {...describedBy("date-remind", errorOf("remindSchedule"), t.remindHint)} />
        </Field>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-medium">{t.who}</legend>
          {members.map((member) => (
            <label key={member.id} className="flex min-h-12 items-center gap-2 text-sm md:min-h-8">
              <Checkbox checked={values.userIds.includes(member.id)} onCheckedChange={(checked) => set("userIds", checked === true ? [...values.userIds, member.id] : values.userIds.filter((id) => id !== member.id))} />
              {member.name}
            </label>
          ))}
          {errorOf("userIds") && (
            <p role="alert" className="text-sm text-destructive">
              {errorOf("userIds")}
            </p>
          )}
        </fieldset>
        <Field id="date-notes" label={t.notes} hint={common.optional}>
          <Input id="date-notes" value={values.notes} onChange={(e) => set("notes", e.target.value)} maxLength={200} />
        </Field>
        <label className="flex min-h-12 items-center gap-2 text-sm md:min-h-0">
          <Switch checked={values.active} onCheckedChange={(v) => set("active", v)} />
          {t.active}
        </label>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={pending}>
          {pending ? common.saving : common.saveAs.date}
        </Button>
        {date && (
          <AlertDialog>
            <AlertDialogTrigger render={<Button type="button" variant="outline" disabled={pending} />}>{common.delete}</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t.deleteTitle}</AlertDialogTitle>
                <AlertDialogDescription>{t.deleteText}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
                <AlertDialogAction render={<Button variant="destructive" />} onClick={() => run(() => deleteImportantDate(date.appId))}>
                  {common.delete}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </SheetFooter>
    </form>
  );
}
