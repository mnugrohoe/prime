import type en from "@/messages/en.json";

// English is the source of truth for message keys. Other locales must match it.
// Type-only, so client components can import it safely.
export type Messages = typeof en;
