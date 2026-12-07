import { z } from "zod";
import { appIdSchema } from "@/lib/id";
import { parseDay } from "@/lib/dates";

// One schema for a budget's form (R4) and the REST API: a monthly amount in IDR for a category, from a
// start date to an optional end date.

const day = z.preprocess((value) => (typeof value === "string" ? parseDay(value) : value), z.date({ message: "date" }));

export const budgetInputSchema = z
  .object({
    categoryAppId: appIdSchema,
    amountIdr: z.number().positive().lt(1_000_000_000_000),
    startDate: day,
    endDate: z.preprocess((value) => (value === "" ? null : value), day.nullable().default(null)),
  })
  .refine((b) => !b.endDate || b.endDate >= b.startDate, { path: ["endDate"], message: "order" });

export type BudgetValues = z.input<typeof budgetInputSchema>;
