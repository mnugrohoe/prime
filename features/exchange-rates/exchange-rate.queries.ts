import "server-only";
import { cache } from "react";
import { BASE_CURRENCY } from "@/lib/domain";
import { exchangeRateModel } from "./exchange-rate.model";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";

/** IDR per unit, by currency code. IDR is always 1, whatever the tab says. */
export type Rates = Record<string, number>;

// an arrow: the cached function below is only defined once the module has run
export const getRates = cache(() => readRates());

async function readRates(): Promise<Rates> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("rates.list", async () => {
  const rows = await (await exchangeRateModel()).findMany();
  const rates: Rates = {};
  for (const row of rows) if (row.rate > 0) rates[row.code.toUpperCase()] = row.rate;
  rates[BASE_CURRENCY] = 1;
  return rates;
  });
}

export interface ExchangeRate {
  appId: string;
  code: string;
  name: string | null;
  symbol: string | null;
  /** IDR for 1 unit. */
  rate: number;
}

/** The rows of the tab, for the REST API. */
export async function listExchangeRates(): Promise<ExchangeRate[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("rates.rows", async () =>
    (await (await exchangeRateModel()).findMany({ orderBy: { field: "code", dir: "asc" } })).map((row) => ({
      appId: row.id,
      code: row.code.toUpperCase(),
      name: row.name ?? null,
      symbol: row.symbol ?? null,
      rate: row.rate,
    })),
  );
}
