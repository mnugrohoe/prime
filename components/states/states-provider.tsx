"use client";

import { createContext, useContext } from "react";
import type { Messages } from "@/lib/i18n/messages";

interface StatesContext {
  messages: Messages["states"];
  homeHref: string;
}

const Context = createContext<StatesContext | null>(null);

// The (app) error boundary is a Client Component and cannot load messages itself, so the shell
// hands the page-state texts down once.
export function StatesProvider({ children, ...value }: StatesContext & { children: React.ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useStates(): StatesContext {
  const value = useContext(Context);
  if (!value) throw new Error("useStates() needs <StatesProvider> (components/app-shell.tsx)");
  return value;
}
