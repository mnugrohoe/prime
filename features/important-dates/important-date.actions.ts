"use server";

import { requireSession } from "@/features/auth";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { sheetsChanged } from "@/lib/sheets-cache";
import { importantDateModel } from "./important-date.model";
import { listImportantDates } from "./important-date.queries";
import { importantDateInputSchema, type ImportantDateInput } from "./important-date.schema";

// Household data: any member may add, change or delete a date, and choose who is reminded.

export async function saveImportantDate(appId: string | null, input: ImportantDateInput): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = importantDateInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    if (appId && !(await listImportantDates()).some((d) => d.appId === appId)) return fail("NOT_FOUND", "Date gone");
    const row = {
      title: data.title,
      kind: data.kind,
      date: data.date,
      repeat: data.repeat,
      repeat_every_years: data.repeat === "YEARLY" ? data.everyYears : 1,
      remind_schedule: data.remindSchedule || null,
      user_ids: data.userIds.join(","),
      notes: data.notes || null,
      active: data.active,
    };
    const model = await importantDateModel();
    const id = appId ?? (await model.create(row)).id;
    if (appId) await model.updateById(appId, row);
    sheetsChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("importantDates.save", error);
  }
}

/** Removes a date, after the screen's confirmation. */
export async function deleteImportantDate(appId: string): Promise<ActionResult<null>> {
  await requireSession();
  try {
    if (!(await listImportantDates()).some((d) => d.appId === appId)) return fail("NOT_FOUND", "Date gone");
    await (await importantDateModel()).deleteById(appId);
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("importantDates.delete", error);
  }
}
