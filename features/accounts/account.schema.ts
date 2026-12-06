import { z } from "zod";
import { parseDay } from "@/lib/dates";
import { currencies, persons } from "@/lib/domain";
import { accountTypes } from "./account.rules";

// One schema for the account form and its action.

const dayOfMonth = z.number().int().min(1).max(31).nullable();
const money = z.number().nonnegative().lt(1_000_000_000_000).nullable();

export const accountInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  currency: z.enum(currencies),
  type: z.enum(accountTypes),
  person: z.preprocess((value) => (value === "" ? null : value), z.enum(persons).nullable()),
  creditLimit: money,
  statementDay: dayOfMonth,
  dueDay: dayOfMonth,
  target: money,
  remarks: z.string().trim().max(200).default(""),
  /** Card brand or another bank's website, and network, as `formatLogo` writes it. */
  logo: z
    .string()
    .trim()
    .toLowerCase()
    .max(80)
    .regex(/^([a-z0-9]+|[a-z0-9-]+(\.[a-z0-9-]+)+)?(\/[a-z0-9]+)?$/)
    .default(""),
  /** The owner's card color, or "" for the brand's. */
  color: z
    .string()
    .trim()
    .regex(/^(#[0-9a-fA-F]{6})?$/)
    .transform((v) => v.toLowerCase())
    .default(""),
  /**
   * New accounts only: the money already in it, written as an `Opening Balance` row (or
   * `Opening Balance Out` when below zero, a card that already owes) on `openingDate`.
   */
  openingBalance: z.number().gt(-1_000_000_000_000).lt(1_000_000_000_000).nullable().default(null),
  openingDate: z.preprocess((value) => (typeof value === "string" ? parseDay(value) : value), z.date().nullable()).default(null),
});

export type AccountInput = z.input<typeof accountInputSchema>;
