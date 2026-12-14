import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "debts",
  name: "Debts",
  summary: "Money borrowed and lent, with what is still open worked out from the entries that point to it.",
  category: "finance",
  status: "beta",
  since: "0.1.2",
  depends: ["accounts", "auth", "categories", "recurring", "transactions"],
  routes: ["/debts"],
  data: ["debt"],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.10"],
});
