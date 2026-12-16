import { z } from "zod";
import { parseDay } from "@/lib/dates";
import { appIdSchema } from "@/lib/id";

// One schema each for the rule and log forms and their actions.

const money = z.number().nonnegative().lt(1_000_000_000_000).nullable();
const whole = (max: number) => z.number().int().positive().max(max).nullable();
const text = (max: number) => z.string().trim().max(max).default("");
const optionalId = z.preprocess((value) => (value === "" ? null : value), appIdSchema.nullable().default(null));

export const ruleInputSchema = z
  .object({
    assetAppId: appIdSchema,
    name: z.string().trim().min(1).max(60),
    intervalMonths: whole(600),
    intervalKm: whole(1_000_000),
    estimatedCostIdr: money,
    vendorAppId: optionalId,
    notes: text(200),
  })
  // a rule with neither would never be due
  .refine((r) => r.intervalMonths !== null || r.intervalKm !== null, { path: ["intervalMonths"], message: "interval" });

export const logInputSchema = z
  .object({
    assetAppId: appIdSchema,
    ruleAppId: optionalId,
    date: z.preprocess((value) => (typeof value === "string" ? parseDay(value) : value), z.date({ message: "date" })),
    odometerKm: z.number().int().nonnegative().max(10_000_000).nullable(),
    costIdr: money,
    vendorAppId: optionalId,
    accountAppId: optionalId,
    notes: text(200),
  })
  .refine((l) => !l.costIdr || l.accountAppId !== null, { path: ["accountAppId"], message: "account" });

export type RuleInput = z.input<typeof ruleInputSchema>;
export type LogInput = z.input<typeof logInputSchema>;
