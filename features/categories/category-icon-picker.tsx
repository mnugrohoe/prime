"use client";

import { useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { TransactionType } from "@/lib/domain";
import { categoryIconComponents, CategoryIcon } from "./category-icon";
import { categoryIconKeys, defaultCategoryIcon, type CategoryIconKey } from "./category.icons";

// Picks a category's icon (owner, 2026-12-10): the face shows the icon it has now, a grid of the icon set
// opens under it. "Default" clears the choice, so the icon follows the name (category.icons.ts).
// An icon's accessible name is its lucide name.

const iconName = (key: string) => key.replace(/-\d+$/, "").replaceAll("-", " ");

export function CategoryIconPicker({
  id,
  value,
  onChange,
  name,
  type,
  text,
}: {
  id: string;
  value: CategoryIconKey | null;
  onChange: (value: CategoryIconKey | null) => void;
  /** The name and type in the form: the default follows them. */
  name: string;
  type: TransactionType;
  text: { dialog: string; useDefault: string; isDefault: string };
}) {
  const [open, setOpen] = useState(false);
  const shown = value ?? defaultCategoryIcon(name, type);
  function pick(next: CategoryIconKey | null) {
    onChange(next);
    setOpen(false);
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        className="flex h-9 w-fit items-center gap-2 rounded-lg border border-input bg-input/30 pr-3 pl-1 text-sm outline-none hover:bg-input/50 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <CategoryIcon category={{ name, type, icon: shown }} size="sm" />
        <span className="capitalize">{iconName(shown)}</span>
        {value === null && <span className="text-muted-foreground">· {text.isDefault}</span>}
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={text.dialog} className="w-auto gap-3">
        <div role="radiogroup" aria-label={text.dialog} className="grid grid-cols-8 gap-1">
          {categoryIconKeys.map((key) => {
            const Icon = categoryIconComponents[key];
            const on = key === shown;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={iconName(key)}
                title={iconName(key)}
                onClick={() => pick(key)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4",
                  on && "bg-primary/10 text-primary ring-1 ring-primary",
                )}
              >
                <Icon aria-hidden />
              </button>
            );
          })}
        </div>
        <div className="flex justify-end border-t pt-3">
          <Button type="button" variant="ghost" size="sm" disabled={value === null} onClick={() => pick(null)}>
            {text.useDefault}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
