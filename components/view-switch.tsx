"use client";

import { useEffect, useState } from "react";
import { CalendarDaysIcon, ChartColumnIcon, LayoutGridIcon, ListIcon, TableIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useDevice } from "@/components/device";
import type { Messages } from "@/lib/i18n/messages";

// One way to switch how a page shows its records (owner, 2026-12-08, after Odoo's view types; DESIGN.md
// §3 "View modes"): List (a table on a computer, rows on a phone), Cards (kanban-style cards in columns
// or a grid), Graph (the same records as a chart, with its table) and Calendar (dated records on a
// month). A record always opens in its sheet (the form). Every page puts the switch at the right end of
// the row under its title, and the choice is remembered per page and per device.

export const viewModes = ["list", "cards", "graph", "calendar"] as const;
export type ViewMode = (typeof viewModes)[number];

export type ViewText = Messages["common"]["views"];

/** The page's view: `initial` until the device's saved choice is read after hydration. */
export function useViewMode<M extends ViewMode>(page: string, modes: readonly M[], initial: M): [M, (next: M) => void] {
  const device = useDevice();
  const key = `prime.view.${page}.${device === "phone" ? "phone" : "desktop"}`;
  const [view, setView] = useState<M>(initial);
  useEffect(() => {
    const saved = localStorage.getItem(key) as M | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
    setView(saved && modes.includes(saved) ? saved : initial);
  }, [key, modes, initial]);
  return [
    view,
    (next: M) => {
      setView(next);
      localStorage.setItem(key, next);
    },
  ];
}

export function ViewSwitch<M extends ViewMode>({
  modes,
  value,
  onChange,
  text,
  className,
}: {
  modes: readonly M[];
  value: M;
  onChange: (next: M) => void;
  text: ViewText;
  className?: string;
}) {
  const phone = useDevice() === "phone";
  const icons: Record<ViewMode, React.ReactNode> = {
    // a computer's list is a table
    list: phone ? <ListIcon /> : <TableIcon />,
    cards: <LayoutGridIcon />,
    graph: <ChartColumnIcon />,
    calendar: <CalendarDaysIcon />,
  };
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(next: string[]) => {
        const picked = next[0] as M | undefined;
        if (picked) onChange(picked);
      }}
      aria-label={text.label}
      variant="outline"
      className={className}
    >
      {modes.map((mode) => (
        <Tooltip key={mode}>
          <TooltipTrigger render={<ToggleGroupItem value={mode} aria-label={text[mode]} className="size-11 md:size-9" />}>
            {icons[mode]}
          </TooltipTrigger>
          <TooltipContent>{text[mode]}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}
