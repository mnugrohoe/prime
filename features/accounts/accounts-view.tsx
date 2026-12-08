"use client";

import { useEffect, useState } from "react";
import { CreditCardIcon, ListIcon, TableIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Accounts as cards or as a list, a table on a computer (owner requests 2026-12-05, 2026-12-08). Both are rendered on the server; this
// only shows one, and remembers the choice on the device like the transaction list's density.

type View = "cards" | "list";
const VIEW_KEY = "prime.accounts.view";

export function AccountsView({
  cards,
  list,
  text,
  initial = "cards",
}: {
  cards: React.ReactNode;
  list: React.ReactNode;
  text: { label: string; cards: string; list: string };
  /** Where a device with no saved choice opens: the table on a computer. */
  initial?: View;
}) {
  // a computer keeps its own choice, so a list or cards picked before the table do not hide it
  const key = initial === "list" ? `${VIEW_KEY}.desktop` : VIEW_KEY;
  const [view, setView] = useState<View>(initial);
  useEffect(() => {
    const saved = localStorage.getItem(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
    if (saved === "cards" || saved === "list") setView(saved);
  }, [key]);

  const items = [
    { value: "cards" as const, icon: <CreditCardIcon />, label: text.cards },
    { value: "list" as const, icon: initial === "list" ? <TableIcon /> : <ListIcon />, label: text.list },
  ];
  return (
    <div className="flex flex-col gap-6">
      <ToggleGroup
        value={[view]}
        onValueChange={(value: string[]) => {
          const next = value[0] as View | undefined;
          if (!next) return;
          setView(next);
          localStorage.setItem(key, next);
        }}
        aria-label={text.label}
        variant="outline"
        className="self-end"
      >
        {items.map((item) => (
          <Tooltip key={item.value}>
            <TooltipTrigger render={<ToggleGroupItem value={item.value} aria-label={item.label} className="size-11 md:size-9" />}>
              {item.icon}
            </TooltipTrigger>
            <TooltipContent>{item.label}</TooltipContent>
          </Tooltip>
        ))}
      </ToggleGroup>
      {view === "cards" ? cards : list}
    </div>
  );
}
