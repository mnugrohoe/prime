import "server-only";
import { defineModel } from "@/lib/db";
import { sheetFormulas } from "@/lib/sheet-formulas";
import { persons } from "@/lib/domain";
import { assetStatuses, assetTypes } from "./asset.rules";

// The `asset` tab (docs/04-DATABASE.md §3, R3): a property, vehicle, gadget or appliance. The purchase
// links to its transaction by app_id (Q70); the sheet shows that row's readable_id by formula.

export const assetModel = defineModel("asset", {
  name: { type: "string", required: true },
  type: { type: "string", required: true, enum: assetTypes },
  purchase_date: { type: "date" },
  purchase_price_idr: { type: "number" },
  current_value_idr: { type: "number" },
  location: { type: "string" },
  serial_number: { type: "string" },
  warranty_end: { type: "date" },
  owner: { type: "string", enum: persons },
  plate_number: { type: "string" },
  status: { type: "string", required: true, enum: assetStatuses, default: "ACTIVE" },
  sold_date: { type: "date" },
  sold_price_idr: { type: "number" },
  remarks: { type: "string" },
  transaction_readable_id: sheetFormulas.asset.transaction_readable_id,
  transaction_app_id: { type: "string" },
} as const);
