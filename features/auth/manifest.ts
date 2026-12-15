import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "auth",
  name: "Sign in",
  summary: "Signing in by username or email, the session, roles, and resetting a forgotten password.",
  category: "platform",
  status: "stable",
  since: "0.1.0",
  depends: ["users"],
  routes: ["/login", "/forgot-password", "/reset-password"],
  data: ["sessions"],
  services: ["supabase", "gmail"],
  docs: ["docs/11-AUTH-SECURITY.md", "docs/02-DESIGN.md §3.2"],
});
