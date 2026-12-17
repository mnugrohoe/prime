import { z } from "zod";
import { appIdSchema } from "@/lib/id";
import { parseDay } from "@/lib/dates";
import { recurringTypes } from "./recurring.rules";

// One schema for a recurring bill's form (R2) and the REST API. `schedule`: a weekday 1 to 7 (WEEKLY), a
// day of the month 1 to 31 (MONTHLY), `MM-DD` (YEARLY), or null for the start date's (recurring.rules.ts).

// a bill's dates stay within a sane range, so no row makes every bill check walk centuries of periods (Cloudflare audit F-a3dad3c69a)
const day = z.preprocess(
  (value) => (typeof value === "string" ? parseDay(value) : value),
  z.date({ message: "date" }).min(new Date(Date.UTC(1990, 0, 1)), { message: "date" }).max(new Date(Date.UTC(2100, 11, 31)), { message: "date" }),
);
const optionalDay = z.preprocess((value) => (value === "" ? null : value), day.nullable().default(null));
const optionalLink = z.preprocess((value) => (value === "" ? null : value), appIdSchema.nullable().default(null));
const optionalText = (max: number) => z.preprocess((value) => (value === "" ? null : value), z.string().trim().max(max).nullable().default(null));

export const recurringInputSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    amount: z.number().positive().lt(1_000_000_000_000),
    isVariable: z.boolean().default(false),
    autoPay: z.boolean().default(false),
    categoryAppId: appIdSchema,
    accountAppId: appIdSchema,
    type: z.enum(recurringTypes),
    interval: z.number().int().min(1).max(1000).default(1),
    schedule: optionalText(5),
    startDate: day,
    endDate: optionalDay,
    remindSchedule: optionalText(60),
    debtAppId: optionalLink,
    remarks: optionalText(200),
  })
  .refine((r) => !r.endDate || r.endDate >= r.startDate, { path: ["endDate"], message: "order" })
  .refine(
    (r) =>
      r.schedule === null ||
      (r.type === "WEEKLY" && /^[1-7]$/.test(r.schedule)) ||
      (r.type === "MONTHLY" && /^([1-9]|[12]\d|3[01])$/.test(r.schedule)) ||
      (r.type === "YEARLY" && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(r.schedule)),
    { path: ["schedule"], message: "schedule" },
  );

export type RecurringValues = z.input<typeof recurringInputSchema>;
