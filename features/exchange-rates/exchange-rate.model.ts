import "server-only";
import { defineModel } from "@/lib/db";

// The `exchange_rate` tab (docs/04-DATABASE.md §3): 1 unit of `code` in IDR. The midnight job (R1.2)
// refreshes `rate`; until then the rows are kept by hand.

export const exchangeRateModel = defineModel("exchange_rate", {
  code: { type: "string", required: true },
  name: { type: "string" },
  symbol: { type: "string" },
  rate: { type: "number", required: true },
} as const);
