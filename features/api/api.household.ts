import "server-only";
import { z } from "zod";
import { fail, ok, storageFailed, validationFailed } from "@/lib/action-result";
import { parseDay } from "@/lib/dates";
import { assetInputSchema, assetStatuses, assetTypes, listAssets, saveAsset } from "@/features/assets";
import { requireSession } from "@/features/auth";
import { deleteFuelLog, fuelLogInputSchema, fuelTypeInputSchema, listFuelLogs, listFuelTypes, litersFor, saveFuelLog, saveFuelType, totalFor } from "@/features/fuel";
import { deleteImportantDate, importantDateInputSchema, listImportantDates, saveImportantDate } from "@/features/important-dates";
import { deleteLog, listMaintenanceLogs, listMaintenanceRules, logInputSchema, ruleInputSchema, saveLog, saveRule, setRuleActive } from "@/features/maintenance";
import { findReminder, listReminders, markDone, markRead } from "@/features/reminders";
import { listVendors, saveVendor, setVendorActive, vendorInputSchema } from "@/features/vendors";
import { listResource, type FilterDoc, type Resource } from "./api.resource";

// The REST API's resources for what the household owns and is reminded of (docs/18-REST-API.md §4):
// vehicles and other assets, fuel, maintenance, vendors, important dates and reminders.

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Keeps the items whose fields equal the query's values; `from` and `to` bound `date`. */
function matching<T>(fields: Partial<Record<string, keyof T>>) {
  return (items: T[], query: URLSearchParams): T[] | { error: string } => {
    let kept = items;
    for (const [name, field] of Object.entries(fields)) {
      const value = query.get(name);
      if (value !== null) kept = kept.filter((item) => String(item[field as keyof T]) === value);
    }
    for (const name of ["from", "to"] as const) {
      const value = query.get(name);
      if (value === null) continue;
      const day = parseDay(value);
      if (!day) return { error: `${name} must be yyyy-MM-dd.` };
      kept = kept.filter((item) => {
        const date = (item as { date?: Date }).date;
        return !date || (name === "from" ? date >= day : date <= day);
      });
    }
    return kept;
  };
}

const text = (name: string, description: string): FilterDoc => ({ name, type: "string", description });
const assetFilter = text("asset", "The appId of the vehicle or asset.");
const days: FilterDoc[] = [
  { name: "from", type: "date", description: "On or after this day, yyyy-MM-dd." },
  { name: "to", type: "date", description: "On or before this day, yyyy-MM-dd." },
];
const activeFilter: FilterDoc = { name: "active", type: "boolean", description: "true or false: only active or only inactive items." };

const assets = listResource({
  name: "assets",
  summary: "Vehicles, property, gadgets and appliances the household owns.",
  what: "Asset",
  read: "member",
  write: "member",
  input: assetInputSchema,
  notes: [
    "An asset is never deleted: it leaves by its `status` (with `soldDate` and `soldPriceIdr` when sold).",
    "On a new vehicle, `taxDue`, `plateDue` and `insuranceDue` add its reminder dates to important-dates. A change ignores them.",
  ],
  all: listAssets,
  filter: matching({ type: "type", status: "status" }),
  filters: [text("type", assetTypes.join(", ")), text("status", assetStatuses.join(", "))],
  blank: () => ({ status: "ACTIVE", purchasePriceIdr: null, currentValueIdr: null, soldPriceIdr: null }),
  save: saveAsset,
});

const vendors = listResource({
  name: "vendors",
  summary: "Workshops and service providers that maintenance is done at.",
  what: "Vendor",
  read: "member",
  write: "member",
  input: vendorInputSchema,
  notes: ["Not deleted: PATCH `active: false` instead."],
  all: listVendors,
  filter: matching({ active: "active" }),
  filters: [activeFilter],
  save: saveVendor,
  setActive: setVendorActive,
});

const fuelTypes = listResource({
  name: "fuel-types",
  summary: "The fuels and their price per litre in IDR.",
  what: "Fuel type",
  read: "member",
  write: "member",
  input: fuelTypeInputSchema,
  notes: ["Not deleted."],
  all: listFuelTypes,
  save: saveFuelType,
});

const fuelLogs = listResource({
  name: "fuel-logs",
  summary: "Each fill-up of a vehicle, with the expense it made.",
  what: "Fuel entry",
  read: "member",
  write: "member",
  input: fuelLogInputSchema,
  notes: [
    "Newest first. `assetAppId` is a vehicle from /assets, `fuelTypeAppId` from /fuel-types, `accountAppId` an IDR account.",
    "Send `totalCost` or `liters` with `pricePerLiter`: the other one is worked out. `odometerKm` cannot be below an earlier reading.",
    "Saving adds or changes its expense in the Fuel category; DELETE removes the entry and that expense.",
  ],
  all: listFuelLogs,
  filter: matching({ asset: "assetAppId" }),
  filters: [assetFilter, ...days],
  blank: () => ({ fullTank: true }),
  complete(value, sent) {
    const price = value.pricePerLiter;
    if (typeof price !== "number" || price <= 0) return value;
    if (!("liters" in sent) && ("totalCost" in sent || "pricePerLiter" in sent) && typeof value.totalCost === "number")
      return { ...value, liters: litersFor(value.totalCost, price) };
    if ("liters" in sent && !("totalCost" in sent) && typeof value.liters === "number") return { ...value, totalCost: totalFor(value.liters, price) };
    return value;
  },
  save: saveFuelLog,
  remove: deleteFuelLog,
});

const maintenanceRules = listResource({
  name: "maintenance-rules",
  summary: "What each asset needs serviced and how often: months, KM or both.",
  what: "Service rule",
  read: "member",
  write: "member",
  input: ruleInputSchema,
  notes: ["Give `intervalMonths`, `intervalKm` or both. Not deleted: PATCH `active: false` instead."],
  all: listMaintenanceRules,
  filter: matching({ asset: "assetAppId", active: "active" }),
  filters: [assetFilter, activeFilter],
  blank: () => ({ intervalMonths: null, intervalKm: null, estimatedCostIdr: null }),
  save: saveRule,
  setActive: setRuleActive,
});

const maintenanceLogs = listResource({
  name: "maintenance-logs",
  summary: "Each service done, with the expense it made.",
  what: "Service entry",
  read: "member",
  write: "member",
  input: logInputSchema,
  notes: [
    "Newest first. A vehicle needs `odometerKm`; a `costIdr` needs an IDR `accountAppId`. `ruleAppId` must be a rule of the same asset.",
    "A cost adds or changes its expense; setting `costIdr` to null or DELETE removes that expense.",
  ],
  all: listMaintenanceLogs,
  filter: matching({ asset: "assetAppId" }),
  filters: [assetFilter, ...days],
  blank: () => ({ odometerKm: null, costIdr: null }),
  save: saveLog,
  remove: deleteLog,
});

const importantDates = listResource({
  name: "important-dates",
  summary: "Birthdays, documents, vehicle tax and other dates to be reminded of.",
  what: "Date",
  read: "member",
  write: "member",
  input: importantDateInputSchema,
  notes: [
    "`userIds` are the members to remind; a create without it reminds you.",
    "`remindSchedule` is days before, like `7,3,1`, or `every:2x3`; empty for the usual 3, 1 and 0.",
  ],
  all: listImportantDates,
  filter: matching({ kind: "kind", active: "active" }),
  filters: [text("kind", "BIRTHDAY, DOCUMENT, VEHICLE_TAX, VEHICLE_PLATE, INSURANCE or OTHER."), activeFilter],
  blank: async () => ({ repeat: "NONE", everyYears: 1, remindSchedule: "", active: true, userIds: [(await requireSession()).id] }),
  activeInInput: true,
  save: saveImportantDate,
  remove: deleteImportantDate,
});

const reminderStatusSchema = z.enum(["PENDING", "DONE", "SKIPPED"]);
const reminderChange = z.strictObject({ status: z.literal("DONE").optional(), read: z.literal(true).optional() });

const reminders: Resource = {
  name: "reminders",
  summary: "The reminders of bills, card payments, services and important dates that are coming due.",
  read: "member",
  write: "member",
  input: reminderChange,
  filters: [text("status", "PENDING (still open), DONE or SKIPPED."), ...days],
  notes: [
    "Latest due date first. The midnight job writes them: they cannot be added or deleted.",
    "PATCH `status: \"DONE\"` marks it done for the household; `read: true` marks it read for you.",
  ],
  async list(query, limit, cursor) {
    const status = reminderStatusSchema.optional().safeParse(query.get("status") ?? undefined);
    if (!status.success) return validationFailed(status.error);
    const [from, to] = ["from", "to"].map((name) => (query.has(name) ? parseDay(query.get(name)!) : undefined));
    if (from === null || to === null) return fail("VALIDATION", "from and to must be yyyy-MM-dd.");
    if (cursor && !isUuid(cursor)) return fail("VALIDATION", "Bad cursor.");
    try {
      const user = await requireSession();
      return ok(await listReminders(user.id, { status: status.data, from, to }, cursor, limit));
    } catch (error) {
      return storageFailed("api.reminders.list", error);
    }
  },
  async get(id) {
    const user = await requireSession();
    const found = isUuid(id) ? await findReminder(user.id, id) : null;
    return found ? ok(found) : fail("NOT_FOUND", "Reminder not found");
  },
  async update(id, patch) {
    // a bulk PATCH sends the appId along with the fields
    const fields = { ...(patch as Record<string, unknown>) };
    delete fields.appId;
    const change = reminderChange.safeParse(fields);
    if (!change.success) return validationFailed(change.error);
    const found = await reminders.get!(id);
    if (!found.ok) return found;
    if (change.data.read) {
      const read = await markRead(id);
      if (!read.ok) return read;
    }
    if (change.data.status) {
      const done = await markDone(id);
      if (!done.ok) return done;
    }
    return ok({ appId: id });
  },
};

export const householdResources: Resource[] = [assets, vendors, fuelTypes, fuelLogs, maintenanceRules, maintenanceLogs, importantDates, reminders];
