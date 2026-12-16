"use client";

import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { transactionTypes, type TransactionType } from "@/lib/domain";
import { entryModes, isFixed, isGroup, treeOrder, type Category, type EntryMode } from "./category.rules";
import { CategoryIcon } from "./category-icon";
import { FoldButton, type CategoriesText, useFold } from "./categories-parts";

/** Cards (DESIGN.md §9 "View modes"): a column per type, a card per category, its children under a group. */
export function CategoryCards({
  categories,
  used,
  text,
  onOpen,
}: {
  categories: Category[];
  used: (c: Category) => number;
  text: CategoriesText;
  onOpen: (c: Category) => void;
}) {
  const { t, common, types, modes } = text;
  // one column per entry tab (owner 2026-12-09: a column per type left Transfer In, Transfer Out, Office In
  // and Office Out with one card each); in a two-way column each card names its direction
  return (
    <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
      {(Object.keys(entryModes) as EntryMode[]).map((mode) => {
        const modeTypes: readonly TransactionType[] = entryModes[mode];
        const ofType = modeTypes.flatMap((type) => treeOrder(categories.filter((c) => c.type === type)));
        if (ofType.length === 0) return null;
        const twoWay = modeTypes.length > 1;
        return (
          <section key={mode} aria-labelledby={`card-mode-${mode}`} className="flex w-72 shrink-0 snap-start flex-col gap-2 rounded-xl bg-muted/40 p-2">
            <h2 id={`card-mode-${mode}`} className="flex items-center justify-between px-1 text-sm font-medium">
              {modes[mode]}
              <span className="text-xs text-muted-foreground tabular-nums">{ofType.length}</span>
            </h2>
            <ul className="flex flex-col gap-2">
              {ofType.map((category) => (
                <li key={category.appId} className={cn(category.parentAppId && "ml-4")}>
                  <button
                    type="button"
                    onClick={() => onOpen(category)}
                    className="flex w-full flex-col gap-1 rounded-lg border bg-card p-3 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      <CategoryIcon category={category} />
                      <span className={category.active ? "" : "text-muted-foreground"}>{category.name}</span>
                      {/* the direction, unless the name already says it ("Transfer Out") */}
                      {twoWay && !category.name.toLowerCase().includes(types[category.type].toLowerCase()) && (
                        <Badge variant="outline">{types[category.type]}</Badge>
                      )}
                      {isGroup(category, categories) && <Badge variant="outline">{t.group}</Badge>}
                      {!category.active && <Badge variant="secondary">{common.inactive}</Badge>}
                    </span>
                    {category.remarks && <span className="line-clamp-2 text-xs text-muted-foreground">{category.remarks}</span>}
                    <span className="text-xs text-muted-foreground tabular-nums">{t.usedCount.replace("{count}", String(used(category)))}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** The phone: one list per type; a row opens the sheet. */
export function GroupedList({
  categories,
  used,
  text,
  onOpen,
}: {
  categories: Category[];
  used: (c: Category) => number;
  text: CategoriesText;
  onOpen: (c: Category) => void;
}) {
  const { t, common, types } = text;
  const fold = useFold(categories);
  return (
    <div className="flex flex-col gap-6">
      {transactionTypes.map((type) => {
        const ofType = treeOrder(categories.filter((c) => c.type === type)).filter((c) => !fold.hidden(c));
        if (ofType.length === 0) return null;
        return (
          <section key={type} className="flex flex-col gap-2" aria-labelledby={`type-${type}`}>
            <h2 id={`type-${type}`} className="text-sm font-medium">
              {types[type]}
            </h2>
            <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
              {ofType.map((category) => (
                <li key={category.appId} className={cn("flex items-center", category.parentAppId && "pl-4")}>
                  {isGroup(category, categories) ? (
                    <FoldButton fold={fold} category={category} text={text} className="ml-1" />
                  ) : (
                    <span aria-hidden className="w-12 shrink-0" />
                  )}
                  <button
                    type="button"
                    onClick={() => onOpen(category)}
                    className="flex min-h-11 w-full min-w-0 items-center gap-3 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <CategoryIcon category={category} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-2 text-sm">
                        <span className={category.active ? "" : "text-muted-foreground"}>{category.name}</span>
                        {isGroup(category, categories) && <Badge variant="outline">{t.group}</Badge>}
                        {isFixed(category.name) && <Badge variant="outline">{t.fixed}</Badge>}
                        {!category.active && <Badge variant="secondary">{common.inactive}</Badge>}
                      </span>
                      {category.remarks && <span className="line-clamp-2 text-xs text-muted-foreground">{category.remarks}</span>}
                      {category.keywords.length > 0 && (
                        <span className="truncate text-xs text-muted-foreground">
                          {t.keywordsLabel} {category.keywords.join(", ")}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {t.usedCount.replace("{count}", String(used(category)))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
