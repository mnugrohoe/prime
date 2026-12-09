"use client";

import { InfoTip, TitleWithTip } from "@/components/info-tip";
import { useMemo, useState, useTransition } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  MinusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TagsIcon,
} from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { FormSheetContent, useDevice } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import type { ActionResult } from "@/lib/action-result";
import { transactionTypes, type TransactionType } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { saveCategory, setCategoryActive } from "./category.actions";
import { defaultFlags, entryModes, isFixed, isGroup, normalizeKeyword, treeOrder, type Category, type EntryMode } from "./category.rules";
import { EmptyState } from "@/components/states";
import { CategoryIcon } from "./category-icon";
import { CategoryIconPicker } from "./category-icon-picker";
import { isCategoryIcon, type CategoryIconKey } from "./category.icons";
import { useViewMode, ViewSwitch, type ViewText } from "@/components/view-switch";

// Settings → Categories (docs/02-DESIGN.md §3.9, Q96). On a computer a table (owner, 2026-12-05): name,
// type, keywords, the two report switches and how many entries use it, sortable, with a search and a
// type filter, and a ⋯ menu per row (edit, deactivate). On a phone the list grouped by type; a tap opens
// the same sheet, which also has deactivate. A category may sit in a group of its type, one level deep:
// the children follow their group, indented, and the note says what each is for (docs/19-CATEGORIES.md). A category is never deleted, only archived (made inactive), so
// old entries, bills and budgets keep it (owner, 2026-12-07).

const modes = ["list", "cards"] as const;

export interface CategoriesText {
  views: ViewText;
  t: Messages["categories"];
  common: Messages["common"];
  types: Messages["transactionTypes"];
  /** Expense, Income, Transfer, Office: the card view's columns, as the entry form's tabs. */
  modes: Messages["transactions"]["modes"];
  errors: Messages["errors"];
}

type SortKey = "name" | "type" | "used";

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

/** Cards (DESIGN.md §9 "View modes"): a column per type, a card per category, its children under a group. */
function CategoryCards({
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
                      <CategoryIcon category={category} size="sm" />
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
function GroupedList({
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

/** A yes or no cell: an icon, and the word for screen readers. */
function Flag({ on, text }: { on: boolean; text: CategoriesText }) {
  return (
    <span className={cn("inline-flex items-center", !on && "text-muted-foreground")}>
      {on ? <CheckIcon className="size-4" aria-hidden /> : <MinusIcon className="size-4" aria-hidden />}
      <span className="sr-only">{on ? text.t.yes : text.t.no}</span>
    </span>
  );
}

function SortHead({
  id,
  label,
  sort,
  onSort,
  className,
}: {
  id: SortKey;
  label: string;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === id;
  return (
    <TableHead className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(id)}
        className="-mx-1 inline-flex items-center gap-1 rounded-md px-1 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
        {active && (sort.dir === "asc" ? <ArrowUpIcon className="size-3.5" /> : <ArrowDownIcon className="size-3.5" />)}
      </button>
    </TableHead>
  );
}

/** The computer: search, type filter, a sortable table, a ⋯ menu per row. */
function CategoryTable({
  categories,
  used,
  text,
  inactiveSwitch,
  onOpen,
}: {
  categories: Category[];
  used: (c: Category) => number;
  text: CategoriesText;
  inactiveSwitch: React.ReactNode;
  onOpen: (c: Category) => void;
}) {
  const { t, common, types, errors } = text;
  const byId = useMemo(() => new Map(categories.map((c) => [c.appId, c])), [categories]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<TransactionType | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "type", dir: "asc" });
  const [pending, startTransition] = useTransition();
  const fold = useFold(categories);
  // folding means something in the type order, with no search: there a child sits under its group
  const folds = sort.key === "type" && search.trim() === "";

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const order = (c: Category) => transactionTypes.indexOf(c.type);
    const sign = sort.dir === "asc" ? 1 : -1;
    const found = categories.filter(
      (c) =>
        (type === null || c.type === type) &&
        (needle === "" ||
          c.name.toLowerCase().includes(needle) ||
          c.remarks.toLowerCase().includes(needle) ||
          c.keywords.some((k) => k.includes(needle))),
    );
    // by type: each group followed by its children
    if (sort.key === "type") {
      const types = sort.dir === "asc" ? transactionTypes : transactionTypes.toReversed();
      return types.flatMap((t) => treeOrder(found.filter((c) => c.type === t)));
    }
    return found
      .sort((a, b) => {
        const byName = a.name.localeCompare(b.name);
        if (sort.key === "name") return sign * byName;
        if (sort.key === "used") return sign * (used(a) - used(b)) || byName;
        return sign * (order(a) - order(b)) || byName;
      });
  }, [categories, search, type, sort, used]);

  function onSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "used" ? "desc" : "asc" }));
  }

  function setActive(category: Category, active: boolean) {
    startTransition(async () => {
      const result = await setCategoryActive(category.appId, active);
      toast.add(
        result.ok
          ? { title: common.saved, type: "success" }
          : { title: activeError(result.error.details?.fields, text) ?? errors[result.error.code] ?? errors.STORAGE, type: "error" },
      );
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className="pl-9"
          />
        </div>
        <ChoiceSelect
          id="category-type-filter"
          aria-label={t.type}
          value={type}
          onValueChange={setType}
          className="w-44"
          choices={[{ value: null, label: t.allTypes }, ...transactionTypes.map((value) => ({ value, label: types[value] }))]}
        />
        {inactiveSwitch}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border px-4 py-6 text-sm text-muted-foreground">{t.noMatch}</p>
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <SortHead id="name" label={t.name} sort={sort} onSort={onSort} />
                <SortHead id="type" label={t.type} sort={sort} onSort={onSort} />
                <TableHead className="hidden xl:table-cell">{t.keywords}</TableHead>
                <TableHead className="text-center">{t.inReportsShort}</TableHead>
                <TableHead className="text-center">{t.inWealthShort}</TableHead>
                <SortHead id="used" label={t.used} sort={sort} onSort={onSort} className="text-right" />
                <TableHead className="w-10">
                  <span className="sr-only">{t.actions}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.filter((category) => !folds || !fold.hidden(category)).map((category) => {
                const fixed = isFixed(category.name);
                const count = used(category);
                const parent = category.parentAppId ? byId.get(category.parentAppId) : undefined;
                // in the type order a child sits under its group, indented; sorted otherwise, it names the group
                const nested = parent !== undefined && sort.key === "type";
                return (
                  <TableRow key={category.appId} className="cursor-pointer" onClick={() => onOpen(category)}>
                    <TableCell className={cn("max-w-96 whitespace-normal", nested && "pl-14")}>
                      <span className="flex flex-wrap items-center gap-2">
                        {folds && isGroup(category, categories) && <FoldButton fold={fold} category={category} text={text} className="-my-2 -ml-2" />}
                        <CategoryIcon category={category} size="sm" />
                        <span className={cn("font-medium", !category.active && "text-muted-foreground")}>{category.name}</span>
                        {parent && !nested && <span className="text-xs text-muted-foreground">{t.inGroup.replace("{name}", parent.name)}</span>}
                        {isGroup(category, categories) && <Badge variant="outline">{t.group}</Badge>}
                        {fixed && <Badge variant="outline">{t.fixed}</Badge>}
                        {!category.active && <Badge variant="secondary">{common.inactive}</Badge>}
                      </span>
                      {category.remarks && (
                        <span className="mt-0.5 line-clamp-1 text-xs text-muted-foreground" title={category.remarks}>
                          {category.remarks}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{types[category.type]}</TableCell>
                    <TableCell className="hidden max-w-64 xl:table-cell">
                      <span className="block truncate text-muted-foreground" title={category.keywords.join(", ")}>
                        {category.keywords.join(", ")}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Flag on={category.inReports} text={text} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Flag on={category.inWealth} text={text} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{count}</TableCell>
                    <TableCell>
                      <span onClick={(event) => event.stopPropagation()} className="flex justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t.menu.replace("{name}", category.name)}
                                className="-my-1.5"
                                disabled={pending}
                              />
                            }
                          >
                            <MoreHorizontalIcon />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuGroup>
                              <DropdownMenuItem onClick={() => onOpen(category)}>
                                <PencilIcon /> {t.edit}
                              </DropdownMenuItem>
                              {!fixed && (
                                <DropdownMenuItem onClick={() => setActive(category, !category.active)}>
                                  {category.active ? <EyeOffIcon /> : <EyeIcon />}
                                  {category.active ? common.deactivate : common.activate}
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

/** The reason a category cannot be archived, in words; undefined when the reason is not one of these. */
function activeError(details: unknown, text: CategoriesText): string | undefined {
  const fields = (details as { active?: string[] } | undefined);
  if (fields?.active?.includes("children")) return text.t.errors.children;
  if (fields?.active?.includes("fixed")) return text.t.errors.fixed;
  return undefined;
}

function CategoryForm({
  category,
  used,
  all,
  text,
  onDone,
}: {
  category: Category | null;
  /** Entries that use it, shown under the buttons. */
  used: number;
  /** Every category: the groups it can go under. */
  all: Category[];
  text: CategoriesText;
  onDone: () => void;
}) {
  const { t, common, types, errors } = text;
  const fixed = category !== null && isFixed(category.name);
  const [name, setName] = useState(category?.name ?? "");
  const [type, setType] = useState<TransactionType>(category?.type ?? "EXPENSE");
  const [flags, setFlags] = useState(
    category ? { inReports: category.inReports, inWealth: category.inWealth } : defaultFlags("EXPENSE"),
  );
  const [keywords, setKeywords] = useState(category?.keywords.join(", ") ?? "");
  const aboutOf = (title: string) => text.common.aboutTip.replace("{title}", title);
  const [parentAppId, setParentAppId] = useState<string | null>(category?.parentAppId ?? null);
  const [remarks, setRemarks] = useState(category?.remarks ?? "");
  const [icon, setIcon] = useState<CategoryIconKey | null>(isCategoryIcon(category?.icon) ? category.icon : null);
  // a group stays top level; the others may go under a top-level, unfixed category of their type
  const hasChildren = category !== null && isGroup(category, all);
  const groups = all
    .filter(
      (c) =>
        c.type === type &&
        c.appId !== category?.appId &&
        !c.parentAppId &&
        !isFixed(c.name) &&
        (c.active || c.appId === category?.parentAppId),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);

  const nameError = fields.name?.includes("taken")
    ? t.errors.taken
    : fields.name?.includes("fixed")
      ? t.errors.fixed
      : fields.name
        ? errors.VALIDATION
        : undefined;
  const parentReason = fields.parentAppId?.[0] as keyof typeof t.errors.parent | undefined;
  const parentError = parentReason ? (t.errors.parent[parentReason] ?? errors.VALIDATION) : undefined;
  const clash = result && !result.ok ? (result.error.details as { category?: string; keyword?: string } | undefined) : undefined;
  const keywordError = fields.keywords
    ? clash?.category && clash.keyword
      ? t.errors.keywordTaken.replace("{keyword}", clash.keyword).replace("{category}", clash.category)
      : errors.VALIDATION
    : undefined;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const list = keywords
      .split(/[,\n]/)
      .map(normalizeKeyword)
      .filter((k) => k.length > 0);
    startTransition(async () => {
      const saved = await saveCategory(category?.appId ?? null, { name, type, ...flags, parentAppId, remarks, icon, keywords: list });
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: common.saved, type: "success" });
        onDone();
      }
    });
  }

  function toggleActive() {
    if (!category) return;
    startTransition(async () => {
      const saved = await setCategoryActive(category.appId, !category.active);
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: common.saved, type: "success" });
        onDone();
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>{category ? t.edit : t.add}</SheetTitle>
        {fixed && <SheetDescription>{t.fixedHint}</SheetDescription>}
        {category && !category.active && <SheetDescription>{t.inactiveHint}</SheetDescription>}
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="category-name" label={t.name} error={nameError}>
          <Input
            id="category-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            required
            disabled={fixed}
            {...describedBy("category-name", nameError)}
          />
        </Field>
        <Field id="category-icon" label={t.icon}>
          <CategoryIconPicker id="category-icon" value={icon} onChange={setIcon} name={name} type={type} text={t.iconPicker} />
        </Field>
        <Field id="category-type" label={t.type} tip={t.typeHint} tipLabel={aboutOf(t.type)} error={fields.type ? t.errors.fixed : undefined}>
          <ChoiceSelect
            id="category-type"
            value={type}
            disabled={fixed || category !== null}
            onValueChange={(next) => {
              setType(next);
              setParentAppId(null);
              if (!category) setFlags(defaultFlags(next));
            }}
            choices={transactionTypes.map((value) => ({ value, label: types[value] }))}
          />
        </Field>
        <Field id="category-parent" label={t.parent} tip={t.parentHint} tipLabel={aboutOf(t.parent)} error={parentError}>
          <ChoiceSelect<string | null>
            id="category-parent"
            value={parentAppId}
            disabled={hasChildren}
            onValueChange={setParentAppId}
            choices={[{ value: null, label: t.noParent }, ...groups.map((g) => ({ value: g.appId, label: g.name }))]}
            {...describedBy("category-parent", parentError)}
          />
        </Field>
        <Field id="category-remarks" label={t.remarks} tip={t.remarksHint} tipLabel={aboutOf(t.remarks)}>
          <Input
            id="category-remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            maxLength={300}
            {...describedBy("category-remarks", undefined)}
          />
        </Field>
        <SwitchRow
          id="category-reports"
          label={t.inReports}
          hint={t.inReportsHint}
          tipLabel={aboutOf(t.inReports)}
          checked={flags.inReports}
          onChange={(inReports) => setFlags((f) => ({ ...f, inReports }))}
        />
        <SwitchRow
          id="category-wealth"
          label={t.inWealth}
          hint={t.inWealthHint}
          tipLabel={aboutOf(t.inWealth)}
          checked={flags.inWealth}
          onChange={(inWealth) => setFlags((f) => ({ ...f, inWealth }))}
        />
        <Field id="category-keywords" label={t.keywords} tip={t.keywordsHint} tipLabel={aboutOf(t.keywords)} error={keywordError}>
          <Input
            id="category-keywords"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="indomaret, alfamart"
            {...describedBy("category-keywords", keywordError)}
          />
        </Field>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
        {result && !result.ok && activeError(result.error.details?.fields, text) && (
          <p role="alert" className="text-sm text-destructive">
            {activeError(result.error.details?.fields, text)}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={pending}>
          {pending ? common.saving : common.save}
        </Button>
        {category && !fixed && (
          <Button type="button" variant="outline" disabled={pending} onClick={toggleActive}>
            {category.active ? common.deactivate : common.activate}
          </Button>
        )}
        {category && !fixed && used > 0 && (
          <p className="w-full text-xs text-muted-foreground">{t.inUseShort.replace("{count}", String(used))}</p>
        )}
      </SheetFooter>
    </form>
  );
}

/** A switch with its label; the explanation waits in an info tip (owner 2026-12-08, audit 011). */
function SwitchRow({
  id,
  label,
  hint,
  tipLabel,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  tipLabel: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <InfoTip label={tipLabel}>{hint}</InfoTip>
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/**
 * Groups fold (owner 2026-12-08, audit 011): a group's children start hidden under it and its chevron opens
 * them. The state is the page's; a search shows every match whatever is folded.
 */
function useFold(categories: Category[]) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  return {
    isOpen: (group: Category) => open.has(group.appId),
    toggle: (group: Category) =>
      setOpen((current) => {
        const next = new Set(current);
        if (next.has(group.appId)) next.delete(group.appId);
        else next.add(group.appId);
        return next;
      }),
    /** A child of a folded group. */
    hidden: (c: Category) => c.parentAppId !== null && categories.some((g) => g.appId === c.parentAppId) && !open.has(c.parentAppId),
  };
}

function FoldButton({
  fold,
  category,
  text,
  className,
}: {
  fold: ReturnType<typeof useFold>;
  category: Category;
  text: CategoriesText;
  className?: string;
}) {
  const open = fold.isOpen(category);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-expanded={open}
      aria-label={(open ? text.t.foldClose : text.t.foldOpen).replace("{name}", category.name)}
      onClick={(event) => {
        event.stopPropagation();
        fold.toggle(category);
      }}
      className={cn("size-11 shrink-0 text-muted-foreground md:size-8", className)}
    >
      <ChevronRightIcon className={cn("transition-transform", open && "rotate-90")} />
    </Button>
  );
}
