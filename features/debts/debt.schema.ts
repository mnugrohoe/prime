import { z } from "zod";
import { appIdSchema } from "@/lib/id";
import { parseDay } from "@/lib/dates";
import { debtTypes } from "./debt.rules";

// One schema for a debt's form and the REST API: money borrowed or lent.

const day = z.preprocess((value) => (typeof value === "string" ? parseDay(value) : value), z.date({ message: "date" }));
const optionalLink = z.preprocess((value) => (value === "" ? null : value), appIdSchema.nullable().default(null));
const optionalText = (max: number) => z.preprocess((value) => (value === "" ? null : value), z.string().trim().max(max).nullable().default(null));

export const debtInputSchema = z.object({
  date: day,
  type: z.enum(debtTypes),
  name: z.string().trim().min(1).max(60),
  description: optionalText(200),
  amount: z.number().positive().lt(1_000_000_000_000),
  accountAppId: optionalLink,
  remarks: optionalText(200),
  initialTransactionAppId: optionalLink,
});

export type DebtValues = z.input<typeof debtInputSchema>;

/** Money at most 2 decimals, as an entry takes it: the charges and the fee become entries. */
const entryAmount = z.number().positive().lt(1_000_000_000).refine((n) => Math.round(n * 100) === n * 100, { message: "decimals" });

/** A new card installment: one form that makes the debt and its monthly auto pay bill. */
export const installmentInputSchema = z
  .object({
    name: z.string().trim().min(1).max(60),  
    /** One month's charge, fees and interest included. */  
    monthly: entryAmount,  
    months: z.number().int().min(2).max(120),  
    accountAppId: appIdSchema,  
    categoryAppId: appIdSchema,  
    firstDate: day,  
    description: optionalText(200),  
    /** A fee charged once, with the first charge: an expense of its own, outside the debt. */  
    adminFee: entryAmount.nullable().default(null),  
    adminCategoryAppId: optionalLink,
  })
  .refine((data) => data.adminFee === null || data.adminCategoryAppId !== null, { path: ["adminCategoryAppId"], message: "missing" });

export type InstallmentValues = z.input<typeof installmentInputSchema>;
