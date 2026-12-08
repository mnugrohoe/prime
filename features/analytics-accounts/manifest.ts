import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "analytics-accounts",
  name: "Analytics accounts",
  summary: "Projects and cost centers that tag transactions across accounts, with what was spent on each.",
  category: "finance",
  status: "stable",
  since: "0.1.0",
  depends: ["accounts", "auth", "exchange-rates", "transactions", "users"],
  routes: ["/analytics-accounts"],
  data: ["analytics_account"],
  services: ["supabase", "sheets"],
  docs: ["docs/04-DATABASE.md §3"],
});
