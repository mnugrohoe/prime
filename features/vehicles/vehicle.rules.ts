// What a vehicle costs (R3.8, 10: 3.4 #11). Pure.

/** One fill-up or service: its day, what it cost and the odometer then. */
export interface Spend {
  date: Date;
  cost: number;
  km: number | null;
}

export function costInMonth(entries: Spend[], today: Date): number {
  const month = today.toISOString().slice(0, 7);
  return entries.reduce((sum, e) => sum + (e.date.toISOString().startsWith(month) ? e.cost : 0), 0);
}

/**
 * IDR per kilometre over the distance the entries cover. What was paid at the first reading is left out:
 * it was spent for the kilometres after it, and the last entry's are not driven yet. Null without distance.
 */
export function costPerKm(entries: Spend[]): number | null {
  const read = entries.filter((e): e is Spend & { km: number } => e.km !== null).sort((a, b) => a.km - b.km);
  const first = read[0];
  const distance = first ? read.at(-1)!.km - first.km : 0;
  if (distance <= 0) return null;
  return Math.round(read.filter((e) => e.km > first!.km).reduce((sum, e) => sum + e.cost, 0) / distance);
}
