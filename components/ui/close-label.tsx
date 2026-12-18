"use client"

import * as React from "react"

// The name of every close (×) button in the shared parts: sheets and toasts. The root layout hands
// the translated word down once (messages common.close), so a part needs no prop for it. Outside a
// provider (a test, a specimen) it reads "Close".
const CloseLabelContext = React.createContext("Close")

function CloseLabelProvider({ label, children }: { label: string; children: React.ReactNode }) {
  return <CloseLabelContext.Provider value={label}>{children}</CloseLabelContext.Provider>
}

function useCloseLabel() {
  return React.useContext(CloseLabelContext)
}

export { CloseLabelProvider, useCloseLabel }
