import { z } from "zod";
import { parseDay } from "@/lib/dates";

// One schema for the analytics account form and its action.

const optionalDay = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : typeof value === "string" ? parseDay(value) : value),
  z.date({ message: "date" }).nullable(),
);

export const analyticsAccountInputSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    budgetIdr: z.number().nonnegative().lt(1_000_000_000_000).nullable(),
    startDate: optionalDay,
    endDate: optionalDay,
    remarks: z.string().trim().max(200).default(""),
  })
  .refine((a) => !a.startDate || !a.endDate || a.endDate >= a.startDate, { path: ["endDate"], message: "order" });

export type AnalyticsAccountInput = z.input<typeof analyticsAccountInputSchema>;
