import { z } from "zod";
import { BASE_CURRENCY } from "@/lib/domain";

// One schema for an exchange rate row (REST API). IDR has no row: it is always 1.

export const exchangeRateInputSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .refine((code) => code !== BASE_CURRENCY, { message: "base" }),
  name: z.string().trim().max(60).nullable().default(null),
  symbol: z.string().trim().max(8).nullable().default(null),
  rate: z.number().positive().lt(1_000_000_000),
});

export type ExchangeRateValues = z.input<typeof exchangeRateInputSchema>;
