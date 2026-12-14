import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "accounts",
  name: "Accounts",
  summary: "Every account with its balance summed from its transactions, wealth over time, and reconciling an account against the bank's balance.",
  category: "finance",
  status: "stable",
  since: "0.1.0",
  depends: ["analytics-accounts", "auth", "categories", "debts", "exchange-rates", "recurring", "transactions", "users"],
  routes: ["/accounts", "/accounts/[id]", "/accounts/[id]/reconcile"],
  data: ["account", "account_day", "wealth_day"],
  services: ["supabase", "sheets", "brandfetch"],
  docs: ["docs/02-DESIGN.md §3.8", "docs/04-DATABASE.md §3"],
});
