import "server-only";
import { cache } from "react";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { fuelLogModel, fuelTypeModel } from "./fuel.model";

export interface FuelType {
  appId: string;
  name: string;
  pricePerLiter: number;
}

export interface FuelLog {
  appId: string;
  assetAppId: string;
  date: Date;
  time: string;
  odometerKm: number;
  fuelTypeAppId: string;
  pricePerLiter: number;
  totalCost: number;
  liters: number;
  fullTank: boolean;
  gasStation: string;
  accountAppId: string;
  transactionAppId: string | null;
}

// arrows: the cached functions below are only defined once the module has run
export const listFuelTypes = cache(() => readTypes());
export const listFuelLogs = cache(() => readLogs());

async function readTypes(): Promise<FuelType[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("fuel.types", async () => {
    const rows = await (await fuelTypeModel()).findMany({ orderBy: { field: "name", dir: "asc" } });
    return rows.map((row) => ({ appId: row.id, name: row.name, pricePerLiter: row.price_per_liter }));
  });
}

/** Newest first. */
async function readLogs(): Promise<FuelLog[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("fuel.logs", async () => {
    const rows = await (await fuelLogModel()).findMany({ orderBy: { field: "date", dir: "desc" } });
    return rows
      .map((row) => ({
        appId: row.id,
        assetAppId: row.asset_app_id,
        date: row.date,
        time: row.time ?? "",
        odometerKm: row.odometer_km,
        fuelTypeAppId: row.fuel_type_app_id,
        pricePerLiter: row.price_per_liter,
        totalCost: row.total_cost,
        liters: row.liters,
        fullTank: row.is_full_tank,
        gasStation: row.gas_station ?? "",
        accountAppId: row.account_app_id,
        transactionAppId: row.transaction_app_id ?? null,
      }))
      .sort((a, b) => b.date.getTime() - a.date.getTime() || b.odometerKm - a.odometerKm);
  });
}
