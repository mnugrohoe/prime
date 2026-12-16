import "server-only";
import { cache } from "react";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import type { Person } from "@/lib/domain";
import { assetModel } from "./asset.model";
import type { AssetStatus, AssetType } from "./asset.rules";

export interface Asset {
  appId: string;
  name: string;
  type: AssetType;
  status: AssetStatus;
  owner: Person | null;
  purchaseDate: Date | null;
  purchasePriceIdr: number | null;
  transactionAppId: string | null;
  currentValueIdr: number | null;
  location: string;
  serialNumber: string;
  warrantyEnd: Date | null;
  plateNumber: string;
  soldDate: Date | null;
  soldPriceIdr: number | null;
  remarks: string;
}

// an arrow: the cached function below is only defined once the module has run
export const listAssets = cache(() => readAssets());

async function readAssets(): Promise<Asset[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("assets.list", async () => {
    const rows = await (await assetModel()).findMany({ orderBy: { field: "name", dir: "asc" } });
    return rows.map((row) => ({
      appId: row.id,
      name: row.name,
      type: row.type,
      status: row.status,
      owner: row.owner ?? null,
      purchaseDate: row.purchase_date ?? null,
      purchasePriceIdr: row.purchase_price_idr ?? null,
      transactionAppId: row.transaction_app_id ?? null,
      currentValueIdr: row.current_value_idr ?? null,
      location: row.location ?? "",
      serialNumber: row.serial_number ?? "",
      warrantyEnd: row.warranty_end ?? null,
      plateNumber: row.plate_number ?? "",
      soldDate: row.sold_date ?? null,
      soldPriceIdr: row.sold_price_idr ?? null,
      remarks: row.remarks ?? "",
    }));
  });
}
