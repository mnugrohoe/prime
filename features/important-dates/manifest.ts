import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "important-dates",
  name: "Important dates",
  summary: "Yearly and one-off dates to be reminded of; a new vehicle can bring its tax, plate and insurance dates.",
  category: "overview",
  status: "beta",
  since: "0.1.20",
  depends: ["auth", "users"],
  routes: ["/important-dates"],
  data: ["important_date"],
  services: ["supabase", "sheets"],
  docs: ["docs/04-DATABASE.md §3"],
});
