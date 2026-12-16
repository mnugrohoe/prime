import "server-only";
import { cache } from "react";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { vendorModel } from "./vendor.model";

export interface Vendor {
  appId: string;
  name: string;
  type: string;
  phone: string;
  address: string;
  notes: string;
  active: boolean;
}

// an arrow: the cached function below is only defined once the module has run
export const listVendors = cache(() => readVendors());

async function readVendors(): Promise<Vendor[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("vendors.list", async () => {
    const rows = await (await vendorModel()).findMany({ orderBy: { field: "name", dir: "asc" } });
    return rows.map((row) => ({
      appId: row.id,
      name: row.name,
      type: row.type ?? "",
      phone: row.phone ?? "",
      address: row.address ?? "",
      notes: row.notes ?? "",
      active: row.active,
    }));
  });
}
