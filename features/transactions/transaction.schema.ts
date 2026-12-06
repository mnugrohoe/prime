import { z } from "zod";
import { appIdSchema } from "@/lib/id";
import { parseDay } from "@/lib/dates";
import { persons } from "@/lib/domain";

// One schema for the transaction form and its actions (docs/06-AGENTS.md §2).
// The type and currency are not here: they follow the category and the account (10: 3.2 #1).

const optionalLink = z.preprocess((value) => (value === "" ? null : value), appIdSchema.nullable().default(null));

/** A calendar date from the form (`yyyy-MM-dd` or `dd/MM/yyyy`) or a Date. */
const day = z.preprocess(
  (value) => (typeof value === "string" ? parseDay(value) : value),
  z.date({ message: "date" }),
);

/** Above 0, at most 2 decimals, below a trillion (a typo guard, not a business limit). */
export const amountSchema = z
  .number()
  .positive()
  .lt(1_000_000_000_000)
  .refine((n) => Math.round(n * 100) === n * 100, { message: "decimals" });

export const transactionInputSchema = z.object({
  date: day,
  person: z.enum(persons),
  categoryAppId: appIdSchema,
  accountAppId: appIdSchema,
  amount: amountSchema,
  description: z.string().trim().max(200).default(""),
  recurringAppId: optionalLink,
  debtAppId: optionalLink,
  analyticsAccountAppId: optionalLink,
});

export type TransactionInput = z.infer<typeof transactionInputSchema>;
/** What a form sends: the date may still be text (`yyyy-MM-dd`). */
export type TransactionValues = z.input<typeof transactionInputSchema>;

/**
 * One account and amount on a side of a transfer. `appId`: the row it already is, when editing.
 * `description`: the row's own text, kept when it differs from the transfer's (empty: the transfer's).
 */
const transferLine = z.object({
  appId: appIdSchema.optional(),
  accountAppId: appIdSchema,
  amount: amountSchema,
  description: z.string().trim().max(200).default(""),
});

/**
 * A transfer (10: 3.2 #5, #6; owner 2026-12-05): money leaves one or more accounts (`from`) and arrives
 * in one or more (`to`), with optional fees paid for it (expense rows). In one currency the two sides
 * add up to the same amount; two currencies go one to one with both real amounts (checked on save,
 * against the accounts' currencies). At most 20 rows in all, like a split.
 */
export const transferInputSchema = z
  .object({
    date: day,
    person: z.enum(persons),
    outCategoryAppId: appIdSchema,
    inCategoryAppId: appIdSchema,
    from: z.array(transferLine).min(1).max(10),
    to: z.array(transferLine).min(1).max(10),
    fees: z
      .array(transferLine.extend({ categoryAppId: appIdSchema }))
      .max(5)
      .default([]),
    description: z.string().trim().max(200).default(""),
  })
  .refine((t) => t.from.length + t.to.length + t.fees.length <= 20, { path: ["to"], message: "tooMany" })
  .refine((t) => !t.to.some((into) => t.from.some((out) => out.accountAppId === into.accountAppId)), {
    path: ["toAccountAppId"],
    message: "same",
  });

export type TransferInput = z.infer<typeof transferInputSchema>;
export type TransferValues = z.input<typeof transferInputSchema>;

/** One purchase split over several lines sharing a group_id (10: 3.2 #7). */
export const splitInputSchema = z.object({
  date: day,
  person: z.enum(persons),
  description: z.string().trim().max(200).default(""),
  lines: z
    .array(
      z.object({
        /** The row this line already is, when a split is edited; a new line has none. */
        appId: appIdSchema.optional(),
        categoryAppId: appIdSchema,
        accountAppId: appIdSchema,
        amount: amountSchema,
        description: z.string().trim().max(200).default(""),
      }),
    )
    .min(2)
    .max(20),
});

export type SplitInput = z.infer<typeof splitInputSchema>;
export type SplitValues = z.input<typeof splitInputSchema>;

/** List filters (10: 3.2 #11). Dates are calendar dates, `to` inclusive. */
export const transactionFilterSchema = z.object({
  from: day.optional(),
  to: day.optional(),
  categoryAppIds: z.array(appIdSchema).optional(),
  accountAppIds: z.array(appIdSchema).optional(),
  persons: z.array(z.enum(persons)).optional(),
  /** Rows with none of these ("category is not Transfer"). */
  notCategoryAppIds: z.array(appIdSchema).optional(),
  notAccountAppIds: z.array(appIdSchema).optional(),
  notPersons: z.array(z.enum(persons)).optional(),
  text: z.string().trim().max(100).optional(),
  minAmount: z.number().nonnegative().optional(),
  maxAmount: z.number().nonnegative().optional(),
});

export type TransactionFilter = z.infer<typeof transactionFilterSchema>;
