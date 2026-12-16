"use server";

import { listAccounts } from "@/features/accounts";
import { listAssets, type Asset } from "@/features/assets";
import { requireSession } from "@/features/auth";
import { listCategories } from "@/features/categories";
import { deleteLogExpense, saveLogExpense } from "@/features/transactions";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { toIsoDay } from "@/lib/dates";
import { sheetsChanged } from "@/lib/sheets-cache";
import { maintenanceLogModel, maintenanceRuleModel } from "./maintenance.model";
import { listMaintenanceLogs, listMaintenanceRules } from "./maintenance.queries";
import { logInputSchema, ruleInputSchema, type LogInput, type RuleInput } from "./maintenance.schema";

// Household data: any member may add or change service rules and logs. A log's expense follows it (Q63).

export async function saveRule(appId: string | null, input: RuleInput): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = ruleInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    if (!(await listAssets()).some((a) => a.appId === data.assetAppId)) return fail("NOT_FOUND", "Asset gone");
    if (appId && !(await listMaintenanceRules()).some((r) => r.appId === appId)) return fail("NOT_FOUND", "Rule gone");
    const row = {
      name: data.name,
      interval_months: data.intervalMonths,
      interval_km: data.intervalKm,
      estimated_cost_idr: data.estimatedCostIdr,
      notes: data.notes || null,
      asset_app_id: data.assetAppId,
      vendor_app_id: data.vendorAppId,
    };
    const model = await maintenanceRuleModel();
    const id = appId ?? (await model.create({ ...row, active: true })).id;
    if (appId) await model.updateById(appId, row);
    sheetsChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("maintenance.saveRule", error);
  }
}

/** Stops counting a rule, or starts again. Its logs keep it. */
export async function setRuleActive(appId: string, active: boolean): Promise<ActionResult<null>> {
  await requireSession();
  try {
    if (!(await listMaintenanceRules()).some((r) => r.appId === appId)) return fail("NOT_FOUND", "Rule gone");
    await (await maintenanceRuleModel()).updateById(appId, { active });
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("maintenance.setRuleActive", error);
  }
}

/** A vehicle's services go to Vehicle Service & Parts, the rest to Home Maintenance (docs/19-CATEGORIES.md). */
async function expenseCategory(asset: Asset): Promise<string | null> {
  const name = asset.type === "VEHICLE" ? "Vehicle Service & Parts" : "Home Maintenance & Repairs";
  const found = (await listCategories()).find((c) => c.type === "EXPENSE" && c.name === name);
  return found?.appId ?? null;
}

export async function saveLog(appId: string | null, input: LogInput): Promise<ActionResult<{ appId: string }>> {
  const user = await requireSession();
  const parsed = logInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const asset = (await listAssets()).find((a) => a.appId === data.assetAppId);
    if (!asset) return fail("NOT_FOUND", "Asset gone");
    const vehicle = asset.type === "VEHICLE";
    if (vehicle && data.odometerKm === null) return fail("VALIDATION", "Odometer needed", { fields: { odometerKm: ["required"] } });
    const before = appId ? (await listMaintenanceLogs()).find((l) => l.appId === appId) : undefined;
    if (appId && !before) return fail("NOT_FOUND", "Log gone");
    if (data.ruleAppId && !(await listMaintenanceRules()).some((r) => r.appId === data.ruleAppId && r.assetAppId === data.assetAppId))
      return fail("VALIDATION", "Rule of another asset", { fields: { ruleAppId: ["gone"] } });
    // the cost is in IDR, so it is paid from an IDR account
    if (data.costIdr && !(await listAccounts()).some((a) => a.appId === data.accountAppId && a.currency === "IDR"))
      return fail("VALIDATION", "Not an IDR account", { fields: { accountAppId: ["account"] } });
    const category = data.costIdr ? await expenseCategory(asset) : null;
    if (data.costIdr && !category) return fail("VALIDATION", "Category missing", { fields: { costIdr: ["category"] } });

    const row = {
      date: data.date,
      odometer_km: vehicle ? data.odometerKm : null,
      cost_idr: data.costIdr,
      notes: data.notes || null,
      asset_app_id: data.assetAppId,
      rule_app_id: data.ruleAppId,
      vendor_app_id: data.vendorAppId,
      account_app_id: data.costIdr ? data.accountAppId : null,
    };
    const model = await maintenanceLogModel();
    const id = appId ?? (await model.create({ ...row, transaction_app_id: null })).id;
    const source = { type: "MAINTENANCE_LOG" as const, appId: id };
    let transactionAppId = before?.transactionAppId ?? null;
    try {
      if (data.costIdr) {
        const rule = (await listMaintenanceRules()).find((r) => r.appId === data.ruleAppId);
        transactionAppId = await saveLogExpense(
          transactionAppId,
          {
            date: toIsoDay(data.date),
            person: asset.owner ?? user.person ?? "Bersama",
            categoryAppId: category!,
            accountAppId: data.accountAppId!,
            amount: data.costIdr,
            description: [asset.name, rule?.name ?? data.notes].filter(Boolean).join(": ").slice(0, 200),
          },
          source,
        );
      } else if (transactionAppId) {
        await deleteLogExpense(transactionAppId, source);
        transactionAppId = null;
      }
    } catch (error) {
      // a new log without its expense would look paid: take it back
      if (!appId) await model.deleteById(id);
      throw error;
    }
    await model.updateById(id, { ...row, transaction_app_id: transactionAppId });
    sheetsChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("maintenance.saveLog", error);
  }
}

/** Deletes a log and its expense, after the screen's confirmation. */
export async function deleteLog(appId: string): Promise<ActionResult<null>> {
  await requireSession();
  try {
    const log = (await listMaintenanceLogs()).find((l) => l.appId === appId);
    if (!log) return fail("NOT_FOUND", "Log gone");
    if (log.transactionAppId) await deleteLogExpense(log.transactionAppId, { type: "MAINTENANCE_LOG", appId });
    await (await maintenanceLogModel()).deleteById(appId);
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("maintenance.deleteLog", error);
  }
}
