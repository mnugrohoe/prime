import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "sync",
  name: "Spreadsheet sync",
  summary: "Keeps the spreadsheets in step with Supabase, both ways, and shows Admins when it needs them.",
  category: "platform",
  status: "internal",
  since: "0.1.3",
  depends: ["accounts", "analytics-accounts", "assets", "auth", "budgets", "categories", "debts", "exchange-rates", "fuel", "important-dates", "maintenance", "recurring", "transactions", "vendors"],
  routes: [],
  data: ["sync_outbox"],
  services: ["supabase", "sheets"],
  docs: ["docs/03-ARCHITECTURE.md §5"],
});
