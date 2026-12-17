// Fuel entries (R3.5, 10: 3.4 #5 and #7). Pure.

/** Cost and litres are linked through the price: whichever was typed gives the other. */
export const litersFor = (total: number, price: number) => Math.round((total / price) * 100) / 100;
export const totalFor = (liters: number, price: number) => Math.round(liters * price);

export interface Reading {
  date: Date;
  km: number;
}

/** The odometer an entry of `date` may not be below: the highest one read on or before that day. */
export function odometerFloor(readings: Reading[], date: Date): number | null {
  const before = readings.filter((r) => r.date <= date).map((r) => r.km);
  return before.length ? Math.max(...before) : null;
}

export interface Fill {
  appId: string;
  odometerKm: number;
  liters: number;
  fullTank: boolean;
}

/** The distance and litres each full tank after the first closes, one vehicle's entries. */
function intervals(fills: Fill[]): Map<string, { km: number; liters: number }> {
  const out = new Map<string, { km: number; liters: number }>();
  let from: number | null = null;
  let liters = 0;
  for (const fill of [...fills].sort((a, b) => a.odometerKm - b.odometerKm)) {
    liters += fill.liters;
    if (!fill.fullTank) continue;
    if (from !== null && liters > 0) out.set(fill.appId, { km: fill.odometerKm - from, liters });
    from = fill.odometerKm;
    liters = 0;
  }
  return out;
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
