"use client";

// Settings → Categories (docs/02-DESIGN.md §3.9, Q96). On a computer a table (owner, 2026-12-05): name,
// type, keywords, the two report switches and how many entries use it, sortable, with a search and a
// type filter, and a ⋯ menu per row (edit, deactivate). On a phone the list grouped by type; a tap opens
// the same sheet, which also has deactivate. A category may sit in a group of its type, one level deep:
// the children follow their group, indented, and the note says what each is for (docs/19-CATEGORIES.md). A category is never deleted, only archived (made inactive), so
// old entries, bills and budgets keep it (owner, 2026-12-07).

import { TitleWithTip } from "@/components/info-tip";
import { useState } from "react";
import { PlusIcon, TagsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormSheetContent, useDevice } from "@/components/device";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { type Category } from "./category.rules";
import { EmptyState } from "@/components/states";
import { useViewMode, ViewSwitch } from "@/components/view-switch";
import { modes, type CategoriesText } from "./categories-parts";
import { CategoryCards, GroupedList } from "./categories-lists";
import { CategoryTable } from "./categories-table";
import { CategoryForm } from "./category-form";
export { type CategoriesText } from "./categories-parts";

export function CategoriesPanel({
  categories,
  usage,
  heading,
  text,
}: {
  categories: Category[];
  /** Entries per category app_id (the ledger). */
  usage: Record<string, number>;
  /** The page title and description: Add sits beside them, as on Accounts (antislop audit 004 #2). */
  heading: { title: string; description: string };
  text: CategoriesText;
}) {
  const { t, common } = text;
  const phone = useDevice() === "phone";
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const inactiveCount = categories.filter((c) => !c.active).length;
  const shown = categories.filter((c) => showInactive || c.active);
  const used = (c: Category) => usage[c.appId] ?? 0;
  const [view, setView] = useViewMode("categories", modes, "list");

  const inactiveSwitch = inactiveCount > 0 && (
    <label className="flex items-center gap-2 self-start text-sm">
      <Switch checked={showInactive} onCheckedChange={setShowInactive} />
      {common.showInactive} ({inactiveCount})
    </label>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* one header: title, then Add and the view switch in one row (audit 009 #5) */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <TitleWithTip title={heading.title} tip={heading.description} aboutLabel={text.common.aboutTip.replace("{title}", heading.title)} className="font-heading text-xl font-semibold" />
        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          <Button onClick={() => setEditing("new")}>
            <PlusIcon /> {t.add}
          </Button>
          {categories.length > 0 && <ViewSwitch modes={modes} value={view} onChange={setView} text={text.views} />}
        </div>
      </header>
      {categories.length === 0 ? (
        <EmptyState icon={<TagsIcon />} caption={t.empty} />
      ) : view === "cards" ? (
        <>
          {inactiveSwitch}
          <CategoryCards categories={shown} used={used} text={text} onOpen={setEditing} />
        </>
      ) : phone ? (
        <>
          {inactiveSwitch}
          <GroupedList categories={shown} used={used} text={text} onOpen={setEditing} />
        </>
      ) : (
        <CategoryTable
          categories={shown}
          used={used}
          text={text}
          inactiveSwitch={inactiveSwitch}
          onOpen={setEditing}
        />
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <CategoryForm
              key={editing === "new" ? "new" : editing.appId}
              category={editing === "new" ? null : editing}
              used={editing === "new" ? 0 : used(editing)}
              all={categories}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}
