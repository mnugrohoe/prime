import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "assets",
  name: "Assets",
  summary: "Property, vehicles, gadgets and appliances the household owns, with the purchase and the sale.",
  category: "finance",
  status: "beta",
  since: "0.1.20",
  depends: ["auth", "important-dates", "transactions", "users"],
  routes: ["/assets"],
  data: ["asset"],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.13", "docs/04-DATABASE.md §3"],
});
