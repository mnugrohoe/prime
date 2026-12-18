"use client";

import { useState } from "react";
import { ChevronDownIcon, FuelIcon, TrophyIcon } from "lucide-react";
import { SenText } from "@/components/money";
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
import { useSaveAction } from "@/hooks/use-save-action";
import { formatMoney, type NumberFormat } from "@/lib/money";
import type { FuelText } from "./fuel-panel";
import { deleteFuelLog } from "./fuel.actions";
import type { FuelLog, FuelType } from "./fuel.queries";
import { economy, fillStats, isMilestone, monthSummaries, stationVisits, unusualTanks, type FillStats, type MonthSummary } from "./fuel.rules";
import { useDayText } from "@/components/day-text";

// One vehicle's fill-ups as a timeline, newest first, each month headed by what it came to. A row opens to
// its details (owner 2026-12-17, after the refuelling app the household used).

const PAGE = 30;

interface Props {
  /** This vehicle's entries only, newest first. */
  logs: FuelLog[];
  types: FuelType[];
  format: NumberFormat;
  locale: string;
  text: FuelText;
  onEdit: (log: FuelLog) => void;
}

export function FuelHistory({ logs, types, format, locale, text, onEdit }: Props) {
  const writeDay = useDayText();
  const { t, common } = text;
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const typeName = new Map(types.map((x) => [x.appId, x.name]));
  const visits = stationVisits(logs);
  const perLiter = economy(logs);
  const months = monthSummaries(logs);
  const unusual = unusualTanks(logs);
  const stats = fillStats(logs);
  const money = (value: number) => <SenText format={format}>{formatMoney(value, "IDR", format)}</SenText>;
  const number = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  const monthName = (month: string) => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01`));
  const perLiterText = (value: number) => t.perLiter.replace("{n}", number(value));

  /** How the month's KM per litre compares with the month before it that has one. */
  function change(month: string, summary: MonthSummary) {
    if (summary.perLiter === null) return null;
    const earlier = [...months].filter(([key, value]) => key < month && value.perLiter !== null).sort(([a], [b]) => b.localeCompare(a))[0];
    if (!earlier) return null;
    const percent = Math.round((summary.perLiter / earlier[1].perLiter! - 1) * 1000) / 10;
    if (percent === 0) return null;
    return (percent > 0 ? t.above : t.below).replace("{n}", number(Math.abs(percent))).replace("{month}", monthName(earlier[0]));
  }

  return (
    <div className="flex flex-col gap-4">
      {stats.routine && <Routine routine={stats.routine} next={stats.next} money={money} number={number} text={text} />}
      <ul className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-card">
        {logs.slice(0, shown).map((log, index) => {
          const month = log.date.toISOString().slice(0, 7);
          const summary = logs[index - 1]?.date.toISOString().slice(0, 7) === month ? null : months.get(month)!;
          const economyOf = perLiter.get(log.appId);
          const expanded = open === log.appId;
          const versus = summary && change(month, summary);
          const nth = visits.get(log.appId);
          const details: [string, React.ReactNode][] = [
            [t.price, money(log.pricePerLiter)],
            [t.efficiency, economyOf === undefined ? null : perLiterText(economyOf)],
            [t.fullTank, log.fullTank ? t.yes : t.no],
            [t.station, log.gasStation || null],
            [t.time, log.time || null],
          ];
          return (
            <li key={log.appId} className="flex flex-col not-last:[&>div:last-child>div]:border-b">
              {summary && (
                <div className={`flex flex-col gap-1 border-b bg-muted px-3 py-2 ${index > 0 ? "border-t" : ""}`}>
                  <h3 className="text-xs font-medium text-muted-foreground uppercase">{monthName(month)}</h3>
                  <p className="text-sm tabular-nums">
                    {money(summary.cost)} · {number(summary.km)} km{summary.perLiter !== null && ` · ${perLiterText(summary.perLiter)}`}
                  </p>
                  {versus && <p className="text-xs text-muted-foreground">{`${t.efficiency}: ${versus}`}</p>}
                </div>
              )}
              <div className="relative flex gap-3 px-3">
                {/* the road the fills sit on */}
                <span aria-hidden className="absolute inset-y-0 left-7 w-px bg-border" />
                <span aria-hidden className="relative mt-3 flex size-8 shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground">
                  <FuelIcon className="size-4" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : log.appId)}
                    className="flex min-h-14 items-center gap-3 rounded-lg py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex justify-between gap-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-medium">{typeName.get(log.fuelTypeAppId)}</span>
                          {/* every 25th fill at one station earns a badge, so the list is not flat (owner 2026-12-17) */}
                          {nth !== undefined && isMilestone(nth) && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                              <TrophyIcon aria-hidden className="size-3" />
                              {t.milestone.replace("{n}", String(nth))}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 tabular-nums">{money(log.totalCost)}</span>
                      </span>
                      <span className="flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
                        <span className={unusual.has(log.appId) ? "min-w-0" : "truncate"}>{[`${number(log.odometerKm)} km`, economyOf !== undefined && perLiterText(economyOf), unusual.has(log.appId) && t.unusual, `${log.liters} l`].filter(Boolean).join(" · ")}</span>
                        <span className="shrink-0">{writeDay(log.date)}</span>
                      </span>
                    </span>
                    <ChevronDownIcon aria-hidden className={`size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} />
                  </button>
                  {index === 0 && stats.latest && (
                    <div className="mb-3 flex flex-col gap-1 rounded-lg border p-3 text-sm tabular-nums">
                      <h4 className="text-xs font-medium text-muted-foreground">{t.between}</h4>
                      <p>
                        {perLiterText(stats.latest.perLiter)} · {number(stats.latest.km)} km · {money(stats.latest.costPerKm)}/km
                      </p>
                      <p className="text-xs text-muted-foreground">{t.versus.replace("{n}", String(stats.latest.of)).replace("{value}", perLiterText(stats.latest.average))}</p>
                    </div>
                  )}
                  {expanded && (
                    <div className="flex flex-col gap-3 pb-3">
                      <dl className="flex flex-col gap-2 text-sm">
                        {details.map(
                          ([label, value]) =>
                            value !== null && (
                              <div key={label} className="flex justify-between gap-3">
                                <dt className="text-muted-foreground">{label}</dt>
                                <dd className="text-right tabular-nums">{value}</dd>
                              </div>
                            ),
                        )}
                      </dl>
                      {nth !== undefined && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          {isMilestone(nth) && <TrophyIcon aria-hidden className="size-3.5 text-primary" />}
                          {t.visit.replace("{n}", String(nth))}
                        </p>
                      )}
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" className="min-h-11 md:min-h-8" onClick={() => onEdit(log)}>
                          {common.edit}
                        </Button>
                        <DeleteFill appId={log.appId} text={text} />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {logs.length > shown && (
        <Button type="button" variant="outline" className="self-center" onClick={() => setShown((n) => n + PAGE)}>
          {common.loadMore}
        </Button>
      )}
    </div>
  );
}

/** How often this vehicle fills up and what that comes to, above its list. */
function Routine({ routine, next, money, number, text }: { routine: NonNullable<FillStats["routine"]>; next: FillStats["next"]; money: (value: number) => React.ReactNode; number: (value: number) => string; text: FuelText }) {
  const writeDay = useDayText();
  const { t } = text;
  const rows: [string, React.ReactNode][] = [
    [t.everyKm, `${number(routine.kmPerFill)} km`],
    [t.everyDays, routine.daysPerFill > 0 ? number(routine.daysPerFill) : null],
    [t.costPerKm, money(routine.costPerKm)],
    [t.monthly, routine.monthlyCost === null ? null : money(routine.monthlyCost)],
    [t.next, next && `${writeDay(next.date)} · ${number(next.km)} km`],
  ];
  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-card shadow-card p-3 text-sm">
      <h3 className="font-medium">{t.routine}</h3>
      <dl className="flex flex-col gap-2">
        {rows.map(
          ([label, value]) =>
            value !== null && (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right tabular-nums">{value}</dd>
              </div>
            ),
        )}
      </dl>
    </section>
  );
}

function DeleteFill({ appId, text }: { appId: string; text: FuelText }) {
  const { t, common, errors } = text;
  const { result, pending, run } = useSaveAction(() => {}, common.deleted);
  return (
    <>
      {result && !result.ok && (
        <p role="alert" className="mr-auto self-center text-sm text-destructive">
          {errors[result.error.code] ?? errors.STORAGE}
        </p>
      )}
      <AlertDialog>
        <AlertDialogTrigger render={<Button type="button" variant="outline" className="min-h-11 md:min-h-8" disabled={pending} />}>{common.delete}</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteText}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
            <AlertDialogAction render={<Button variant="destructive" />} onClick={() => run(() => deleteFuelLog(appId))}>
              {common.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
