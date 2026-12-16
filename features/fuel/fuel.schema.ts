import { z } from "zod";
import { parseDay } from "@/lib/dates";
import { appIdSchema } from "@/lib/id";

// One schema each for the fuel entry and fuel type forms and their actions.

const positive = (max: number) => z.number().positive().lt(max);

export const fuelTypeInputSchema = z.object({ name: z.string().trim().min(1).max(40), pricePerLiter: positive(1_000_000) });

export const fuelLogInputSchema = z.object({
  assetAppId: appIdSchema,
  date: z.preprocess((value) => (typeof value === "string" ? parseDay(value) : value), z.date({ message: "date" })),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .or(z.literal(""))
    .default(""),
  odometerKm: z.number().int().nonnegative().max(10_000_000),
  fuelTypeAppId: appIdSchema,
  pricePerLiter: positive(1_000_000),
  totalCost: positive(1_000_000_000),
  liters: positive(10_000),
  fullTank: z.boolean(),
  gasStation: z.string().trim().max(80).default(""),
  accountAppId: appIdSchema,
});

export type FuelTypeInput = z.input<typeof fuelTypeInputSchema>;
export type FuelLogInput = z.input<typeof fuelLogInputSchema>;
