"use server";

import { listAccounts } from "@/features/accounts";
import { listAssets } from "@/features/assets";
import { requireSession } from "@/features/auth";
import { listCategories } from "@/features/categories";
import { deleteLogExpense, saveLogExpense } from "@/features/transactions";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { toIsoDay } from "@/lib/dates";
import { sheetsChanged } from "@/lib/sheets-cache";
import { fuelLogModel, fuelTypeModel } from "./fuel.model";
import { listFuelLogs, listFuelTypes } from "./fuel.queries";
import { odometerConflict } from "./fuel.rules";
import { fuelLogInputSchema, fuelTypeInputSchema, type FuelLogInput, type FuelTypeInput } from "./fuel.schema";

// Household data: any member may add or change fuel types and entries. An entry's expense follows it (Q63).

export async function saveFuelType(appId: string | null, input: FuelTypeInput): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = fuelTypeInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const all = await listFuelTypes();
    if (appId && !all.some((t) => t.appId === appId)) return fail("NOT_FOUND", "Fuel type gone");
    if (all.some((t) => t.appId !== appId && t.name.toLowerCase() === data.name.toLowerCase()))
      return fail("VALIDATION", "Name taken", { fields: { name: ["taken"] } });
    const row = { name: data.name, price_per_liter: data.pricePerLiter };
    const model = await fuelTypeModel();
    const id = appId ?? (await model.create(row)).id;
    if (appId) await model.updateById(appId, row);
    sheetsChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("fuel.saveType", error);
  }
}

export async function saveFuelLog(appId: string | null, input: FuelLogInput): Promise<ActionResult<{ appId: string }>> {
  const user = await requireSession();
  const parsed = fuelLogInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const [assets, types, logs, accounts, categories] = await Promise.all([listAssets(), listFuelTypes(), listFuelLogs(), listAccounts(), listCategories()]);
    const asset = assets.find((a) => a.appId === data.assetAppId && a.type === "VEHICLE");
    if (!asset) return fail("NOT_FOUND", "Vehicle gone");
    const type = types.find((t) => t.appId === data.fuelTypeAppId);
    if (!type) return fail("VALIDATION", "Fuel type gone", { fields: { fuelTypeAppId: ["gone"] } });
    const before = appId ? logs.find((l) => l.appId === appId) : undefined;
    if (appId && !before) return fail("NOT_FOUND", "Entry gone");
    const readings = logs.filter((l) => l.assetAppId === asset.appId && l.appId !== appId).map((l) => ({ date: l.date, km: l.odometerKm }));
    // an old entry whose reading, day and vehicle stay as they are can still have its cost corrected
    const moved = !before || before.odometerKm !== data.odometerKm || before.assetAppId !== asset.appId || toIsoDay(before.date) !== toIsoDay(data.date);
    const conflict = moved ? odometerConflict(readings, data.date, data.odometerKm) : null;
    if (conflict) return fail("VALIDATION", "Odometer does not fit", { fields: { odometerKm: [conflict.code] } });
    // the cost is in IDR, so it is paid from an IDR account
    if (!accounts.some((a) => a.appId === data.accountAppId && a.currency === "IDR"))
      return fail("VALIDATION", "Not an IDR account", { fields: { accountAppId: ["account"] } });
    const category = categories.find((c) => c.type === "EXPENSE" && c.name === "Fuel");
    if (!category) return fail("VALIDATION", "Category missing", { fields: { totalCost: ["category"] } });

    const row = {
      date: data.date,
      time: data.time || null,
      odometer_km: data.odometerKm,
      price_per_liter: data.pricePerLiter,
      total_cost: data.totalCost,
      liters: data.liters,
      is_full_tank: data.fullTank,
      gas_station: data.gasStation || null,
      asset_app_id: asset.appId,
      fuel_type_app_id: type.appId,
      account_app_id: data.accountAppId,
    };
    const model = await fuelLogModel();
    const id = appId ?? (await model.create({ ...row, transaction_app_id: null })).id;
    let transactionAppId: string;
    try {
      transactionAppId = await saveLogExpense(
        before?.transactionAppId ?? null,
        {
          date: toIsoDay(data.date),
          person: asset.owner ?? user.person ?? "Bersama",
          categoryAppId: category.appId,
          accountAppId: data.accountAppId,
          amount: data.totalCost,
          description: [asset.name, type.name, data.gasStation].filter(Boolean).join(": ").slice(0, 200),
        },
        { type: "FUEL_LOG", appId: id },
      );
    } catch (error) {
      // a new entry without its expense would look paid: take it back
      if (!appId) await model.deleteById(id);
      throw error;
    }
    await model.updateById(id, { ...row, transaction_app_id: transactionAppId });
    // a price typed on this entry is the fuel type's price from now on (10: 3.4 #5); re-saving an old entry
    // at its old price leaves it
    if (data.pricePerLiter !== type.pricePerLiter && data.pricePerLiter !== before?.pricePerLiter)
      await (await fuelTypeModel()).updateById(type.appId, { price_per_liter: data.pricePerLiter });
    sheetsChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("fuel.saveLog", error);
  }
}

/** Deletes an entry and its expense, after the screen's confirmation. */
export async function deleteFuelLog(appId: string): Promise<ActionResult<null>> {
  await requireSession();
  try {
    const log = (await listFuelLogs()).find((l) => l.appId === appId);
    if (!log) return fail("NOT_FOUND", "Entry gone");
    if (log.transactionAppId) await deleteLogExpense(log.transactionAppId, { type: "FUEL_LOG", appId });
    await (await fuelLogModel()).deleteById(appId);
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("fuel.deleteLog", error);
  }
}
