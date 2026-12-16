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

/**
 * KM per litre of each full tank after the first, one vehicle's entries: the distance since the last full
 * tank over everything filled since it, this one included. Partial fills give no figure of their own.
 */
export function economy(fills: Fill[]): Map<string, number> {
  const out = new Map<string, number>();
  let from: number | null = null;
  let liters = 0;
  for (const fill of [...fills].sort((a, b) => a.odometerKm - b.odometerKm)) {
    liters += fill.liters;
    if (!fill.fullTank) continue;
    if (from !== null && liters > 0) out.set(fill.appId, Math.round(((fill.odometerKm - from) / liters) * 10) / 10);
    from = fill.odometerKm;
    liters = 0;
  }
  return out;
}
