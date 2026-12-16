import "server-only";
import { defineModel } from "@/lib/db";

// The `vendor` tab (docs/04-DATABASE.md §3, R3): a workshop or service provider. Maintenance rules and
// logs link to it by app_id (R3.2), so renaming one rewrites nothing.

export const vendorModel = defineModel("vendor", {
  name: { type: "string", required: true, unique: true },
  type: { type: "string" },
  phone: { type: "string" },
  address: { type: "string" },
  notes: { type: "string" },
  active: { type: "boolean", required: true, default: true },
} as const);
