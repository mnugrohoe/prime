"use client";

import { PageTabs } from "@/components/page-tabs";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FuelIcon, LocateFixedIcon, PlusIcon } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { formatDate, toIsoDay } from "@/lib/dates";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { FuelHistory } from "./fuel-history";
import { deleteFuelLog, saveFuelLog, saveFuelType } from "./fuel.actions";
import type { FuelLog, FuelType } from "./fuel.queries";
import { litersFor, totalFor, odometerConflict } from "./fuel.rules";
import { useSaveAction } from "@/hooks/use-save-action";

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
  /** Every entry, newest first: the history, and what a new one starts from. */
  logs: FuelLog[];
  today: string;
  timeZone: string;
  format: NumberFormat;
  locale: string;
  text: FuelText;
}

type Editing = { kind: "log"; log: FuelLog | null; assetAppId?: string } | { kind: "type"; type: FuelType | null };

export function FuelPanel({ openLog, openAsset, route, ...shared }: Shared & { openLog: string | null; openAsset: string | null; route: Locale }) {
  const { logs, types, vehicles, format, locale, text } = shared;
  const { t } = text;
  const [editing, setEditing] = useState<Editing | null>(() => {
    const log = logs.find((l) => l.appId === openLog);
    if (log) return { kind: "log", log };
    return openAsset && types.length > 0 ? { kind: "log", log: null, assetAppId: openAsset } : null;
  });
  // the vehicle looked at: the one asked for, else the last filled
  const [vehicleId, setVehicleId] = useState(
    () => logs.find((l) => l.appId === openLog)?.assetAppId ?? openAsset ?? logs[0]?.assetAppId ?? vehicles.find((v) => v.active)?.appId ?? vehicles[0]?.appId ?? "",
  );
  const mine = logs.filter((l) => l.assetAppId === vehicleId);
  const km = mine.length ? Math.max(...mine.map((l) => l.odometerKm)) : null;
  const row = "flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring";
  const money = (value: number) => <SenText format={format}>{formatMoney(value, "IDR", format)}</SenText>;

  if (vehicles.length === 0) return <EmptyState icon={<FuelIcon />} caption={t.noVehicles} />;

  return (
    <div className="flex flex-col gap-6">
      {/* the fills you log every week first; fuel types and their prices are set-up, in their own tab (2026-12-17) */}
      <PageTabs label={t.fills} tabs={[{ key: "fills", label: t.fills, content: (
      <section aria-labelledby="fills" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-end gap-4">
          <h2 id="fills" className="sr-only">
            {t.fills}
          </h2>
          <Button disabled={types.length === 0} onClick={() => setEditing({ kind: "log", log: null, assetAppId: vehicleId })}>
            <PlusIcon /> {t.add}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {vehicles.length > 1 && (
            <div className="w-full sm:w-64">
              <ChoiceSelect id="fuel-shown" aria-label={t.vehicle} value={vehicleId} onValueChange={setVehicleId} choices={vehicles.map((v) => ({ value: v.appId, label: v.name }))} />
            </div>
          )}
          {km !== null && <span className="text-sm text-muted-foreground tabular-nums">{t.lastReading.replace("{n}", new Intl.NumberFormat(locale).format(km))}</span>}
          <Link href={localizePath(route, `/assets/${vehicleId}`)} className="flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:underline md:min-h-8">
            {t.vehicleDetails}
          </Link>
        </div>
        {mine.length === 0 ? (
          <EmptyState icon={<FuelIcon />} caption={t.empty} />
        ) : (
          <FuelHistory key={vehicleId} logs={mine} types={types} format={format} locale={locale} text={text} onEdit={(log) => setEditing({ kind: "log", log })} />
        )}
      </section>
      ) }, { key: "types", label: t.types, content: (
      <section aria-labelledby="fuel-types" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-end gap-4">
          <h2 id="fuel-types" className="sr-only">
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
      ) }]} />

      <Sheet open={editing !== null} onOpenChange={(value) => !value && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing?.kind === "type" && <TypeForm key={editing.type?.appId ?? "new"} type={editing.type} format={format} text={text} onDone={() => setEditing(null)} />}
          {editing?.kind === "log" && (
            // the list turns to the vehicle just saved, or the save would look lost
            <FillForm key={editing.log?.appId ?? "new"} log={editing.log} assetAppId={editing.assetAppId} {...shared} onDone={() => setEditing(null)} onSaved={setVehicleId} />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

/** Runs a save, keeps its result for the field errors, and closes on success. */
function useSave(text: FuelText, onDone: () => void) {
  const { t, common, errors } = text;
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const fields = fieldErrorsOf(result);
  return {
    pending,
    run,
    errorOf(field: string) {
      const code = fields[field]?.[0];
      if (!code) return undefined;
      return code === "lower" || code === "higher" || code === "account" || code === "category" || code === "taken" ? t.errors[code] : errors.VALIDATION;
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
 * The nearest station on request (10: 3.4 #8). With location refused, no station near or no answer, nothing
 * happens and the name is typed.
 */
function useStation(fill: (name: string) => void) {
  const [found, setFound] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  function locate() {
    if (!navigator.geolocation) return;
    stop.current = new AbortController();
    const { signal } = stop.current;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          // rounded before it leaves the device
          const [lat, lon] = [coords.latitude.toFixed(3), coords.longitude.toFixed(3)];
          const response = await fetch(`/api/fuel/station?lat=${lat}&lon=${lon}`, { signal });
          const name = response.ok ? ((await response.json()) as { name: string | null }).name : null;
          if (name) {
            setFound(name);
            fill(name);
          }
        } catch {
          // closed or offline: the field stays for typing
        }
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 8000, maximumAge: 60_000 },
    );
  }
  return { found, locating, locate };
}

const choicesOf = (rows: Choice[], keep: string) => rows.filter((r) => r.active || r.appId === keep).map((r) => ({ value: r.appId, label: r.name }));

function FillForm({ log, assetAppId, types, vehicles, accounts, logs, today, timeZone, format, locale, text, onDone, onSaved }: Shared & { log: FuelLog | null; assetAppId?: string; onDone: () => void; onSaved: (assetAppId: string) => void }) {
  const { t, common } = text;
  /** A new entry starts from the vehicle's last one: its fuel at today's price, account and station. */
  function startFrom(vehicleId: string) {
    const last = logs.find((l) => l.assetAppId === vehicleId);
    const type = types.find((x) => x.appId === last?.fuelTypeAppId) ?? (types.length === 1 ? types[0] : undefined);
    return {
      fuelTypeAppId: type?.appId ?? "",
      pricePerLiter: type?.pricePerLiter ?? null,
      accountAppId: accounts.find((a) => a.active && a.appId === last?.accountAppId)?.appId ?? "",
      gasStation: last?.gasStation ?? "",
    };
  }
  const [values, setValues] = useState(() => {
    const active = vehicles.filter((v) => v.active);
    const vehicleId = log?.assetAppId ?? (active.find((v) => v.appId === assetAppId) ?? (active.length === 1 ? active[0] : undefined))?.appId ?? "";
    return {
      assetAppId: vehicleId,
      date: log ? toIsoDay(log.date) : today,
      time: log ? log.time : new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()),
      odometerKm: log?.odometerKm ?? null,
      ...(log
        ? { fuelTypeAppId: log.fuelTypeAppId, pricePerLiter: log.pricePerLiter as number | null, accountAppId: log.accountAppId, gasStation: log.gasStation }
        : startFrom(vehicleId)),
      totalCost: log?.totalCost ?? null,
      liters: log ? String(log.liters) : "",
      fullTank: log?.fullTank ?? true,
    };
  });
  type Values = typeof values;
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const save = useSave(text, () => {
    onSaved(values.assetAppId);
    onDone();
  });
  const station = useStation((name) => set("gasStation", name));
  // litres are typed with a comma or a point
  const liters = Number(values.liters.replace(",", "."));
  const readings = logs.filter((l) => l.assetAppId === values.assetAppId && l.appId !== log?.appId).map((l) => ({ date: l.date, km: l.odometerKm }));
  const last = readings.length ? Math.max(...readings.map((r) => r.km)) : undefined;
  /** The action's refusal, with the entry it clashes with. */
  function odometerError() {
    const error = save.errorOf("odometerKm");
    const clash = error && values.odometerKm !== null ? odometerConflict(readings, new Date(`${values.date}T00:00:00Z`), values.odometerKm) : null;
    return clash ? `${error} (${formatDate(clash.reading.date)}: ${clash.reading.km} km)` : error;
  }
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
          <ChoiceSelect
            id="fuel-vehicle"
            value={values.assetAppId}
            onValueChange={(id) => setValues((v) => (log ? { ...v, assetAppId: id } : { ...v, assetAppId: id, ...startFrom(id), liters: "", totalCost: null }))}
            choices={choicesOf(vehicles, values.assetAppId)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="fuel-date" label={t.date} error={save.errorOf("date")}>
            <DateField id="fuel-date" value={values.date} onChange={(v) => set("date", v)} locale={locale} common={common} />
          </Field>
          <Field id="fuel-time" label={t.time}>
            <Input id="fuel-time" type="time" value={values.time} onChange={(e) => set("time", e.target.value)} />
          </Field>
        </div>
        <Field id="fuel-odometer" label={t.odometer} hint={last === undefined ? undefined : t.lastOdometer.replace("{n}", String(last))} error={odometerError()}>
          <Input
            id="fuel-odometer"
            inputMode="numeric"
            value={values.odometerKm ?? ""}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "");
              set("odometerKm", digits ? Number(digits) : null);
            }}
            {...describedBy("fuel-odometer", odometerError(), last === undefined ? undefined : t.lastOdometer)}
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
        <div className="grid grid-cols-2 gap-3">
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
        </div>
        <label className="flex min-h-12 items-center justify-between gap-3 text-sm md:min-h-0">
          {t.fullTank}
          <Switch checked={values.fullTank} onCheckedChange={(checked) => set("fullTank", checked)} />
        </label>
        <Field id="fuel-station" label={t.station} hint={station.found && values.gasStation === station.found ? t.stationFrom : common.optional}>
          <div className="flex gap-2">
            <Input id="fuel-station" value={values.gasStation} onChange={(e) => set("gasStation", e.target.value)} maxLength={80} />
            <Button type="button" variant="outline" size="icon" className="size-11 shrink-0 md:size-8" aria-label={t.locate} title={t.locate} disabled={station.locating} onClick={station.locate}>
              <LocateFixedIcon />
            </Button>
          </div>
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
