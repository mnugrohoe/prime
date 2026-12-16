// Important dates (R3.7, Q87): what repeats and when it next falls. Pure; dates are UTC midnight.

export const dateKinds = ["BIRTHDAY", "DOCUMENT", "VEHICLE_TAX", "VEHICLE_PLATE", "INSURANCE", "OTHER"] as const;
export type DateKind = (typeof dateKinds)[number];
export const repeats = ["NONE", "YEARLY"] as const;
export type Repeat = (typeof repeats)[number];

/** The dates a vehicle can bring with it (10: 3.4 #9, Q57): the plate is renewed every 5 years. */
export const vehiclePresets = [
  { field: "taxDue", kind: "VEHICLE_TAX", years: 1 },
  { field: "plateDue", kind: "VEHICLE_PLATE", years: 5 },
  { field: "insuranceDue", kind: "INSURANCE", years: 1 },
] as const;
export type VehicleDateField = (typeof vehiclePresets)[number]["field"];

/** Before a month starts, a day the month does not have (29 February) moves to its last one. */
function shiftYears(date: Date, years: number): Date {
  const year = date.getUTCFullYear() + years;
  const month = date.getUTCMonth();
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), last)));
}

/** The first time on or after `today`: the date itself, its next repeat, or null once a one-off has passed. */
export function nextOccurrence(item: { date: Date; repeat: Repeat; everyYears: number }, today: Date): Date | null {
  if (item.date >= today) return item.date;
  if (item.repeat === "NONE") return null;
  const step = Math.max(1, item.everyYears);
  let years = Math.max(step, Math.floor((today.getUTCFullYear() - item.date.getUTCFullYear()) / step) * step);
  while (shiftYears(item.date, years) < today) years += step;
  return shiftYears(item.date, years);
}
