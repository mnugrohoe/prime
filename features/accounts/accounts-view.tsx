"use client";

import { useViewMode, ViewSwitch, type ViewText } from "@/components/view-switch";

// Accounts as cards or as a list, a table on a computer (owner requests 2026-12-05, 2026-12-08), with
// the shared view switch (components/view-switch.tsx). Both are rendered on the server; this only shows one.

const modes = ["list", "cards"] as const;

export function AccountsView({
  cards,
  list,
  text,
  initial,
}: {
  cards: React.ReactNode;
  list: React.ReactNode;
  text: ViewText;
  /** Where a device with no saved choice opens: the table on a computer, cards on a phone. */
  initial: (typeof modes)[number];
}) {
  const [view, setView] = useViewMode("accounts", modes, initial);
  return (
    <div className="flex flex-col gap-6">
      <ViewSwitch modes={modes} value={view} onChange={setView} text={text} className="self-end" />
      {view === "cards" ? cards : list}
    </div>
  );
}
