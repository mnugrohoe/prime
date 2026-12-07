"use server";

import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { sheetsChanged } from "@/lib/sheets-cache";
import { requireAdmin } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { exchangeRateModel } from "./exchange-rate.model";
import { exchangeRateInputSchema, type ExchangeRateValues } from "./exchange-rate.schema";

// Write side of the exchange rates (docs/04-DATABASE.md §3): Admins only, used by the REST API. The
// midnight job refreshes `rate` for every code it can find (R1.2); a hand rate stays until then. A code
// that an account uses is not deleted, and IDR has no row: it is always 1.

export async function saveExchangeRate(appId: string | null, input: ExchangeRateValues): Promise<ActionResult<{ appId: string }>> {
  await requireAdmin();
  const parsed = exchangeRateInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const model = await exchangeRateModel();
    const all = await model.findMany();
    if (appId && !all.some((r) => r.id === appId)) return fail("NOT_FOUND", "Rate gone");
    if (all.some((r) => r.id !== appId && r.code.toUpperCase() === data.code)) return fail("VALIDATION", "Code taken", { fields: { code: ["taken"] } });
    const row = { code: data.code, name: data.name, symbol: data.symbol, rate: data.rate };
    if (appId) await model.updateById(appId, row);
    const id = appId ?? (await model.create(row)).id;
    sheetsChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("rates.save", error);
  }
}

export async function deleteExchangeRate(appId: string): Promise<ActionResult<null>> {
  await requireAdmin();
  try {
    const model = await exchangeRateModel();
    const rate = await model.findById(appId);
    if (!rate) return fail("NOT_FOUND", "Rate gone");
    if ((await listAccounts()).some((a) => a.currency === rate.code.toUpperCase())) return fail("LINKED", "An account uses this currency");
    await model.deleteById(appId);
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("rates.delete", error);
  }
}
