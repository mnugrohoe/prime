// Fuel entries (R3.5, 10: 3.4 #5 and #7). Pure.

/** Cost and litres are linked through the price: whichever was typed gives the other. */
export const litersFor = (total: number, price: number) => Math.round((total / price) * 100) / 100;
export const totalFor = (liters: number, price: number) => Math.round(liters * price);

export interface Reading {
  date: Date;
  km: number;
}

export interface OdometerConflict {
  code: "lower" | "higher";
  reading: Reading;
}

/**
 * The reading a new odometer figure clashes with: the highest one read on or before its day when it is below
 * it, or the lowest one read after that day when it is above it (an older entry added late).
 */
export function odometerConflict(readings: Reading[], date: Date, km: number): OdometerConflict | null {
  const floor = readings.filter((r) => r.date <= date).sort((a, b) => b.km - a.km)[0];
  if (floor && km < floor.km) return { code: "lower", reading: floor };
  const ceiling = readings.filter((r) => r.date > date).sort((a, b) => a.km - b.km)[0];
  return ceiling && km > ceiling.km ? { code: "higher", reading: ceiling } : null;
}

export interface Fill {
  appId: string;
  odometerKm: number;
  liters: number;
  fullTank: boolean;
  date?: Date;
  totalCost?: number;
}

/** What one full tank closes: the distance, litres, cost, days and fills since the full tank before it. */
export interface Tank {
  appId: string;
  km: number;
  liters: number;
  cost: number;
  days: number;
  fills: number;
}

/** The full tanks after the first, one vehicle's entries, in odometer order. */
function intervals(fills: Fill[]): Map<string, Tank> {
  const out = new Map<string, Tank>();
  let from: Fill | null = null;
  let since = { liters: 0, cost: 0, fills: 0 };
  for (const fill of [...fills].sort((a, b) => a.odometerKm - b.odometerKm)) {
    since = { liters: since.liters + fill.liters, cost: since.cost + (fill.totalCost ?? 0), fills: since.fills + 1 };
    if (!fill.fullTank) continue;
    if (from !== null && since.liters > 0) {
      const days = from.date && fill.date ? Math.max(0, Math.round((fill.date.getTime() - from.date.getTime()) / DAY)) : 0;
      out.set(fill.appId, { appId: fill.appId, km: fill.odometerKm - from.odometerKm, days, ...since });
    }
    from = fill;
    since = { liters: 0, cost: 0, fills: 0 };
  }
  return out;
}

const DAY = 86_400_000;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

/**
 * Tanks whose figure cannot be right (a fill not entered, a mistyped odometer): no distance, or, once there
 * are three, under half or over twice the vehicle's usual KM per litre. Shown, but left out of every average.
 */
export function unusualTanks(fills: Fill[]): Set<string> {
  const tanks = [...intervals(fills).values()];
  const usual = tanks.length >= 3 ? median(tanks.map((t) => t.km / t.liters)) : null;
  return new Set(tanks.filter((t) => t.km <= 0 || (usual !== null && (t.km / t.liters < usual / 2 || t.km / t.liters > usual * 2))).map((t) => t.appId));
}

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/**
 * KM per litre of each full tank after the first, one vehicle's entries: the distance since the last full
 * tank over everything filled since it, this one included. Partial fills give no figure of their own.
 */
export function economy(fills: Fill[]): Map<string, number> {
  return new Map([...intervals(fills)].map(([appId, i]) => [appId, oneDecimal(i.km / i.liters)]));
}

export interface MonthSummary {
  cost: number;
  /** From the last reading before the month (its first, when there is none) to its highest. */
  km: number;
  /** Over the full tanks that close in the month; null when none does. */
  perLiter: number | null;
}

/** One vehicle's entries summed per month, by `yyyy-MM`. */
export function monthSummaries(fills: (Fill & { date: Date; totalCost: number })[]): Map<string, MonthSummary> {
  const closed = intervals(fills);
  for (const appId of unusualTanks(fills)) closed.delete(appId);
  const monthOf = (date: Date) => date.toISOString().slice(0, 7);
  const out = new Map<string, MonthSummary>();
  for (const month of new Set(fills.map((f) => monthOf(f.date)))) {
    const mine = fills.filter((f) => monthOf(f.date) === month);
    const before = fills.filter((f) => monthOf(f.date) < month).map((f) => f.odometerKm);
    const readings = mine.map((f) => f.odometerKm);
    const tanks = mine.flatMap((f) => closed.get(f.appId) ?? []);
    const liters = tanks.reduce((sum, t) => sum + t.liters, 0);
    out.set(month, {
      cost: mine.reduce((sum, f) => sum + f.totalCost, 0),
      km: Math.max(...readings) - (before.length ? Math.max(...before) : Math.min(...readings)),
      perLiter: liters > 0 ? oneDecimal(tanks.reduce((sum, t) => sum + t.km, 0) / liters) : null,
    });
  }
  return out;
}

export interface FillStats {
  /** The newest full tank against the (up to five) before it; null when it is unusual or there is nothing to compare. */
  latest: { perLiter: number; average: number; of: number; km: number; costPerKm: number } | null;
  /** From the last six usual tanks; null with fewer than three. */
  routine: { kmPerFill: number; daysPerFill: number; costPerKm: number; monthlyCost: number | null } | null;
  /** The newest fill plus the typical distance and days, so one small fill does not move it. */
  next: { date: Date; km: number } | null;
}

/** One vehicle's habits, from its entries. */
export function fillStats(fills: (Fill & { date: Date; totalCost: number })[]): FillStats {
  const tanks = [...intervals(fills).values()];
  const unusual = unusualTanks(fills);
  const usual = tanks.filter((t) => !unusual.has(t.appId));
  const total = (rows: Tank[], of: (t: Tank) => number) => rows.reduce((sum, t) => sum + of(t), 0);

  const newest = tanks.at(-1);
  const before = usual.filter((t) => t.appId !== newest?.appId).slice(-5);
  const latest =
    newest && !unusual.has(newest.appId) && before.length
      ? {
          perLiter: oneDecimal(newest.km / newest.liters),
          average: oneDecimal(total(before, (t) => t.km) / total(before, (t) => t.liters)),
          of: before.length,
          km: newest.km,
          costPerKm: Math.round(newest.cost / newest.km),
        }
      : null;

  const recent = usual.slice(-6);
  if (recent.length < 3) return { latest, routine: null, next: null };
  const days = total(recent, (t) => t.days);
  const routine = {
    kmPerFill: Math.round(median(recent.map((t) => t.km / t.fills))),
    daysPerFill: Math.round(median(recent.map((t) => t.days / t.fills))),
    costPerKm: Math.round(total(recent, (t) => t.cost) / total(recent, (t) => t.km)),
    // under two weeks of history says nothing about a month
    monthlyCost: days >= 14 ? Math.round(((total(recent, (t) => t.cost) / days) * 30) / 1000) * 1000 : null,
  };
  const last = [...fills].sort((a, b) => a.odometerKm - b.odometerKm).at(-1)!;
  const next = routine.daysPerFill > 0 ? { date: new Date(last.date.getTime() + routine.daysPerFill * DAY), km: last.odometerKm + routine.kmPerFill } : null;
  return { latest, routine, next };
}

/**
 * Which fill each one is at its station, counted from the first ("the 30th here"), so a row tells its own
 * count and not the station's total (owner 2026-12-17). Fills come newest first; same day keeps their order.
 */
export function stationVisits(fills: { appId: string; date: Date; gasStation: string }[]): Map<string, number> {
  const counts = new Map<string, number>();
  const nth = new Map<string, number>();
  const oldestFirst = fills.map((fill, index) => ({ fill, index })).sort((a, b) => a.fill.date.getTime() - b.fill.date.getTime() || b.index - a.index);
  for (const { fill } of oldestFirst) {
    const station = fill.gasStation.trim().toLowerCase();
    if (!station) continue;
    const n = (counts.get(station) ?? 0) + 1;
    counts.set(station, n);
    nth.set(fill.appId, n);
  }
  return nth;
}

/** Every 25th fill at one station earns a badge (owner 2026-12-17: ten came too often). */
export const isMilestone = (n: number) => n > 0 && n % 25 === 0;
