import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "recurring",
  name: "Recurring",
  summary: "Bills and other payments that come back, with their periods, what is paid and what is due.",
  category: "finance",
  status: "beta",
  since: "0.1.2",
  depends: ["accounts", "auth", "categories", "debts", "transactions"],
  routes: ["/recurring"],
  data: ["recurring"],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.10"],
});
