import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "vendors",
  name: "Vendors",
  summary: "Workshops and service providers that maintenance is done at.",
  category: "settings",
  status: "beta",
  since: "0.1.20",
  depends: ["auth"],
  routes: ["/settings/vendors"],
  data: ["vendor"],
  services: ["supabase", "sheets"],
  docs: ["docs/04-DATABASE.md §3"],
});
