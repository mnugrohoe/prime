import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "maintenance",
  name: "Maintenance",
  summary: "Service rules for each asset, the services done, and the expense each one creates.",
  category: "finance",
  status: "beta",
  since: "0.1.20",
  depends: ["accounts", "assets", "auth", "categories", "fuel", "transactions", "users", "vendors"],
  routes: ["/maintenance", "/tasks"],
  data: ["maintenance_rule", "maintenance_log"],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.13", "docs/04-DATABASE.md §3"],
});
