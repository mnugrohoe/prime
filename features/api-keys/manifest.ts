import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "api-keys",
  name: "API keys",
  summary: "Keys a user makes to sign in to the REST API as themselves, with their role or lower and a lifetime.",
  category: "settings",
  status: "stable",
  since: "0.1.6",
  depends: ["auth"],
  routes: ["/settings/api-keys"],
  data: ["api_keys", "api_requests"],
  services: ["supabase"],
  docs: ["docs/18-REST-API.md", "docs/11-AUTH-SECURITY.md"],
});
