// What an asset may hold (docs/04-DATABASE.md §3, R3.1). Pure.

export const assetTypes = ["PROPERTY", "VEHICLE", "GADGET", "APPLIANCE"] as const;
export type AssetType = (typeof assetTypes)[number];

export const assetStatuses = ["ACTIVE", "SOLD", "DISPOSED"] as const;
export type AssetStatus = (typeof assetStatuses)[number];

/** How many days around the purchase date the form looks for the purchase transaction. */
export const PURCHASE_WINDOW_DAYS = 7;

/** Drops what does not apply: a plate on anything but a vehicle, the sale of an asset that was not sold. */
export function tidyAsset<T extends { type: AssetType; status: AssetStatus; plateNumber: string; soldDate: Date | null; soldPriceIdr: number | null }>(asset: T): T {
  const sold = asset.status === "SOLD";
  return {
    ...asset,
    plateNumber: asset.type === "VEHICLE" ? asset.plateNumber : "",
    soldDate: sold ? asset.soldDate : null,
    soldPriceIdr: sold ? asset.soldPriceIdr : null,
  };
}

/** The fields that contradict each other: a sale needs its date, and nothing ends or sells before the purchase. */
/** True once the warranty's last day is before today (`yyyy-MM-dd`): the row then says it ended (docs/23-REDESIGN.md §2.7). */
export function warrantyEnded(warrantyEnd: Date, today: string): boolean {
  return warrantyEnd.toISOString().slice(0, 10) < today;
}

export function assetProblems(asset: { status: AssetStatus; purchaseDate: Date | null; warrantyEnd: Date | null; soldDate: Date | null }): Partial<Record<"soldDate" | "warrantyEnd", "required" | "order">> {
  const problems: Partial<Record<"soldDate" | "warrantyEnd", "required" | "order">> = {};
  const before = (date: Date | null) => date !== null && asset.purchaseDate !== null && date < asset.purchaseDate;
  if (asset.status === "SOLD" && !asset.soldDate) problems.soldDate = "required";
  else if (asset.status === "SOLD" && before(asset.soldDate)) problems.soldDate = "order";
  if (before(asset.warrantyEnd)) problems.warrantyEnd = "order";
  return problems;
}
