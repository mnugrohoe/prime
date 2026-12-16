"use server";

import { sheetsChanged } from "@/lib/sheets-cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { parseDay } from "@/lib/dates";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { recordLog } from "@/lib/app-log";
import { requireSession } from "@/features/auth";
import { createVehicleDates, vehiclePresets } from "@/features/important-dates";
import { findTransactionRows, getTransaction, listTransactions } from "@/features/transactions";
import { assetModel } from "./asset.model";
import { listAssets } from "./asset.queries";
import { PURCHASE_WINDOW_DAYS } from "./asset.rules";
import { assetInputSchema, type AssetInput } from "./asset.schema";

// Household data: any member may add or change assets. None is deleted: an asset leaves by its status.

export async function saveAsset(appId: string | null, input: AssetInput): Promise<ActionResult<{ appId: string; datesFailed: boolean }>> {
  const user = await requireSession();
  const parsed = assetInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const before = appId ? (await listAssets()).find((a) => a.appId === appId) : undefined;
    if (appId && !before) return fail("NOT_FOUND", "Asset gone");
    // a new link must be to a transaction that exists; one already stored is kept as it is
    if (data.transactionAppId && data.transactionAppId !== before?.transactionAppId && !(await getTransaction(data.transactionAppId)))
      return fail("VALIDATION", "Transaction gone", { fields: { transactionAppId: ["gone"] } });
    const row = {
      name: data.name,
      type: data.type,
      status: data.status,
      owner: data.owner,
      purchase_date: data.purchaseDate,
      purchase_price_idr: data.purchasePriceIdr,
      transaction_app_id: data.transactionAppId,
      current_value_idr: data.currentValueIdr,
      location: data.location || null,
      serial_number: data.serialNumber || null,
      warranty_end: data.warrantyEnd,
      plate_number: data.plateNumber || null,
      sold_date: data.soldDate,
      sold_price_idr: data.soldPriceIdr,
      remarks: data.remarks || null,
    };
    const model = await assetModel();
    const id = appId ?? (await model.create(row)).id;
    if (appId) await model.updateById(appId, row);
    sheetsChanged();
    let datesFailed = false;
    if (!appId && data.type === "VEHICLE") {
      // the asset is saved by now: failing the whole save would have the member add it twice
      try {
        const { assets } = await messagesFor(user.locale);
        const titles = Object.fromEntries(vehiclePresets.map((p) => [p.field, `${assets[p.field]} · ${data.name}`])) as Record<(typeof vehiclePresets)[number]["field"], string>;
        await createVehicleDates(id, data, titles, user.id);
      } catch (error) {
        await recordLog("assets.vehicleDates", error instanceof Error ? error.message : String(error), "error");
        datesFailed = true;
      }
    }
    return ok({ appId: id, datesFailed });
  } catch (error) {
    return storageFailed("assets.save", error);
  }
}

export interface PurchaseChoice {
  appId: string;
  date: Date;
  description: string;
  amount: number;
}

/** The entries near a purchase date, and the one already linked, for the form's purchase picker. */
export async function purchaseChoices(purchaseDate: string, linkedAppId: string | null): Promise<ActionResult<PurchaseChoice[]>> {
  await requireSession();
  const day = parseDay(purchaseDate);
  if (!day) return ok([]);
  try {
    const shift = (days: number) => new Date(day.getTime() + days * 86_400_000);
    const page = await listTransactions({ from: shift(-PURCHASE_WINDOW_DAYS), to: shift(PURCHASE_WINDOW_DAYS) }, null, 100);
    const rows = page.rows.map(({ appId, date, description, amount }) => ({ appId, date, description, amount }));
    if (linkedAppId && !rows.some((r) => r.appId === linkedAppId)) {
      const [linked] = await findTransactionRows([linkedAppId]);
      if (linked) rows.unshift({ appId: linked.id, date: linked.date, description: linked.description ?? "", amount: linked.amount });
    }
    return ok(rows);
  } catch (error) {
    return storageFailed("assets.purchaseChoices", error);
  }
}
