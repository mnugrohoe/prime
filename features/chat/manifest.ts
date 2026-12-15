import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "chat",
  name: "Assistant chat",
  summary: "A conversation with the assistant: ask about money or add a transaction or a to-do in plain words. A beta for every member, with a feedback page for Developers.",
  category: "experimental",
  status: "beta",
  since: "0.1.17",
  depends: ["accounts", "assistant", "auth", "categories", "telegram", "transactions", "users"],
  routes: ["/chat"],
  data: ["chat_conversations", "chat_events", "chat_messages"],
  services: ["supabase"],
  docs: ["docs/08-IMPLEMENTATION.md §6b"],
});
