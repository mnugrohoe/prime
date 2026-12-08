import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "users",
  name: "Members",
  summary: "The household's members: their roles, the person they are, and their own settings.",
  category: "settings",
  status: "stable",
  since: "0.1.0",
  depends: ["auth"],
  routes: ["/settings/members"],
  data: ["users", "password_reset_tokens", "unlock_requests"],
  services: ["supabase"],
  docs: ["docs/11-AUTH-SECURITY.md"],
});
