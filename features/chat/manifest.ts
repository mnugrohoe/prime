import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "chat",
  name: "Assistant chat",
  summary: "A conversation with the assistant: ask about money or add a transaction or a to-do in plain words. A beta for Developers.",
  category: "experimental",
  status: "beta",
  since: "0.1.17",
  depends: ["assistant", "auth", "transactions", "users"],
  routes: ["/chat"],
  data: ["chat_conversations", "chat_messages"],
  services: ["supabase"],
  docs: ["docs/08-IMPLEMENTATION.md §6b"],
});
