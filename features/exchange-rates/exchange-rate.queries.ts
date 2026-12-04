import "server-only";
import { cache } from "react";
import { BASE_CURRENCY } from "@/lib/domain";
import { exchangeRateModel } from "./exchange-rate.model";

/** IDR per unit, by currency code. IDR is always 1, whatever the tab says. */
export type Rates = Record<string, number>;

export const getRates = cache(async (): Promise<Rates> => {
  const rows = await (await exchangeRateModel()).findMany();
  const rates: Rates = {};
  for (const row of rows) if (row.rate > 0) rates[row.code.toUpperCase()] = row.rate;
  rates[BASE_CURRENCY] = 1;
  return rates;
});
