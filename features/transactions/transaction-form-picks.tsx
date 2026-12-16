"use client";

import { Badge } from "@/components/ui/badge";
import { type Category } from "@/features/categories/client";
import type { TransactionsText } from "./transaction-list-parts";

export function CategoryChips({
  suggestion,
  often,
  onPick,
  t,
}: {
  suggestion: Category | null;
  often: Category[];
  onPick: (id: string) => void;
  t: TransactionsText["t"];
}) {
  if (!suggestion && often.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {suggestion && <QuickPicks label={t.suggested} items={[suggestion]} onPick={onPick} />}
      <QuickPicks label={t.mostUsed} items={often} onPick={onPick} />
    </div>
  );
}

/** A labelled row of quick picks under a field: suggested or most used categories and accounts. */
export function QuickPicks({ label, items, onPick }: { label: string; items: { appId: string; name: string }[]; onPick: (id: string) => void }) {
  if (items.length === 0) return null;
  // small badges, not buttons (owner, 2026-12-05): a quick pick should not look like an action.
  // 24 px tall; the ::after takes the tap area to 44 px tall (DESIGN.md §10) without widening it.
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-3 text-xs text-muted-foreground">
      <span>{label}</span>
      {items.map((item) => (
        <Badge
          key={item.appId}
          variant="outline"
          render={<button type="button" onClick={() => onPick(item.appId)} />}
          className="relative h-6 px-2.5 outline-none after:absolute after:-inset-y-3 after:inset-x-0 hover:bg-muted"
        >
          {item.name}
        </Badge>
      ))}
    </div>
  );
}
