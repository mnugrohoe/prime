"use server";

import { sheetsChanged } from "@/lib/sheets-cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { requireSession } from "@/features/auth";
import { vendorModel } from "./vendor.model";
import { listVendors } from "./vendor.queries";
import { vendorInputSchema, type VendorInput } from "./vendor.schema";

// Household data: any member may add or change vendors (Settings → Vendors, Q96).

export async function saveVendor(appId: string | null, input: VendorInput): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = vendorInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const all = await listVendors();
    if (appId && !all.some((v) => v.appId === appId)) return fail("NOT_FOUND", "Vendor gone");
    if (all.some((v) => v.appId !== appId && v.name.toLowerCase() === data.name.toLowerCase()))
      return fail("VALIDATION", "Name taken", { fields: { name: ["taken"] } });
    const row = { name: data.name, type: data.type || null, phone: data.phone || null, address: data.address || null, notes: data.notes || null };
    const model = await vendorModel();
    const id = appId ?? (await model.create({ ...row, active: true })).id;
    if (appId) await model.updateById(appId, row);
    sheetsChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("vendors.save", error);
  }
}

/** Hides a vendor from new entries, or shows it again. Rows that name it keep it. */
export async function setVendorActive(appId: string, active: boolean): Promise<ActionResult<null>> {
  await requireSession();
  try {
    if (!(await listVendors()).some((v) => v.appId === appId)) return fail("NOT_FOUND", "Vendor gone");
    await (await vendorModel()).updateById(appId, { active });
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("vendors.setActive", error);
  }
}
