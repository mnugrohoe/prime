import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "vehicles",
  name: "Vehicle detail",
  summary: "One vehicle's cost this month and per KM, its next service and its timeline.",
  category: "finance",
  status: "beta",
  since: "0.1.20",
  depends: ["assets", "auth", "fuel", "maintenance", "users"],
  routes: ["/assets/[id]"],
  data: [],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.14"],
});
