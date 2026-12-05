"use client";

import { useEffect, useState } from "react";
import { CreditCardIcon, ListIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Accounts as cards or as a list (owner request 2026-12-05). Both are rendered on the server; this
// only shows one, and remembers the choice on the device like the transaction list's density.

type View = "cards" | "list";
const VIEW_KEY = "prime.accounts.view";

export function AccountsView({
  cards,
  list,
  text,
}: {
  cards: React.ReactNode;
  list: React.ReactNode;
  text: { label: string; cards: string; list: string };
}) {
  const [view, setView] = useState<View>("cards");
  useEffect(() => {
    const saved = localStorage.getItem(VIEW_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
    if (saved === "cards" || saved === "list") setView(saved);
  }, []);

  const items = [
    { value: "cards" as const, icon: <CreditCardIcon />, label: text.cards },
    { value: "list" as const, icon: <ListIcon />, label: text.list },
  ];
  return (
    <div className="flex flex-col gap-6">
      <ToggleGroup
        value={[view]}
        onValueChange={(value: string[]) => {
          const next = value[0] as View | undefined;
          if (!next) return;
          setView(next);
          localStorage.setItem(VIEW_KEY, next);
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
