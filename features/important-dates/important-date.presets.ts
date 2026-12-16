import "server-only";
import { sheetsChanged } from "@/lib/sheets-cache";
import { importantDateModel } from "./important-date.model";
import { vehiclePresets, type VehicleDateField } from "./important-date.rules";

/** The reminders a new vehicle asked for, one row for each date given. The caller has checked the session. */
export async function createVehicleDates(
  assetAppId: string,
  dates: Record<VehicleDateField, Date | null>,
  titles: Record<VehicleDateField, string>,
  userId: string,
): Promise<void> {
  const wanted = vehiclePresets.filter((preset) => dates[preset.field]);
  if (wanted.length === 0) return;
  const model = await importantDateModel();
  for (const preset of wanted)
    await model.create({
      title: titles[preset.field],
      kind: preset.kind,
      date: dates[preset.field]!,
      repeat: "YEARLY",
      repeat_every_years: preset.years,
      remind_schedule: "30,7,1",
      user_ids: userId,
      active: true,
      asset_app_id: assetAppId,
    });
  sheetsChanged();
}
