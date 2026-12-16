"use client";

import { useEffect, useState, useTransition } from "react";
import { FuelIcon, PlusIcon } from "lucide-react";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { FormSheetContent } from "@/components/device";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { SenText } from "@/components/money";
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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { formatDate, toIsoDay } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { deleteFuelLog, saveFuelLog, saveFuelType } from "./fuel.actions";
import type { FuelLog, FuelType } from "./fuel.queries";
import { litersFor, totalFor } from "./fuel.rules";

export interface FuelText {
  t: Messages["fuel"];
  common: Messages["common"];
  errors: Messages["errors"];
}

interface Choice {
  appId: string;
  name: string;
  active: boolean;
}

interface Shared {
  types: FuelType[];
  vehicles: Choice[];
  accounts: Choice[];
  lastKm: Record<string, number>;
  today: string;
  timeZone: string;
  format: NumberFormat;
  locale: string;
  text: FuelText;
}

type Editing = { kind: "log"; log: FuelLog | null; assetAppId?: string } | { kind: "type"; type: FuelType | null };

export function FuelPanel({ logs, perLiter, openLog, openAsset, ...shared }: Shared & { logs: FuelLog[]; perLiter: Record<string, number>; openLog: string | null; openAsset: string | null }) {
  const { types, vehicles, format, text } = shared;
  const { t } = text;
  const [editing, setEditing] = useState<Editing | null>(() => {
    const log = logs.find((l) => l.appId === openLog);
    if (log) return { kind: "log", log };
    return openAsset && types.length > 0 ? { kind: "log", log: null, assetAppId: openAsset } : null;
  });
  const vehicleName = new Map(vehicles.map((v) => [v.appId, v.name]));
  const typeName = new Map(types.map((x) => [x.appId, x.name]));
  const row = "flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring";
  const money = (value: number) => <SenText format={format}>{formatMoney(value, "IDR", format)}</SenText>;

  if (vehicles.length === 0) return <EmptyState icon={<FuelIcon />} caption={t.noVehicles} />;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="fuel-types" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="fuel-types" className="text-sm font-medium">
            {t.types}
          </h2>
          <Button variant="outline" onClick={() => setEditing({ kind: "type", type: null })}>
            <PlusIcon /> {t.addType}
          </Button>
        </div>
        {types.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noTypes}</p>
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
            {types.map((type) => (
              <li key={type.appId}>
                <button type="button" onClick={() => setEditing({ kind: "type", type })} className={row}>
                  <span className="min-w-0 flex-1 truncate text-sm">{type.name}</span>
                  <span className="text-sm tabular-nums text-muted-foreground">{money(type.pricePerLiter)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="fills" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="fills" className="text-sm font-medium">
            {t.fills}
          </h2>
          <Button disabled={types.length === 0} onClick={() => setEditing({ kind: "log", log: null })}>
            <PlusIcon /> {t.add}
          </Button>
        </div>
        {logs.length === 0 ? (
          <EmptyState icon={<FuelIcon />} caption={t.empty} />
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
            {logs.map((log) => (
              <li key={log.appId}>
                <button type="button" onClick={() => setEditing({ kind: "log", log })} className={row}>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm">{[vehicleName.get(log.assetAppId), typeName.get(log.fuelTypeAppId), `${log.liters} l`].filter(Boolean).join(" · ")}</span>
                    <span className="truncate text-xs text-muted-foreground tabular-nums">
                      {[formatDate(log.date), `${log.odometerKm} km`, perLiter[log.appId] !== undefined && t.perLiter.replace("{n}", String(perLiter[log.appId])), log.gasStation].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{money(log.totalCost)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={editing !== null} onOpenChange={(value) => !value && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing?.kind === "type" && <TypeForm key={editing.type?.appId ?? "new"} type={editing.type} format={format} text={text} onDone={() => setEditing(null)} />}
          {editing?.kind === "log" && <FillForm key={editing.log?.appId ?? "new"} log={editing.log} assetAppId={editing.assetAppId} {...shared} onDone={() => setEditing(null)} />}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

/** Runs a save, keeps its result for the field errors, and closes on success. */
function useSave({ t, common, errors }: FuelText, onDone: () => void) {
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  return {
    pending,
    run(action: () => Promise<ActionResult<unknown>>) {
      startTransition(async () => {
        const saved = await action();
        setResult(saved);
        if (saved.ok) {
          toast.add({ title: common.saved, type: "success" });
          onDone();
        }
      });
    },
    errorOf(field: string) {
      const code = fields[field]?.[0];
      if (!code) return undefined;
      return code === "lower" || code === "account" || code === "category" || code === "taken" ? t.errors[code] : errors.VALIDATION;
    },
    failure: result && !result.ok && !result.error.details?.fields ? (errors[result.error.code] ?? errors.STORAGE) : null,
  };
}

const amountText = ({ common }: FuelText) => ({ invalidText: common.calculatorInvalid, resultText: common.calculatorResult, calculator: common.calculator });

function TypeForm({ type, format, text, onDone }: { type: FuelType | null; format: NumberFormat; text: FuelText; onDone: () => void }) {
  const { t, common } = text;
  const [name, setName] = useState(type?.name ?? "");
  const [price, setPrice] = useState<number | null>(type?.pricePerLiter ?? null);
  const save = useSave(text, onDone);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.run(() => saveFuelType(type?.appId ?? null, { name, pricePerLiter: price ?? 0 }));
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{type ? t.editType : t.addType}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="ft-name" label={t.name} error={save.errorOf("name")}>
          <Input id="ft-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required {...describedBy("ft-name", save.errorOf("name"))} />
        </Field>
        <Field id="ft-price" label={t.price} error={save.errorOf("pricePerLiter")}>
          <AmountInput id="ft-price" value={price} onValueChange={setPrice} currency="IDR" format={format} {...amountText(text)} />
        </Field>
        {save.failure && (
          <p role="alert" className="text-sm text-destructive">
            {save.failure}
          </p>
        )}
      </div>
      <SheetFooter>
        <Button type="submit" disabled={save.pending}>
          {save.pending ? common.saving : common.save}
        </Button>
      </SheetFooter>
    </form>
  );
}

/**
 * The nearest station for a new fill-up (10: 3.4 #8). With location refused, no station near or no answer,
 * nothing happens and the name is typed.
 */
function useStation(wanted: boolean, fill: (name: string) => void) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted || !navigator.geolocation) return;
    const stop = new AbortController();
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          // rounded before it leaves the device
          const [lat, lon] = [coords.latitude.toFixed(3), coords.longitude.toFixed(3)];
          const response = await fetch(`/api/fuel/station?lat=${lat}&lon=${lon}`, { signal: stop.signal });
          const found = response.ok ? ((await response.json()) as { name: string | null }).name : null;
          if (!found) return;
          setName(found);
          fill(found);
        } catch {
          // closed or offline: the field stays for typing
        }
      },
      () => {},
      { timeout: 8000, maximumAge: 60_000 },
    );
    return () => stop.abort();
    // once, when the form opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return name;
}

const choicesOf = (rows: Choice[], keep: string) => rows.filter((r) => r.active || r.appId === keep).map((r) => ({ value: r.appId, label: r.name }));

function FillForm({ log, assetAppId, types, vehicles, accounts, lastKm, today, timeZone, format, locale, text, onDone }: Shared & { log: FuelLog | null; assetAppId?: string; onDone: () => void }) {
  const { t, common } = text;
  const [values, setValues] = useState(() => {
    const active = vehicles.filter((v) => v.active);
    const onlyType = types.length === 1 ? types[0]! : null;
    return {
      assetAppId: log?.assetAppId ?? assetAppId ?? (active.length === 1 ? active[0]!.appId : ""),
      date: log ? toIsoDay(log.date) : today,
      time: log ? log.time : new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()),
      odometerKm: log?.odometerKm ?? null,
      fuelTypeAppId: log?.fuelTypeAppId ?? onlyType?.appId ?? "",
      pricePerLiter: log?.pricePerLiter ?? onlyType?.pricePerLiter ?? null,
      totalCost: log?.totalCost ?? null,
      liters: log ? String(log.liters) : "",
      fullTank: log?.fullTank ?? true,
      gasStation: log?.gasStation ?? "",
      accountAppId: log?.accountAppId ?? "",
    };
  });
  type Values = typeof values;
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const save = useSave(text, onDone);
  const suggested = useStation(!log, (name) => setValues((v) => (v.gasStation ? v : { ...v, gasStation: name })));
  // litres are typed with a comma or a point
  const liters = Number(values.liters.replace(",", "."));
  const last = lastKm[values.assetAppId];
  const litersText = (total: number | null, price: number | null, keep: string) => (total && price ? String(litersFor(total, price)) : keep);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.run(() =>
          saveFuelLog(log?.appId ?? null, {
            ...values,
            odometerKm: values.odometerKm ?? Number.NaN,
            pricePerLiter: values.pricePerLiter ?? 0,
            totalCost: values.totalCost ?? 0,
            liters: liters || 0,
          }),
        );
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{log ? t.edit : t.add}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="fuel-vehicle" label={t.vehicle} error={save.errorOf("assetAppId")}>
          <ChoiceSelect id="fuel-vehicle" value={values.assetAppId} onValueChange={(v) => set("assetAppId", v)} choices={choicesOf(vehicles, values.assetAppId)} />
        </Field>
        <Field id="fuel-date" label={t.date} error={save.errorOf("date")}>
          <DateField id="fuel-date" value={values.date} onChange={(v) => set("date", v)} locale={locale} common={common} />
        </Field>
        <Field id="fuel-time" label={t.time} hint={common.optional}>
          <Input id="fuel-time" type="time" value={values.time} onChange={(e) => set("time", e.target.value)} />
        </Field>
        <Field id="fuel-odometer" label={t.odometer} hint={last === undefined ? undefined : t.lastOdometer.replace("{n}", String(last))} error={save.errorOf("odometerKm")}>
          <Input
            id="fuel-odometer"
            inputMode="numeric"
            value={values.odometerKm ?? ""}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "");
              set("odometerKm", digits ? Number(digits) : null);
            }}
            {...describedBy("fuel-odometer", save.errorOf("odometerKm"), last === undefined ? undefined : t.lastOdometer)}
          />
        </Field>
        <Field id="fuel-type" label={t.type} error={save.errorOf("fuelTypeAppId")}>
          <ChoiceSelect
            id="fuel-type"
            value={values.fuelTypeAppId}
            onValueChange={(id) =>
              setValues((v) => {
                const price = types.find((x) => x.appId === id)?.pricePerLiter ?? v.pricePerLiter;
                return { ...v, fuelTypeAppId: id, pricePerLiter: price, liters: litersText(v.totalCost, price, v.liters) };
              })
            }
            choices={types.map((x) => ({ value: x.appId, label: x.name }))}
          />
        </Field>
        <Field id="fuel-price" label={t.price} hint={t.priceHint} error={save.errorOf("pricePerLiter")}>
          <AmountInput
            id="fuel-price"
            value={values.pricePerLiter}
            onValueChange={(price) => setValues((v) => ({ ...v, pricePerLiter: price, liters: litersText(v.totalCost, price, v.liters) }))}
            currency="IDR"
            format={format}
            {...amountText(text)}
          />
        </Field>
        <Field id="fuel-total" label={t.total} error={save.errorOf("totalCost")}>
          <AmountInput
            id="fuel-total"
            value={values.totalCost}
            onValueChange={(total) => setValues((v) => ({ ...v, totalCost: total, liters: litersText(total, v.pricePerLiter, v.liters) }))}
            currency="IDR"
            format={format}
            {...amountText(text)}
          />
        </Field>
        <Field id="fuel-liters" label={t.liters} error={save.errorOf("liters")}>
          <Input
            id="fuel-liters"
            inputMode="decimal"
            value={values.liters}
            onChange={(e) => {
              const typed = e.target.value.replace(/[^\d.,]/g, "");
              const n = Number(typed.replace(",", "."));
              setValues((v) => ({ ...v, liters: typed, totalCost: n > 0 && v.pricePerLiter ? totalFor(n, v.pricePerLiter) : v.totalCost }));
            }}
            {...describedBy("fuel-liters", save.errorOf("liters"))}
          />
        </Field>
        <label className="flex min-h-12 items-center gap-2 text-sm md:min-h-0">
          <Checkbox checked={values.fullTank} onCheckedChange={(checked) => set("fullTank", checked === true)} />
          {t.fullTank}
        </label>
        <Field id="fuel-station" label={t.station} hint={suggested && values.gasStation === suggested ? t.stationFrom : common.optional}>
          <Input id="fuel-station" value={values.gasStation} onChange={(e) => set("gasStation", e.target.value)} maxLength={80} />
        </Field>
        <Field id="fuel-account" label={t.paidFrom} hint={t.expenseHint} error={save.errorOf("accountAppId")}>
          <ChoiceSelect id="fuel-account" value={values.accountAppId} onValueChange={(v) => set("accountAppId", v)} choices={choicesOf(accounts, values.accountAppId)} search={common.listSearch} />
        </Field>
        {save.failure && (
          <p role="alert" className="text-sm text-destructive">
            {save.failure}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={save.pending}>
          {save.pending ? common.saving : common.save}
        </Button>
        {log && (
          <AlertDialog>
            <AlertDialogTrigger render={<Button type="button" variant="outline" disabled={save.pending} />}>{common.delete}</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t.deleteTitle}</AlertDialogTitle>
                <AlertDialogDescription>{t.deleteText}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
                <AlertDialogAction render={<Button variant="destructive" />} onClick={() => save.run(() => deleteFuelLog(log.appId))}>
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
