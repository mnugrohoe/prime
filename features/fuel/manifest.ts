import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "fuel",
  name: "Fuel",
  summary: "Fill-ups with their expense, fuel prices and each vehicle's KM per litre.",
  category: "finance",
  status: "beta",
  since: "0.1.20",
  depends: ["accounts", "assets", "auth", "categories", "transactions", "users"],
  routes: ["/fuel", "/api/fuel/station"],
  data: ["fuel_type", "fuel_log"],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.14", "docs/04-DATABASE.md §3"],
});
